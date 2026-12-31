import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionStatus } from "genlayer-js/types";
import type { Agreement, ClaimCheckAction } from "./claimcheckTypes";

type GenLayerClient = ReturnType<typeof createClient>;

/**
 * Thin wrapper around the ClaimCheck intelligent contract.
 *
 * Two clients are used, following the GenLayerJS wallet pattern:
 *  - readClient talks straight to the GenLayer RPC and needs no wallet;
 *  - writeClient signs transactions through the user's browser wallet (MetaMask).
 */
class ClaimCheck {
  private contractAddress: `0x${string}`;
  private readClient: GenLayerClient;
  private writeClient: GenLayerClient | null = null;

  constructor(contractAddress: string, address?: string | null, studioUrl?: string) {
    this.contractAddress = contractAddress as `0x${string}`;

    const base: any = { chain: studionet };
    if (studioUrl) base.endpoint = studioUrl;
    this.readClient = createClient(base);

    if (address && typeof window !== "undefined") {
      this.writeClient = createClient({
        ...base,
        account: address as `0x${string}`,
        provider: (window as any).ethereum,
      });
    }
  }

  async getCount(): Promise<number> {
    const count: any = await this.readClient.readContract({
      address: this.contractAddress,
      functionName: "get_count",
      args: [],
    });
    return Number(count) || 0;
  }

  async getAgreement(id: number | string): Promise<Agreement> {
    const raw: any = await this.readClient.readContract({
      address: this.contractAddress,
      functionName: "get_agreement",
      args: [BigInt(id)],
    });
    // The contract returns its record as a JSON string.
    return (typeof raw === "string" ? JSON.parse(raw) : raw) as Agreement;
  }

  /** All agreements, newest first. */
  async getAgreements(): Promise<Agreement[]> {
    const count = await this.getCount();
    const ids = Array.from({ length: count }, (_, i) => i + 1);
    const agreements = await Promise.all(ids.map((id) => this.getAgreement(id)));
    return agreements.reverse();
  }

  /** Send one write transaction and wait until the network has accepted it. */
  async perform(action: ClaimCheckAction): Promise<void> {
    if (!this.writeClient) {
      throw new Error("Connect your wallet first.");
    }
    const { functionName, args } = this.toCall(action);

    // This network charges a consensus fee, so every write must carry a fee
    // estimate. Studio simulates the call to size it; if the simulation is not
    // available we fall back to the network's default preset.
    let estimate: any;
    try {
      estimate = await this.writeClient.estimateTransactionFeesForWrite({
        address: this.contractAddress,
        functionName,
        args,
      });
    } catch (simulationError) {
      console.warn("Fee simulation failed, using the default fee preset:", simulationError);
      estimate = await this.writeClient.estimateTransactionFees({});
    }

    const txHash = await this.writeClient.writeContract({
      address: this.contractAddress,
      functionName,
      args,
      value: BigInt(0),
      fees: {
        distribution: estimate.distribution,
        messageAllocations: estimate.messageAllocations,
        feeValue: estimate.feeValue,
      },
    });

    // Resolution makes every validator call an LLM, so allow it more time.
    const slow = action.type === "resolve";
    const receipt: any = await this.readClient.waitForTransactionReceipt({
      hash: txHash,
      status: TransactionStatus.ACCEPTED,
      retries: slow ? 60 : 24,
      interval: 5000,
    });

    // "Accepted" only means the network processed the transaction. It can still
    // have failed inside the contract, or the validators may have disagreed.
    const executionName = String(receipt?.txExecutionResultName ?? "");
    const leaderResult = String(
      receipt?.consensus_data?.leader_receipt?.[0]?.execution_result ?? ""
    ).toUpperCase();
    if (executionName === "FINISHED_WITH_ERROR" || leaderResult.includes("ERROR")) {
      throw new Error(
        "The contract rejected this action. Check that you are the right party and that the agreement is at the right step."
      );
    }
    const consensus = String(receipt?.resultName ?? "");
    if (["DISAGREE", "NO_MAJORITY", "MAJORITY_DISAGREE", "TIMEOUT", "DETERMINISTIC_VIOLATION"].includes(consensus)) {
      throw new Error(
        action.type === "resolve"
          ? "The validators could not agree on a verdict this time. Try again."
          : "The validators did not agree on this transaction. Try again."
      );
    }
  }

  private toCall(action: ClaimCheckAction): { functionName: string; args: any[] } {
    switch (action.type) {
      case "create": {
        const d = action.data;
        return {
          functionName: "create_agreement",
          args: [d.worker, d.title, d.brief, d.criteria, d.deadline, BigInt(d.amount)],
        };
      }
      case "accept":
        return { functionName: "accept_agreement", args: [BigInt(action.id)] };
      case "submit":
        return { functionName: "submit_work", args: [BigInt(action.id), action.summary, action.url] };
      case "approve":
        return { functionName: "approve_work", args: [BigInt(action.id)] };
      case "dispute":
        return {
          functionName: "open_dispute",
          args: [BigInt(action.id), action.reason, action.evidenceUrl],
        };
      case "resolve":
        return { functionName: "resolve_dispute", args: [BigInt(action.id)] };
    }
  }
}

export default ClaimCheck;

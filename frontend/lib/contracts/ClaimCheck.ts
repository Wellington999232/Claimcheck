import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type {
  Agreement,
  ClaimCheckAction,
} from "./claimcheckTypes";

/**
 * Thin wrapper around the ClaimCheck intelligent contract.
 * Reads work without a wallet; writes need a connected account.
 */
class ClaimCheck {
  private contractAddress: `0x${string}`;
  private client: ReturnType<typeof createClient>;

  constructor(contractAddress: string, address?: string | null, studioUrl?: string) {
    this.contractAddress = contractAddress as `0x${string}`;
    const config: any = { chain: studionet };
    if (address) config.account = address as `0x${string}`;
    if (studioUrl) config.endpoint = studioUrl;
    this.client = createClient(config);
  }

  async getCount(): Promise<number> {
    const count: any = await this.client.readContract({
      address: this.contractAddress,
      functionName: "get_count",
      args: [],
    });
    return Number(count) || 0;
  }

  async getAgreement(id: number | string): Promise<Agreement> {
    const raw: any = await this.client.readContract({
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
    const { functionName, args } = this.toCall(action);
    const txHash = await this.client.writeContract({
      address: this.contractAddress,
      functionName,
      args,
      value: BigInt(0),
    });

    // Resolution makes every validator call an LLM, so allow it more time.
    const slow = action.type === "resolve";
    const receipt: any = await this.client.waitForTransactionReceipt({
      hash: txHash,
      status: "ACCEPTED" as any,
      retries: slow ? 60 : 24,
      interval: 5000,
    });

    // "Accepted" only means the network processed the transaction. It can still
    // have failed inside the contract, or the validators may have disagreed.
    const executionResult = String(
      receipt?.consensus_data?.leader_receipt?.[0]?.execution_result ?? ""
    ).toUpperCase();
    if (executionResult.includes("ERROR")) {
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

"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import ClaimCheck from "../contracts/ClaimCheck";
import type { Agreement, ClaimCheckAction } from "../contracts/claimcheckTypes";
import { getStudioUrl } from "../genlayer/client";
import { useWallet } from "../genlayer/wallet";
import { success, error } from "../utils/toast";

/** Address of the deployed ClaimCheck contract ("" if not configured). */
export function getClaimCheckAddress(): string {
  return process.env.NEXT_PUBLIC_CLAIMCHECK_ADDRESS || "";
}

export function useClaimCheckContract(): ClaimCheck | null {
  const { address } = useWallet();
  const contractAddress = getClaimCheckAddress();
  const studioUrl = getStudioUrl();

  return useMemo(() => {
    if (!contractAddress) return null;
    return new ClaimCheck(contractAddress, address, studioUrl);
  }, [contractAddress, address, studioUrl]);
}

export function useAgreements() {
  const contract = useClaimCheckContract();
  return useQuery<Agreement[], Error>({
    queryKey: ["agreements"],
    queryFn: () => (contract ? contract.getAgreements() : Promise.resolve([])),
    enabled: !!contract,
    refetchOnWindowFocus: true,
    staleTime: 2000,
  });
}

const SUCCESS_MESSAGES: Record<ClaimCheckAction["type"], string> = {
  create: "Agreement created",
  accept: "Agreement accepted",
  submit: "Work submitted",
  approve: "Work approved",
  dispute: "Dispute opened",
  resolve: "The validators have ruled",
};

/** One hook for every write action; tracks which agreement is busy. */
export function useClaimCheckAction() {
  const contract = useClaimCheckContract();
  const { address } = useWallet();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (action: ClaimCheckAction) => {
      if (!contract) {
        throw new Error("Contract not configured. Set NEXT_PUBLIC_CLAIMCHECK_ADDRESS in frontend/.env.");
      }
      if (!address) {
        throw new Error("Connect your wallet first.");
      }
      await contract.perform(action);
      return action;
    },
    onSuccess: (action) => {
      queryClient.invalidateQueries({ queryKey: ["agreements"] });
      success(SUCCESS_MESSAGES[action.type]);
    },
    onError: (err: any) => {
      error("Action failed", { description: err?.message || "Please try again." });
    },
  });

  const pendingId =
    mutation.isPending && mutation.variables && "id" in mutation.variables
      ? mutation.variables.id
      : null;

  return {
    run: mutation.mutate,
    runAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    pendingId,
    pendingType: mutation.isPending ? mutation.variables?.type : undefined,
  };
}

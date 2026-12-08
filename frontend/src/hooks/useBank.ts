import { useEffect } from "react";
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import type { Address } from "viem";
import { cryptoBankAbi } from "../abi/cryptoBank";
import { CONTRACT_ADDRESS, TARGET_CHAIN_ID } from "../lib/config";

const base = { abi: cryptoBankAbi, address: CONTRACT_ADDRESS, chainId: TARGET_CHAIN_ID } as const;

export function useBankStats() {
  return useReadContract({ ...base, functionName: "getBankStats", query: { refetchInterval: 5000 } });
}

export function useBankMeta() {
  const paused = useReadContract({ ...base, functionName: "paused", query: { refetchInterval: 5000 } });
  const owner = useReadContract({ ...base, functionName: "owner" });
  const maxBalance = useReadContract({ ...base, functionName: "maxBalance", query: { refetchInterval: 10000 } });
  return { paused: paused.data, owner: owner.data, maxBalance: maxBalance.data };
}

export function useMyAccount() {
  const { address } = useAccount();
  return useReadContract({
    ...base,
    functionName: "getAccount",
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 5000 },
  });
}

export function useCanLiquidate(borrower?: Address) {
  return useReadContract({
    ...base,
    functionName: "canLiquidate",
    args: borrower ? [borrower] : undefined,
    query: { enabled: !!borrower, refetchInterval: 5000 },
  });
}

export function useAccountOf(user?: Address) {
  return useReadContract({
    ...base,
    functionName: "getAccount",
    args: user ? [user] : undefined,
    query: { enabled: !!user, refetchInterval: 5000 },
  });
}

type WriteName =
  | "deposit" | "withdraw" | "claimInterest" | "takeLoan" | "repayLoan"
  | "liquidate" | "updateMaxBalance" | "pause" | "unpause" | "emergencyWithdraw";

/** Envía una tx, espera su confirmación y refresca las lecturas del banco. */
export function useBankTx() {
  const qc = useQueryClient();
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, chainId: TARGET_CHAIN_ID });

  useEffect(() => {
    if (receipt.isSuccess) qc.invalidateQueries();
  }, [receipt.isSuccess, qc]);

  const send = (functionName: WriteName, args?: readonly unknown[], value?: bigint) =>
    writeContract({
      ...base,
      functionName,
      args: args as never,
      value,
    } as never);

  const error_ = error ?? receipt.error;
  return {
    send,
    reset,
    hash,
    isSigning: isPending,
    isConfirming: !!hash && receipt.isLoading,
    isSuccess: receipt.isSuccess,
    error: error_,
    busy: isPending || (!!hash && receipt.isLoading),
  };
}

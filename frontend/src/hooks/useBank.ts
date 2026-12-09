import { useEffect, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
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

/**
 * Sends a tx: simulates it first (to surface contract errors without spending gas or opening the wallet),
 * then signs it, waits for confirmation and refreshes the bank reads.
 */
export function useBankTx() {
  const qc = useQueryClient();
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: TARGET_CHAIN_ID });
  const { writeContract, data: hash, isPending, error, reset: resetWrite } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash, chainId: TARGET_CHAIN_ID });
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<unknown>();

  useEffect(() => {
    if (receipt.isSuccess) qc.invalidateQueries();
  }, [receipt.isSuccess, qc]);

  const reset = () => {
    setSimError(undefined);
    resetWrite();
  };

  const send = async (functionName: WriteName, args?: readonly unknown[], value?: bigint) => {
    const request = { ...base, functionName, args: args as never, value } as never;
    resetWrite();
    setSimError(undefined);
    setSimulating(true);
    try {
      await publicClient?.simulateContract({ ...(request as object), account: address } as never);
    } catch (e) {
      setSimError(e);
      return;
    } finally {
      setSimulating(false);
    }
    writeContract(request);
  };

  return {
    send,
    reset,
    hash,
    isSimulating: simulating,
    isSigning: isPending,
    isConfirming: !!hash && receipt.isLoading,
    isSuccess: receipt.isSuccess,
    error: simError ?? error ?? receipt.error,
    busy: simulating || isPending || (!!hash && receipt.isLoading),
  };
}

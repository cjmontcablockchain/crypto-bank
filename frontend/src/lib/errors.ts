import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

const MESSAGES: Record<string, string> = {
  MaxBalanceExceeded: "This deposit would exceed the maximum balance allowed per user.",
  InsufficientBalance: "The amount exceeds your deposit or the bank's available liquidity.",
  TransferFailed: "The ETH transfer failed.",
  NoDeposit: "You have no deposit.",
  InvalidAmount: "Invalid amount (check the minimums).",
  InsufficientCollateral: "Insufficient collateral: 150% of the loan amount is required.",
  NoLoan: "There is no active loan.",
  LoanHealthy: "The loan is healthy and cannot be liquidated.",
  ZeroAddress: "Invalid address.",
  InsufficientLiquidity: "The bank does not have enough free liquidity right now.",
  InsufficientRepayment: "You must pay the full debt (principal + interest) to liquidate.",
  UtilizationExceeded: "The bank reached its lending limit (80% of total deposits).",
  EnforcedPause: "The bank is paused.",
  ExpectedPause: "The bank must be paused for this action.",
  OwnableUnauthorizedAccount: "Only the owner can do this.",
};

export function parseError(err: unknown): string {
  if (err instanceof BaseError) {
    if (err.walk((e) => e instanceof UserRejectedRequestError)) {
      return "Transaction rejected in your wallet.";
    }
    const reverted = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName;
      if (name) return MESSAGES[name] ?? name;
      if (reverted.reason) return reverted.reason;
    }
    return err.shortMessage;
  }
  return err instanceof Error ? err.message : "Unknown error";
}

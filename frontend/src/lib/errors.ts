import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

const MESSAGES: Record<string, string> = {
  MaxBalanceExceeded: "Superas el balance máximo permitido por usuario.",
  InsufficientBalance: "Saldo insuficiente (en tu cuenta o en el banco).",
  TransferFailed: "Falló la transferencia de ETH.",
  NoDeposit: "No tienes ningún depósito.",
  InvalidAmount: "Cantidad inválida (revisa los mínimos).",
  InsufficientCollateral: "Colateral insuficiente: se requiere el 150 % del préstamo.",
  NoLoan: "No hay préstamo activo.",
  LoanHealthy: "El préstamo es saludable: no se puede liquidar.",
  ZeroAddress: "Dirección inválida.",
  InsufficientLiquidity: "El banco no tiene liquidez libre suficiente ahora mismo.",
  InsufficientRepayment: "Debes pagar la deuda completa (principal + intereses) para liquidar.",
  UtilizationExceeded: "El banco alcanzó su límite de préstamos (80 % de los depósitos).",
  EnforcedPause: "El banco está pausado.",
  ExpectedPause: "El banco debe estar pausado para esta acción.",
  OwnableUnauthorizedAccount: "Solo el owner puede hacer esto.",
};

export function parseError(err: unknown): string {
  if (err instanceof BaseError) {
    if (err.walk((e) => e instanceof UserRejectedRequestError)) {
      return "Transacción rechazada en la wallet.";
    }
    const reverted = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName;
      if (name) return MESSAGES[name] ?? name;
      if (reverted.reason) return reverted.reason;
    }
    return err.shortMessage;
  }
  return err instanceof Error ? err.message : "Error desconocido";
}

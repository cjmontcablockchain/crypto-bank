import { parseError } from "../lib/errors";
import type { useBankTx } from "../hooks/useBank";

type Tx = ReturnType<typeof useBankTx>;

export function TxStatus({ tx }: { tx: Tx }) {
  if (tx.isSigning) return <p className="tx pending">Confirma la transacción en tu wallet…</p>;
  if (tx.isConfirming)
    return <p className="tx pending">Esperando confirmación… <code>{tx.hash?.slice(0, 12)}…</code></p>;
  if (tx.isSuccess) return <p className="tx ok">✓ Transacción confirmada.</p>;
  if (tx.error) return <p className="tx fail">✕ {parseError(tx.error)}</p>;
  return null;
}

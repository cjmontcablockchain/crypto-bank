import { parseError } from "../lib/errors";
import type { useBankTx } from "../hooks/useBank";

type Tx = ReturnType<typeof useBankTx>;

export function TxStatus({ tx }: { tx: Tx }) {
  if (tx.isSimulating) return <p className="tx pending">Checking the transaction…</p>;
  if (tx.isSigning) return <p className="tx pending">Confirm the transaction in your wallet…</p>;
  if (tx.isConfirming)
    return <p className="tx pending">Waiting for confirmation… <code>{tx.hash?.slice(0, 12)}…</code></p>;
  if (tx.isSuccess) return <p className="tx ok">✓ Transaction confirmed.</p>;
  if (tx.error) return <p className="tx fail">✕ {parseError(tx.error)}</p>;
  return null;
}

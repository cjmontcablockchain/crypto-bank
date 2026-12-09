import { useAccount } from "wagmi";
import { useBankMeta, useBankTx } from "../hooks/useBank";
import { ActionForm } from "./ActionForm";
import { TxStatus } from "./TxStatus";

export function Admin() {
  const { address } = useAccount();
  const { owner, paused } = useBankMeta();
  const pauseTx = useBankTx();
  const emergency = useBankTx();

  if (!address || !owner || address.toLowerCase() !== owner.toLowerCase()) return null;

  return (
    <section>
      <h2>Administration <span className="badge">owner</span></h2>
      <div className="grid">
        <div className="card">
          <h3>{paused ? "Unpause bank" : "Pause bank"}</h3>
          <button className={paused ? "" : "danger"} disabled={pauseTx.busy}
            onClick={() => pauseTx.send(paused ? "unpause" : "pause")}>
            {paused ? "Unpause" : "Pause"}
          </button>
          <TxStatus tx={pauseTx} />
        </div>
        <div className="card">
          <h3>Emergency withdrawal</h3>
          <p className="muted small">Only while paused. Sends the entire balance to the owner.</p>
          <button className="danger" disabled={!paused || emergency.busy} onClick={() => emergency.send("emergencyWithdraw")}>
            Withdraw all
          </button>
          <TxStatus tx={emergency} />
        </div>
        <ActionForm
          title="Max balance per user"
          button="Update"
          placeholder="New maximum (ETH)"
          onSubmit={(tx, amount) => tx.send("updateMaxBalance", [amount])}
        />
      </div>
    </section>
  );
}

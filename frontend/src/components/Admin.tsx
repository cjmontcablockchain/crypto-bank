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
      <h2>Administración <span className="badge">owner</span></h2>
      <div className="grid">
        <div className="card">
          <h3>{paused ? "Reanudar banco" : "Pausar banco"}</h3>
          <button className={paused ? "" : "danger"} disabled={pauseTx.busy}
            onClick={() => pauseTx.send(paused ? "unpause" : "pause")}>
            {paused ? "Reanudar" : "Pausar"}
          </button>
          <TxStatus tx={pauseTx} />
        </div>
        <div className="card">
          <h3>Retiro de emergencia</h3>
          <p className="muted small">Solo con el banco pausado. Envía todo el balance al owner.</p>
          <button className="danger" disabled={!paused || emergency.busy} onClick={() => emergency.send("emergencyWithdraw")}>
            Retirar todo
          </button>
          <TxStatus tx={emergency} />
        </div>
        <ActionForm
          title="Balance máximo por usuario"
          button="Actualizar"
          placeholder="Nuevo máximo (ETH)"
          onSubmit={(tx, amount) => tx.send("updateMaxBalance", [amount])}
        />
      </div>
    </section>
  );
}

import { useBankTx, useMyAccount, useBankMeta } from "../hooks/useBank";
import { fmtEth } from "../lib/format";
import { TxStatus } from "./TxStatus";
import { ActionForm } from "./ActionForm";

export function AccountCard() {
  const { data } = useMyAccount();
  const { paused } = useBankMeta();
  const claim = useBankTx();
  const [deposit, interest, total, loan, collateral, health, loanInterest] = data ?? [];
  const noDeposit = !deposit || deposit === 0n;

  return (
    <section>
      <h2>Mi cuenta</h2>
      <div className="stats">
        <div className="stat"><span className="muted small">Depósito</span><strong>{fmtEth(deposit)} ETH</strong></div>
        <div className="stat"><span className="muted small">Interés acumulado</span><strong>{fmtEth(interest, 6)} ETH</strong></div>
        <div className="stat"><span className="muted small">Total</span><strong>{fmtEth(total)} ETH</strong></div>
      </div>

      <div className="grid">
        <ActionForm
          title="Depositar"
          description="Mínimo 0.01 ETH. Genera 5 % anual."
          button="Depositar"
          disabled={paused}
          onSubmit={(tx, amount) => tx.send("deposit", [], amount)}
        />
        <ActionForm
          title="Retirar"
          button="Retirar"
          disabled={paused || noDeposit}
          maxValue={deposit}
          hint="Retirar acredita el interés pendiente antes de restar."
          onSubmit={(tx, amount) => tx.send("withdraw", [amount])}
        />
      </div>

      <div className="card">
        <div className="row between">
          <div>
            <h3>Reclamar intereses</h3>
            <p className="muted">Disponible: {fmtEth(interest, 6)} ETH</p>
          </div>
          <button disabled={paused || noDeposit || claim.busy} onClick={() => claim.send("claimInterest")}>
            {claim.busy ? "Procesando…" : "Reclamar"}
          </button>
        </div>
        <TxStatus tx={claim} />
      </div>

      {loan !== undefined && loan > 0n && (
        <div className="card warn-box">
          <h3>Préstamo activo</h3>
          <p>Principal: <b>{fmtEth(loan)} ETH</b> · Intereses (8 % anual): <b>{fmtEth(loanInterest, 6)} ETH</b> · Colateral: <b>{fmtEth(collateral)} ETH</b></p>
          <p>
            Health factor:{" "}
            <b className={health! < 120n ? "bad-text" : health! < 150n ? "warn-text" : "good-text"}>{health?.toString()} %</b>
            <span className="muted small"> (liquidable bajo 120 %)</span>
          </p>
        </div>
      )}
    </section>
  );
}

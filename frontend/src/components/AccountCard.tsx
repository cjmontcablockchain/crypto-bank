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
      <h2>My account</h2>
      <div className="stats">
        <div className="stat"><span className="muted small">Deposit</span><strong>{fmtEth(deposit)} ETH</strong></div>
        <div className="stat"><span className="muted small">Accrued interest</span><strong>{fmtEth(interest, 6)} ETH</strong></div>
        <div className="stat"><span className="muted small">Total</span><strong>{fmtEth(total)} ETH</strong></div>
      </div>

      <div className="grid">
        <ActionForm
          title="Deposit"
          description="Minimum 0.01 ETH. Earns 5% APY."
          button="Deposit"
          disabled={paused}
          onSubmit={(tx, amount) => tx.send("deposit", [], amount)}
        />
        <ActionForm
          title="Withdraw"
          button="Withdraw"
          disabled={paused || noDeposit}
          maxValue={deposit}
          hint="Pending interest is credited before the withdrawal."
          onSubmit={(tx, amount) => tx.send("withdraw", [amount])}
        />
      </div>

      <div className="card">
        <div className="row between">
          <div>
            <h3>Claim interest</h3>
            <p className="muted">Available: {fmtEth(interest, 6)} ETH</p>
          </div>
          <button disabled={paused || noDeposit || claim.busy} onClick={() => claim.send("claimInterest")}>
            {claim.busy ? "Processing…" : "Claim"}
          </button>
        </div>
        <TxStatus tx={claim} />
      </div>

      {loan !== undefined && loan > 0n && (
        <div className="card warn-box">
          <h3>Active loan</h3>
          <p>Principal: <b>{fmtEth(loan)} ETH</b> · Interest (8% APR): <b>{fmtEth(loanInterest, 6)} ETH</b> · Collateral: <b>{fmtEth(collateral)} ETH</b></p>
          <p>
            Health factor:{" "}
            <b className={health! < 120n ? "bad-text" : health! < 150n ? "warn-text" : "good-text"}>{health?.toString()} %</b>
            <span className="muted small"> (liquidatable below 120%)</span>
          </p>
        </div>
      )}
    </section>
  );
}

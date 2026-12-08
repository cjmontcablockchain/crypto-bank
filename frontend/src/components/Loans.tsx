import { useState } from "react";
import { formatEther, parseEther } from "viem";
import { useBankMeta, useBankTx, useMyAccount } from "../hooks/useBank";
import { fmtEth } from "../lib/format";
import { ActionForm } from "./ActionForm";
import { TxStatus } from "./TxStatus";

function TakeLoan({ paused }: { paused?: boolean }) {
  const tx = useBankTx();
  const [value, setValue] = useState("");
  let loan: bigint | undefined;
  try { loan = value ? parseEther(value) : undefined; } catch { loan = undefined; }
  const collateral = loan ? (loan * 150n) / 100n : 0n;
  const tooSmall = loan !== undefined && loan < parseEther("0.01");

  return (
    <div className="card">
      <h3>Borrow</h3>
      <p className="muted">Minimum 0.01 ETH · 8% APR · 150% collateral.</p>
      <div className="row">
        <input inputMode="decimal" placeholder="Amount to borrow (ETH)" value={value}
          onChange={(e) => { setValue(e.target.value); tx.reset(); }} />
        <button disabled={paused || tx.busy || !loan || tooSmall}
          onClick={() => loan && tx.send("takeLoan", [loan], collateral)}>
          {tx.busy ? "Processing…" : "Borrow"}
        </button>
      </div>
      {loan && <p className="muted small">Collateral to send: <b>{formatEther(collateral)} ETH</b></p>}
      {tooSmall && <p className="tx fail">The minimum is 0.01 ETH.</p>}
      <TxStatus tx={tx} />
    </div>
  );
}

export function Loans() {
  const { paused } = useBankMeta();
  const { data } = useMyAccount();
  const loan = data?.[3];
  const debt = loan ? loan + (data?.[6] ?? 0n) : undefined;

  return (
    <section>
      <h2>Loans</h2>
      <div className="grid">
        <TakeLoan paused={paused} />
        <ActionForm
          title="Repay loan"
          description={debt ? `Current debt: ${fmtEth(debt, 6)} ETH (principal + interest)` : "You have no active loan."}
          button="Repay"
          disabled={paused || !loan}
          maxValue={debt ? debt + debt / 1000n : undefined}
          hint="Interest is paid first, then principal. Collateral is released in proportion to the principal repaid; any excess is refunded."
          onSubmit={(tx, amount) => tx.send("repayLoan", [], amount)}
        />
      </div>
    </section>
  );
}

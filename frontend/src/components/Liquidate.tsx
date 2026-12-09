import { useState } from "react";
import { isAddress } from "viem";
import { useAccountOf, useBankMeta, useBankTx, useCanLiquidate } from "../hooks/useBank";
import { fmtEth } from "../lib/format";
import { TxStatus } from "./TxStatus";

export function Liquidate() {
  const { paused } = useBankMeta();
  const [addr, setAddr] = useState("");
  const valid = isAddress(addr);
  const target = valid ? addr : undefined;
  const { data: can } = useCanLiquidate(target);
  const { data: acc } = useAccountOf(target);
  const tx = useBankTx();

  const principal = acc?.[3] ?? 0n;
  const debt = principal + (acc?.[6] ?? 0n);
  const collateral = acc?.[4] ?? 0n;
  const hasLoan = principal > 0n;
  // Send 1% extra to cover interest accruing until the tx is mined; any excess is refunded.
  const toSend = debt + debt / 100n;

  return (
    <section>
      <h2>Liquidations</h2>
      <div className="card">
        <p className="muted">
          Anyone can liquidate a loan whose collateral falls below 120% of its debt.
          The liquidator pays the full debt and receives all of the collateral.
        </p>
        <div className="row">
          <input placeholder="0x… borrower address" value={addr}
            onChange={(e) => { setAddr(e.target.value.trim()); tx.reset(); }} />
          <button disabled={paused || !valid || !can || tx.busy} onClick={() => tx.send("liquidate", [addr], toSend)}>
            {tx.busy ? "Processing…" : "Liquidate"}
          </button>
        </div>
        {addr && !valid && <p className="tx fail">Invalid address.</p>}
        {valid && hasLoan && (
          <p className="muted small">
            Debt: <b>{fmtEth(debt, 6)} ETH</b> · Collateral: <b>{fmtEth(collateral)} ETH</b> ·{" "}
            {can ? <>Estimated profit: <b>{fmtEth(collateral > debt ? collateral - debt : 0n, 6)} ETH</b> ⚠ Liquidatable</> : "Healthy loan"}
          </p>
        )}
        {valid && !hasLoan && <p className="muted small">This address has no active loan.</p>}
        <TxStatus tx={tx} />
      </div>
    </section>
  );
}

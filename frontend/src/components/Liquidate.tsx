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
  // Se envía un 1 % extra por el interés que se acumula hasta que se mine la tx; el exceso se devuelve.
  const toSend = debt + debt / 100n;

  return (
    <section>
      <h2>Liquidaciones</h2>
      <div className="card">
        <p className="muted">
          Cualquiera puede liquidar un préstamo cuyo colateral caiga bajo el 120 % de la deuda.
          El liquidador paga la deuda completa y recibe todo el colateral.
        </p>
        <div className="row">
          <input placeholder="0x… dirección del prestatario" value={addr}
            onChange={(e) => { setAddr(e.target.value.trim()); tx.reset(); }} />
          <button disabled={paused || !valid || !can || tx.busy} onClick={() => tx.send("liquidate", [addr], toSend)}>
            {tx.busy ? "Procesando…" : "Liquidar"}
          </button>
        </div>
        {addr && !valid && <p className="tx fail">Dirección inválida.</p>}
        {valid && hasLoan && (
          <p className="muted small">
            Deuda: <b>{fmtEth(debt, 6)} ETH</b> · Colateral: <b>{fmtEth(collateral)} ETH</b> ·{" "}
            {can ? <>Ganancia estimada: <b>{fmtEth(collateral > debt ? collateral - debt : 0n, 6)} ETH</b> ⚠ Liquidable</> : "Préstamo saludable"}
          </p>
        )}
        {valid && !hasLoan && <p className="muted small">Esa dirección no tiene préstamo activo.</p>}
        <TxStatus tx={tx} />
      </div>
    </section>
  );
}

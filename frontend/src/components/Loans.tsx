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
      <h3>Pedir préstamo</h3>
      <p className="muted">Mínimo 0.01 ETH · interés 8 % anual · colateral 150 %.</p>
      <div className="row">
        <input inputMode="decimal" placeholder="Cantidad a pedir (ETH)" value={value}
          onChange={(e) => { setValue(e.target.value); tx.reset(); }} />
        <button disabled={paused || tx.busy || !loan || tooSmall}
          onClick={() => loan && tx.send("takeLoan", [loan], collateral)}>
          {tx.busy ? "Procesando…" : "Solicitar"}
        </button>
      </div>
      {loan && <p className="muted small">Colateral a enviar: <b>{formatEther(collateral)} ETH</b></p>}
      {tooSmall && <p className="tx fail">El mínimo es 0.01 ETH.</p>}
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
      <h2>Préstamos</h2>
      <div className="grid">
        <TakeLoan paused={paused} />
        <ActionForm
          title="Repagar préstamo"
          description={debt ? `Deuda actual: ${fmtEth(debt, 6)} ETH (principal + intereses)` : "No tienes préstamo activo."}
          button="Repagar"
          disabled={paused || !loan}
          maxValue={debt ? debt + debt / 1000n : undefined}
          hint="Se paga primero el interés y luego el principal. El colateral se libera en proporción al principal; el exceso se devuelve."
          onSubmit={(tx, amount) => tx.send("repayLoan", [], amount)}
        />
      </div>
    </section>
  );
}

import { useBankMeta, useBankStats } from "../hooks/useBank";
import { fmtEth } from "../lib/format";

export function BankStats() {
  const { data } = useBankStats();
  const { paused, maxBalance } = useBankMeta();
  const [deposits, loans, balance, liquidity] = data ?? [];

  const items = [
    ["Depósitos totales", `${fmtEth(deposits)} ETH`],
    ["Préstamos activos", `${fmtEth(loans)} ETH`],
    ["Balance del banco", `${fmtEth(balance)} ETH`],
    ["Liquidez disponible", `${fmtEth(liquidity)} ETH`],
    ["Máx. por usuario", `${fmtEth(maxBalance)} ETH`],
  ];

  return (
    <section>
      <div className="section-head">
        <h2>Estado del banco</h2>
        <span className={`badge ${paused ? "bad" : "good"}`}>{paused ? "Pausado" : "Operativo"}</span>
      </div>
      <div className="stats">
        {items.map(([label, value]) => (
          <div key={label} className="stat">
            <span className="muted small">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p className="muted small">APY 5 % simple · Colateral 150 % · Liquidación bajo 120 %</p>
    </section>
  );
}

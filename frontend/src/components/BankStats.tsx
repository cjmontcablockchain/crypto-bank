import { useBankMeta, useBankStats } from "../hooks/useBank";
import { fmtEth } from "../lib/format";

export function BankStats() {
  const { data } = useBankStats();
  const { paused, maxBalance } = useBankMeta();
  const [deposits, loans, balance, liquidity] = data ?? [];

  const items = [
    ["Total deposits", `${fmtEth(deposits)} ETH`],
    ["Active loans", `${fmtEth(loans)} ETH`],
    ["Bank balance", `${fmtEth(balance)} ETH`],
    ["Available liquidity", `${fmtEth(liquidity)} ETH`],
    ["Max per user", `${fmtEth(maxBalance)} ETH`],
  ];

  return (
    <section>
      <div className="section-head">
        <h2>Bank status</h2>
        <span className={`badge ${paused ? "bad" : "good"}`}>{paused ? "Paused" : "Operational"}</span>
      </div>
      <div className="stats">
        {items.map(([label, value]) => (
          <div key={label} className="stat">
            <span className="muted small">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p className="muted small">5% APY (simple) · 8% borrow rate · 150% collateral · Liquidation below 120%</p>
    </section>
  );
}

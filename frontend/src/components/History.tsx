import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient, useWatchContractEvent } from "wagmi";
import { cryptoBankAbi } from "../abi/cryptoBank";
import { CONTRACT_ADDRESS, DEPLOY_BLOCK, TARGET_CHAIN_ID } from "../lib/config";
import { fmtDate, fmtEth, shortAddr } from "../lib/format";

const LABELS: Record<string, string> = {
  Deposited: "Deposit",
  Withdrawn: "Withdrawal",
  InterestClaimed: "Interest claimed",
  LoanTaken: "Loan taken",
  LoanRepaid: "Loan repaid",
  Liquidated: "Liquidation",
};

export function History() {
  const { address } = useAccount();
  const client = usePublicClient({ chainId: TARGET_CHAIN_ID });
  const qc = useQueryClient();
  const key = ["history", address, CONTRACT_ADDRESS];

  const { data = [], isLoading } = useQuery({
    queryKey: key,
    enabled: !!address && !!client,
    queryFn: async () => {
      const logs = await client!.getContractEvents({
        abi: cryptoBankAbi,
        address: CONTRACT_ADDRESS,
        fromBlock: DEPLOY_BLOCK,
        toBlock: "latest",
      });
      const me = address!.toLowerCase();
      return logs
        .filter((l) => l.eventName in LABELS)
        .filter((l) => {
          const a = l.args as Record<string, string | undefined>;
          return [a.user, a.borrower, a.liquidator].some((x) => x?.toLowerCase() === me);
        })
        .reverse();
    },
  });

  useWatchContractEvent({
    abi: cryptoBankAbi,
    address: CONTRACT_ADDRESS,
    chainId: TARGET_CHAIN_ID,
    onLogs: () => qc.invalidateQueries({ queryKey: key }),
  });

  return (
    <section>
      <h2>History</h2>
      <div className="card">
        {isLoading ? <p className="muted">Loading…</p> : data.length === 0 ? (
          <p className="muted">No activity yet.</p>
        ) : (
          <table>
            <thead><tr><th>Type</th><th>Amount</th><th>Date</th><th>Tx</th></tr></thead>
            <tbody>
              {data.slice(0, 20).map((l) => {
                const a = l.args as Record<string, bigint>;
                const amount = a.amount ?? a.interestAmount ?? a.loanAmount ?? a.repayAmount;
                return (
                  <tr key={`${l.transactionHash}-${l.logIndex}`}>
                    <td>{LABELS[l.eventName]}</td>
                    <td>{fmtEth(amount)} ETH</td>
                    <td>{a.timestamp ? fmtDate(a.timestamp) : "—"}</td>
                    <td><code>{shortAddr(l.transactionHash!)}</code></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

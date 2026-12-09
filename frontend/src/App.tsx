import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { CONTRACT_ADDRESS, TARGET_CHAIN_ID } from "./lib/config";
import { BankStats } from "./components/BankStats";
import { AccountCard } from "./components/AccountCard";
import { Loans } from "./components/Loans";
import { Liquidate } from "./components/Liquidate";
import { Admin } from "./components/Admin";
import { History } from "./components/History";

export default function App() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending } = useSwitchChain();
  const configured = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS);
  const wrongNetwork = isConnected && chainId !== TARGET_CHAIN_ID;
  useChainId();

  return (
    <div className="app">
      <header>
        <h1>🏦 CryptoBank</h1>
        <ConnectButton showBalance={false} />
      </header>

      {!configured ? (
        <div className="card warn-box">
          Set <code>VITE_CONTRACT_ADDRESS</code> in <code>frontend/.env</code> to the deployed contract address.
        </div>
      ) : (
        <>
          <BankStats />
          {!isConnected ? (
            <div className="card center">Connect your wallet to deposit, borrow and view your history.</div>
          ) : wrongNetwork ? (
            <div className="card warn-box center">
              <p>You are connected to the wrong network.</p>
              <button disabled={isPending} onClick={() => switchChain({ chainId: TARGET_CHAIN_ID })}>
                Switch to the correct network
              </button>
            </div>
          ) : (
            <>
              <AccountCard />
              <Loans />
              <Liquidate />
              <Admin />
              <History />
            </>
          )}
        </>
      )}
      <footer className="muted small">Contract: <code>{CONTRACT_ADDRESS || "not configured"}</code></footer>
    </div>
  );
}

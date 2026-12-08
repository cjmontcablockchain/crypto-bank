import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http } from "wagmi";
import { hardhat, sepolia } from "wagmi/chains";
import { WC_PROJECT_ID } from "./lib/config";

export const config = getDefaultConfig({
  appName: "CryptoBank",
  projectId: WC_PROJECT_ID,
  chains: [hardhat, sepolia],
  transports: {
    [hardhat.id]: http("http://127.0.0.1:8545"),
    [sepolia.id]: http(import.meta.env.VITE_SEPOLIA_RPC || undefined),
  },
});

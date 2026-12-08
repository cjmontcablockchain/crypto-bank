import { formatEther } from "viem";

export const fmtEth = (v: bigint | undefined, digits = 4) => {
  if (v === undefined) return "—";
  const n = Number(formatEther(v));
  if (n === 0) return "0";
  if (n < 10 ** -digits) return `<${10 ** -digits}`;
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
};

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export const fmtDate = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleString("en-US");

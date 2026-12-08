import { useState } from "react";
import { parseEther } from "viem";
import { useBankTx } from "../hooks/useBank";
import { TxStatus } from "./TxStatus";

type Props = {
  title: string;
  description?: string;
  button: string;
  placeholder?: string;
  onSubmit: (tx: ReturnType<typeof useBankTx>, amount: bigint) => void;
  disabled?: boolean;
  hint?: string;
  maxValue?: bigint;
};

/** Formulario genérico de una sola cantidad en ETH con estado de transacción. */
export function ActionForm({ title, description, button, placeholder = "0.0", onSubmit, disabled, hint, maxValue }: Props) {
  const tx = useBankTx();
  const [value, setValue] = useState("");

  let amount: bigint | undefined;
  try {
    amount = value ? parseEther(value) : undefined;
  } catch {
    amount = undefined;
  }
  const invalid = !!value && (amount === undefined || amount <= 0n);

  return (
    <div className="card">
      <h3>{title}</h3>
      {description && <p className="muted">{description}</p>}
      <div className="row">
        <input
          inputMode="decimal"
          placeholder={placeholder}
          value={value}
          onChange={(e) => { setValue(e.target.value); tx.reset(); }}
          aria-invalid={invalid}
        />
        {maxValue !== undefined && maxValue > 0n && (
          <button type="button" className="ghost" onClick={() => setValue(formatMax(maxValue))}>MAX</button>
        )}
        <button
          disabled={disabled || tx.busy || !amount || invalid}
          onClick={() => amount && onSubmit(tx, amount)}
        >
          {tx.busy ? "Procesando…" : button}
        </button>
      </div>
      {hint && <p className="muted small">{hint}</p>}
      <TxStatus tx={tx} />
    </div>
  );
}

import { formatEther } from "viem";
const formatMax = (v: bigint) => formatEther(v);

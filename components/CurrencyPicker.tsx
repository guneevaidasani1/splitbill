"use client";
import { useState } from "react";
import { isValidCurrency } from "@/lib/money";

const COMMON = ["USD", "EUR", "GBP", "AED", "SAR", "QAR", "KWD", "BHD", "OMR", "INR", "PKR", "EGP", "CAD", "AUD", "SGD", "JPY"];

export function CurrencyPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const [custom, setCustom] = useState(false);
  const [text, setText] = useState("");
  if (custom) {
    return (
      <form
        className="flex items-center gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          const c = text.trim().toUpperCase();
          if (isValidCurrency(c)) {
            onChange(c);
            setCustom(false);
          }
        }}
      >
        <input
          autoFocus
          maxLength={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setCustom(false)}
          placeholder="ISO"
          className="h-10 w-20 rounded-xl bg-zinc-800 px-2 text-center uppercase outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </form>
    );
  }
  return (
    <select
      aria-label="Currency"
      value={value}
      onChange={(e) => (e.target.value === "__other" ? setCustom(true) : onChange(e.target.value))}
      className="h-10 rounded-xl bg-zinc-800 px-3 font-semibold text-zinc-100 outline-none"
    >
      {!COMMON.includes(value) && <option value={value}>{value}</option>}
      {COMMON.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
      <option value="__other">Other…</option>
    </select>
  );
}

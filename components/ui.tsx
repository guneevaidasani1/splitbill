"use client";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { minorToInput, parseMoneyInput } from "@/lib/money";
import type { Person } from "@/lib/split";

const COLORS = [
  "bg-rose-500", "bg-sky-500", "bg-amber-500", "bg-emerald-500", "bg-violet-500",
  "bg-pink-500", "bg-teal-500", "bg-orange-500", "bg-indigo-500", "bg-lime-600",
];

export function personColor(people: Person[], id: string) {
  const i = Math.max(0, people.findIndex((p) => p.id === id));
  return COLORS[i % COLORS.length];
}

export function Avatar({ name, color, size = "md" }: { name: string; color: string; size?: "sm" | "md" | "lg" }) {
  const s = size === "sm" ? "h-6 w-6 text-xs" : size === "lg" ? "h-12 w-12 text-lg" : "h-8 w-8 text-sm";
  return (
    <span className={`${s} ${color} inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white`}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "soft" };
export function Button({ variant = "primary", className = "", ...rest }: BtnProps) {
  const v = {
    primary: "bg-emerald-500 text-zinc-950 active:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500",
    soft: "bg-zinc-800 text-zinc-100 active:bg-zinc-700 disabled:opacity-40",
    ghost: "bg-transparent text-zinc-300 active:bg-zinc-800 disabled:opacity-40",
    danger: "bg-transparent text-rose-400 active:bg-rose-950",
  }[variant];
  return (
    <button
      {...rest}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold transition-colors select-none ${v} ${className}`}
    />
  );
}

/** Text field for money that commits integer minor units. */
export function MoneyInput({
  value, currency, onChange, className = "", ariaLabel, placeholder,
}: {
  value: number | null;
  currency: string;
  onChange: (minor: number | null) => void;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(value === null ? "" : minorToInput(value, currency));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync external value when not editing
    if (!focused) setText(value === null ? "" : minorToInput(value, currency));
  }, [value, currency, focused]);
  return (
    <input
      inputMode="decimal"
      aria-label={ariaLabel}
      placeholder={placeholder ?? "0.00"}
      value={text}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value.trim() === "") onChange(null);
        else {
          const v = parseMoneyInput(e.target.value, currency);
          if (v !== null) onChange(v);
        }
      }}
      className={`min-h-12 rounded-xl bg-zinc-800 px-3 text-right tabular-nums text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-500 ${className}`}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-zinc-900 p-4 ${className}`}>{children}</div>;
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="flex items-center gap-1">
      <button
        aria-label="Decrease"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="h-11 w-11 rounded-xl bg-zinc-800 text-xl font-bold active:bg-zinc-700"
      >
        −
      </button>
      <span className="w-8 text-center text-lg font-semibold tabular-nums">{value}</span>
      <button
        aria-label="Increase"
        onClick={() => onChange(value + 1)}
        className="h-11 w-11 rounded-xl bg-zinc-800 text-xl font-bold active:bg-zinc-700"
      >
        +
      </button>
    </div>
  );
}

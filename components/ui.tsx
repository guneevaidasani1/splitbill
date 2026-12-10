"use client";
import { animate, useMotionValue, useReducedMotion } from "framer-motion";
import { Minus, Moon, Plus, Sun, type LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { formatMoney, minorToInput, parseMoneyInput } from "@/lib/money";
import type { Person } from "@/lib/split";
import { PERSON_COLORS, surfaces, THEME_KEY, type PersonColor } from "@/lib/theme";

export function personColor(people: Person[], id: string): PersonColor {
  const i = Math.max(0, people.findIndex((p) => p.id === id));
  return PERSON_COLORS[i % PERSON_COLORS.length];
}

export function Avatar({ name, color, size = "md" }: { name: string; color: PersonColor; size?: "sm" | "md" | "lg" | "xl" }) {
  const s = {
    sm: "h-6 w-6 text-xs",
    md: "h-9 w-9 text-sm",
    lg: "h-12 w-12 text-lg",
    xl: "h-14 w-14 text-xl",
  }[size];
  return (
    <span
      aria-hidden
      className={`${s} ${color.solid} inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "lg";
};
export function Button({ variant = "primary", size = "md", className = "", ...rest }: BtnProps) {
  const v = {
    primary:
      "bg-linear-to-b from-accent-hi to-accent text-accent-fg shadow-[0_6px_20px_-8px_var(--glow)] hover:brightness-110 active:brightness-95 disabled:from-raised disabled:to-raised disabled:text-subtle disabled:shadow-none disabled:brightness-100",
    secondary: "bg-raised text-fg hover:bg-raised-hover active:brightness-95 disabled:opacity-40",
    ghost: "bg-transparent text-muted hover:bg-raised hover:text-fg disabled:opacity-40",
    danger: "bg-transparent text-danger-text hover:bg-danger-soft",
  }[variant];
  const s = size === "lg" ? "min-h-14 px-6 text-base" : "min-h-12 px-5 text-[15px]";
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-btn font-semibold transition-[background-color,filter,color,box-shadow] duration-150 select-none disabled:cursor-not-allowed ${s} ${v} ${className}`}
    />
  );
}

export function IconButton({
  icon: Icon,
  label,
  tone = "neutral",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; tone?: "neutral" | "danger" }) {
  const t =
    tone === "danger"
      ? "text-subtle hover:bg-danger-soft hover:text-danger-text"
      : "text-subtle hover:bg-raised hover:text-fg";
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn transition-colors ${t} ${className}`}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </button>
  );
}

/** Formatted price that tweens between values. Always tabular. */
export function Money({ value, currency, className = "" }: { value: number; currency: string; className?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return <span className={`tnum ${className}`}>{formatMoney(reduce ? value : shown, currency)}</span>;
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
      className={`${fieldClass} text-right ${className}`}
    />
  );
}

/** Shared look for text inputs and selects. */
export const fieldClass =
  "min-h-11 rounded-btn bg-raised px-3 text-fg placeholder:text-subtle outline-none transition-shadow hover:bg-raised-hover focus:ring-2 focus:ring-accent focus-visible:outline-none";

export function Card({ children, className = "", raised }: { children: ReactNode; className?: string; raised?: boolean }) {
  return (
    <div className={`rounded-card border border-line p-4 ${raised ? "bg-raised" : "bg-card"} ${className}`}>
      {children}
    </div>
  );
}

export function StepHeading({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-[28px] leading-tight font-bold sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, line }: { icon: LucideIcon; title: string; line: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-line px-6 py-8 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-subtle">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted">{line}</p>
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, label }: { value: number; onChange: (v: number) => void; min?: number; label?: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button
        aria-label="Decrease"
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-10 w-10 items-center justify-center rounded-btn bg-raised hover:bg-raised-hover"
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <span className="tnum w-7 text-center font-semibold">{value}</span>
      <button
        aria-label="Increase"
        onClick={() => onChange(value + 1)}
        className="flex h-10 w-10 items-center justify-center rounded-btn bg-raised hover:bg-raised-hover"
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

/** Logo mark: a receipt torn into two halves. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <path d="M7 5h8v22l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6V7a2 2 0 0 1 2-2z" fill={`url(#${id})`} />
      <path d="M17 3h8a2 2 0 0 1 2 2v18.4l-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6z" fill={`url(#${id})`} opacity="0.85" />
      <g stroke="#022c22" strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
        <path d="M8.5 11h4M8.5 15h4M8.5 19h2.5" />
        <path d="M19.5 9h4M19.5 13h4M19.5 17h2.5" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight">SplitBill</span>
    </span>
  );
}

// ---------- theme ----------

function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}
const themeSnapshot = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, themeSnapshot, () => "dark" as const);
  const next = theme === "dark" ? "light" : "dark";
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", surfaces[theme].bg);
  }, [theme]);
  return (
    <button
      onClick={() => {
        document.documentElement.classList.toggle("dark", next === "dark");
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* private mode */
        }
      }}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      className="inline-flex h-10 w-10 items-center justify-center rounded-btn text-muted transition-colors hover:bg-raised hover:text-fg"
    >
      {theme === "dark" ? <Sun className="h-[18px] w-[18px]" aria-hidden /> : <Moon className="h-[18px] w-[18px]" aria-hidden />}
    </button>
  );
}

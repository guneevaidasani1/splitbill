"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { currencyDigits } from "./money";
import type { ParsedReceipt } from "./receipt";
import type { Assignment, Assignments, Charge, Item, Person } from "./split";

export type Tip = { mode: "percent"; value: number } | { mode: "fixed"; value: number };

export interface Bill {
  step: number;
  currency: string;
  items: Item[];
  charges: Charge[];
  receiptTotal: number | null;
  receiptSubtotal: number | null;
  people: Person[];
  assignments: Assignments;
  tip: Tip;
  source: "gemini" | "tesseract" | "manual" | null;
}

export const STEPS = ["Scan", "Review", "People", "Assign", "Extras", "Summary"] as const;

const KEY = "splitbill:v1";

export const emptyBill = (currency = "USD"): Bill => ({
  step: 0,
  currency,
  items: [],
  charges: [],
  receiptTotal: null,
  receiptSubtotal: null,
  people: [],
  assignments: {},
  tip: { mode: "percent", value: 0 },
  source: null,
});

export function guessCurrency(): string {
  if (typeof navigator === "undefined") return "USD";
  const region = (navigator.language.split("-")[1] ?? "").toUpperCase();
  const map: Record<string, string> = {
    US: "USD", GB: "GBP", AE: "AED", SA: "SAR", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR",
    IN: "INR", PK: "PKR", CA: "CAD", AU: "AUD", JP: "JPY", DE: "EUR", FR: "EUR", ES: "EUR",
    IT: "EUR", NL: "EUR", IE: "EUR", EG: "EGP", SG: "SGD", MY: "MYR",
  };
  return map[region] ?? "USD";
}

/** Bill state persisted to localStorage. `hydrated` is false until loaded on the client. */
export function useBill() {
  const [bill, setBill] = useState<Bill>(() => emptyBill());
  const [hydrated, setHydrated] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    let next: Bill = emptyBill(guessCurrency());
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) next = { ...next, ...(JSON.parse(raw) as Bill) };
    } catch {
      /* ignore corrupt state */
    }
    setBill(next);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(bill));
    } catch {
      /* storage full / private mode */
    }
  }, [bill, hydrated]);

  const update = useCallback((fn: (b: Bill) => Bill) => setBill(fn), []);
  return { bill, update, hydrated };
}

// ---------- pure state helpers ----------

export function loadReceipt(b: Bill, r: ParsedReceipt, source: Bill["source"]): Bill {
  return {
    ...b,
    currency: r.currency,
    items: r.items,
    charges: r.charges,
    receiptTotal: r.total,
    receiptSubtotal: r.subtotal,
    assignments: {},
    source,
    step: 1,
  };
}

/** Change currency, keeping displayed values (12.50 USD -> 12.500 KWD). */
export function changeCurrency(b: Bill, code: string): Bill {
  const diff = currencyDigits(code) - currencyDigits(b.currency);
  const f = (n: number) => (diff >= 0 ? n * 10 ** diff : Math.round(n / 10 ** -diff));
  const fn = (n: number | null) => (n === null ? null : f(n));
  return {
    ...b,
    currency: code,
    items: b.items.map((i) => ({ ...i, unitPrice: f(i.unitPrice), lineTotal: f(i.lineTotal) })),
    charges: b.charges.map((c) => ({ ...c, amount: f(c.amount) })),
    receiptTotal: fn(b.receiptTotal),
    receiptSubtotal: fn(b.receiptSubtotal),
    tip: b.tip.mode === "fixed" ? { mode: "fixed", value: f(b.tip.value) } : b.tip,
  };
}

export function effectiveAssignment(b: Bill, item: Item): Assignment | undefined {
  return b.assignments[item.id] ?? (item.sharedByAll ? { everyone: true } : undefined);
}

export function removePerson(b: Bill, id: string): Bill {
  const assignments: Assignments = {};
  for (const [k, a] of Object.entries(b.assignments)) {
    if (!a || a.everyone) assignments[k] = a;
    else {
      const shares = { ...a.shares };
      delete shares[id];
      assignments[k] = { everyone: false, shares };
    }
  }
  return { ...b, people: b.people.filter((p) => p.id !== id), assignments };
}

export function itemsSum(b: Bill) {
  return b.items.reduce((s, i) => s + i.lineTotal, 0);
}
export function chargesSum(b: Bill) {
  return b.charges.reduce((s, c) => s + c.amount, 0);
}
export function tipAmount(b: Bill): number {
  if (b.tip.mode === "fixed") return Math.max(0, b.tip.value);
  const pct = Math.max(0, b.tip.value);
  return Math.round((itemsSum(b) * pct) / 100);
}

/** Charges including the tip, as passed to computeSplit. */
export function allCharges(b: Bill): Charge[] {
  const tip = tipAmount(b);
  return tip > 0
    ? [...b.charges, { id: "__tip", label: "Tip", amount: tip, type: "tip" }]
    : b.charges;
}

// Shared receipt shape + normalisation used by both the Gemini route and the
// in-browser Tesseract fallback.
import { isValidCurrency, toMinor } from "./money";
import type { Charge, ChargeType, Item } from "./split";

/** Raw shape from the parser, amounts in major units (e.g. 12.5). */
export interface RawReceipt {
  items?: {
    name?: string;
    quantity?: number;
    unitPrice?: number;
    lineTotal?: number;
    sharedByAll?: boolean;
  }[];
  charges?: { label?: string; amount?: number; type?: string }[];
  subtotal?: number | null;
  total?: number | null;
  currency?: string | null;
}

/** Normalised receipt, amounts in integer minor units. */
export interface ParsedReceipt {
  items: Item[];
  charges: Charge[];
  subtotal: number | null;
  total: number | null;
  currency: string;
}

const CHARGE_TYPES: ChargeType[] = ["tax", "service", "fee", "discount"];

const TABLE_ITEMS =
  /\b(water|still|sparkling|bread|naan|nan|roti|rice|pita|papad|poppadom|chips? (&|and) (salsa|dip)|salad bar|table charge|cover|mezze)\b/i;

export function looksSharedByAll(name: string): boolean {
  return TABLE_ITEMS.test(name);
}

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function normalizeReceipt(raw: RawReceipt, fallbackCurrency = "USD"): ParsedReceipt {
  const cur = (raw.currency ?? "").toUpperCase().trim();
  const currency = isValidCurrency(cur) ? cur : fallbackCurrency;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

  const items: Item[] = (raw.items ?? [])
    .map((it) => {
      const quantity = Math.max(1, Math.round(num(it.quantity) ?? 1));
      const unit = num(it.unitPrice);
      let line = num(it.lineTotal);
      if (line === null && unit !== null) line = unit * quantity;
      if (line === null) return null;
      const lineTotal = toMinor(Math.abs(line), currency);
      const unitPrice =
        unit !== null ? toMinor(Math.abs(unit), currency) : Math.round(lineTotal / quantity);
      const name = (it.name ?? "").trim() || "Item";
      return {
        id: newId(),
        name,
        quantity,
        unitPrice,
        lineTotal,
        sharedByAll: Boolean(it.sharedByAll) || looksSharedByAll(name),
      } satisfies Item;
    })
    .filter((x): x is Item => x !== null);

  const charges: Charge[] = (raw.charges ?? [])
    .map((c) => {
      const amt = num(c.amount);
      if (amt === null || amt === 0) return null;
      const t = (c.type ?? "").toLowerCase();
      const type: ChargeType = (CHARGE_TYPES as string[]).includes(t)
        ? (t as ChargeType)
        : /disc|off|promo|coupon/i.test(c.label ?? "")
          ? "discount"
          : "fee";
      let amount = toMinor(Math.abs(amt), currency);
      // Convention: discounts are stored negative, everything else positive.
      if (type === "discount") amount = -amount;
      return { id: newId(), label: (c.label ?? "").trim() || type, amount, type } satisfies Charge;
    })
    .filter((x): x is Charge => x !== null);

  const st = num(raw.subtotal);
  const tt = num(raw.total);
  return {
    items,
    charges,
    subtotal: st === null ? null : toMinor(st, currency),
    total: tt === null ? null : toMinor(tt, currency),
    currency,
  };
}

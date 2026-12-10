// Best-effort parser for raw OCR text (Tesseract fallback). Pure, so it's testable.
import type { RawReceipt } from "./receipt";

const CURRENCY_HINTS: [RegExp, string][] = [
  [/\bAED\b|dhs?\b|د\.إ/i, "AED"],
  [/\bSAR\b|ر\.س/i, "SAR"],
  [/\bQAR\b/i, "QAR"],
  [/\bKWD\b|\bKD\b/i, "KWD"],
  [/\bBHD\b|\bBD\b/i, "BHD"],
  [/\bOMR\b/i, "OMR"],
  [/\bINR\b|₹|\bRs\.?\b/i, "INR"],
  [/\bPKR\b/i, "PKR"],
  [/£|\bGBP\b/i, "GBP"],
  [/€|\bEUR\b/i, "EUR"],
  [/¥|\bJPY\b/i, "JPY"],
  [/\bCAD\b|C\$/i, "CAD"],
  [/\bAUD\b|A\$/i, "AUD"],
  [/\$|\bUSD\b/i, "USD"],
];

export function detectCurrency(text: string): string | null {
  for (const [re, code] of CURRENCY_HINTS) if (re.test(text)) return code;
  return null;
}

// A price at the end of the line. Must have 2-3 decimals (12.50, 1,234.50, 12,50, 1.250),
// or a currency symbol right before a whole number (£12). This keeps dates, times and
// clerk/order numbers from being read as prices.
const DECIMAL_PRICE = /(\(?-?(?:\d{1,3}(?:,\d{3})+|\d+)[.,]\d{2,3}\)?)\s*[A-Za-z€£$₹]{0,3}\s*$/;
const SYMBOL_PRICE = /[€£$₹]\s*(\d+)\s*$/;

function toNumber(s: string): number {
  let t = s.replace(/[()\s]/g, "");
  const neg = t.startsWith("-") || s.includes("(");
  t = t.replace("-", "");
  // "1,234.50" -> remove thousands commas; "12,50" -> decimal comma
  if (/,\d{1,2}$/.test(t) && !t.includes(".")) t = t.replace(",", ".");
  else t = t.replace(/,/g, "");
  const n = Number(t);
  return neg ? -n : n;
}

/** Undo common OCR noise around numbers: "25. 00" -> "25.00", "25.O0" -> "25.00". */
export function cleanOcrLine(line: string): string {
  return line
    .replace(/\s+/g, " ")
    .replace(/(\d)\s*([.,])\s+(?=[\dOo])/g, "$1$2")
    .replace(/(?<=\d[.,]?\d*)[Oo]/g, "0")
    .replace(/[\s:;|_'"`]+$/, "")
    .trim();
}

function findPrice(line: string): { amount: number; index: number } | null {
  const m = line.match(DECIMAL_PRICE) ?? line.match(SYMBOL_PRICE);
  if (!m || m.index === undefined) return null;
  const amount = toNumber(m[1] + (line.slice(m.index).includes(")") && !m[1].includes(")") ? ")" : ""));
  if (!Number.isFinite(amount)) return null;
  return { amount, index: m.index };
}

const HAS_WORD = /[A-Za-z؀-ۿ]{2,}/;
const SUBTOTAL = /\bsub\s*-?\s*t[o0][t1il][a4]/i;
// fuzzy: OCR often turns TOTAL into "TOIAL", "T0TAL", "TOIAES"
const TOTAL = /\b(grand\s*)?t[o0][t1il][a4][l1ie]|amount due|balance due/i;
const SKIP =
  /\b(cash|card|visa|master|change|paid|payment|tender|thank|table|guest|server|clerk|cashier|invoice|receipt|date|time|tel|phone|trn|vat\s*no|gst\s*no|order\s*#?)\b/i;
const TAX = /\b(vat|tax|gst|hst|pst)\b/i;
const SERVICE = /\b(service|svc|gratuity|tip)\b/i;
const DISCOUNT = /\b(discount|disc|promo|coupon|off)\b/i;
const FEE = /\b(fee|charge|delivery|packaging|surcharge)\b/i;

export function parseReceiptText(text: string): RawReceipt {
  const out: RawReceipt = { items: [], charges: [], subtotal: null, total: null };
  out.currency = detectCurrency(text);
  const lines = text.split(/\r?\n/).map(cleanOcrLine).filter(Boolean);

  // A label line with no price, waiting for its price on the next line
  // (long item names often wrap: "1 LRG COD & CHIPS" / "£11.95").
  let pending: string | null = null;

  for (const rawLine of lines) {
    const p = findPrice(rawLine);
    if (!p) {
      pending = HAS_WORD.test(rawLine) && !SKIP.test(rawLine) && !TOTAL.test(rawLine) ? rawLine : null;
      continue;
    }
    const { amount } = p;
    let label = rawLine.slice(0, p.index).replace(/[\s:.\-–@xX*€£$₹]+$/, "").trim();
    if (!HAS_WORD.test(label)) {
      if (!pending) continue; // a lone number, e.g. "(€37.50)" under the total
      label = pending; // wrapped line: use the label from the line above
    }
    pending = null;

    if (SUBTOTAL.test(label)) {
      out.subtotal = Math.abs(amount);
      continue;
    }
    if (TOTAL.test(label)) {
      out.total ??= Math.abs(amount); // first total; later ones are often other currencies
      continue;
    }
    if (DISCOUNT.test(label) || amount < 0) {
      out.charges!.push({ label, amount: Math.abs(amount), type: "discount" });
      continue;
    }
    if (TAX.test(label) && !/\bincl/i.test(label)) {
      out.charges!.push({ label, amount, type: "tax" });
      continue;
    }
    if (SERVICE.test(label)) {
      out.charges!.push({ label, amount, type: "service" });
      continue;
    }
    if (SKIP.test(label)) continue;
    if (FEE.test(label)) {
      out.charges!.push({ label, amount, type: "fee" });
      continue;
    }

    // Quantity prefix: "2 x Naan", "2x Naan", "2 Naan"
    let quantity = 1;
    const q = label.match(/^(\d{1,2})\s*[xX*]?\s+(.+)$/);
    if (q) {
      quantity = Number(q[1]) || 1;
      label = q[2];
    }
    // Drop a trailing unit price column ("Naan 2.00")
    const trailingUnit = label.match(/^(.*?)\s+[€£$₹]?\d+[.,]\d{1,3}$/);
    if (trailingUnit) label = trailingUnit[1];

    out.items!.push({
      name: label,
      quantity,
      unitPrice: amount / quantity,
      lineTotal: amount,
      sharedByAll: false,
    });
  }
  return out;
}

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

// A price at the end of the line: 12.50, 1,234.50, 12,50, 1.250 (3dp), optional trailing symbol
const PRICE_AT_END = /(-?\(?\d{1,3}(?:[ ,]\d{3})*(?:[.,]\d{1,3})|-?\(?\d+(?:[.,]\d{1,3})?)\)?\s*[A-Za-z€£$₹]{0,3}\s*$/;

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

const SKIP =
  /\b(sub\s*-?total|total|amount due|balance|cash|card|visa|master|change|paid|payment|tender|thank|table|guest|server|cashier|invoice|receipt|date|time|tel|phone|trn|vat\s*no|gst\s*no|order\s*#?)\b/i;
const TAX = /\b(vat|tax|gst|hst|pst)\b/i;
const SERVICE = /\b(service|svc|gratuity|tip)\b/i;
const DISCOUNT = /\b(discount|disc|promo|coupon|off)\b/i;
const FEE = /\b(fee|charge|delivery|packaging|surcharge)\b/i;

export function parseReceiptText(text: string): RawReceipt {
  const out: RawReceipt = { items: [], charges: [], subtotal: null, total: null };
  out.currency = detectCurrency(text);
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

  for (const line of lines) {
    const m = line.match(PRICE_AT_END);
    if (!m || m.index === undefined) continue;
    const amount = toNumber(m[1] + (line.slice(m.index).includes(")") ? ")" : ""));
    if (!Number.isFinite(amount)) continue;
    let label = line.slice(0, m.index).replace(/[\s:.\-–@xX*]+$/, "").trim();
    // strip currency symbols in label tail
    label = label.replace(/[€£$₹]\s*$/, "").trim();
    if (!/[A-Za-z؀-ۿ]{2,}/.test(label)) continue;

    if (/\bsub\s*-?total\b/i.test(label)) {
      out.subtotal = Math.abs(amount);
      continue;
    }
    if (/\b(grand\s*)?total\b|amount due|balance due/i.test(label)) {
      out.total = Math.abs(amount); // last "total" wins (usually grand total)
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
    // Drop a trailing unit price column ("Naan 2.00") when quantity > 1
    const trailingUnit = label.match(/^(.*?)\s+\d+[.,]\d{1,3}$/);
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

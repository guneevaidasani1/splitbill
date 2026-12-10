// Currency helpers. Amounts are integer minor units; the number of minor-unit
// digits depends on the currency (USD 2, KWD/BHD/OMR 3, JPY 0).

export function currencyDigits(code: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code })
      .resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

export function isValidCurrency(code: string): boolean {
  if (!/^[A-Za-z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat("en", { style: "currency", currency: code });
    return true;
  } catch {
    return false;
  }
}

/** Convert a major-unit number (e.g. 12.5) to integer minor units. */
export function toMinor(value: number, code: string): number {
  if (!Number.isFinite(value)) return 0;
  const d = currencyDigits(code);
  // toFixed first avoids float artefacts like 1.005 * 100 = 100.49999
  return Math.round(Number((value * 10 ** d).toFixed(6)));
}

/** Parse user-typed text ("12.50", "12,50") into minor units, or null. */
export function parseMoneyInput(text: string, code: string): number | null {
  const t = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d*\.?\d*$/.test(t) || t === "" || t === "." || t === "-") return null;
  return toMinor(Number(t), code);
}

/** Minor units -> plain editable string, e.g. 1250 -> "12.50". */
export function minorToInput(minor: number, code: string): string {
  const d = currencyDigits(code);
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  if (d === 0) return sign + abs;
  const s = String(abs).padStart(d + 1, "0");
  return `${sign}${s.slice(0, -d)}.${s.slice(-d)}`;
}

export function formatMoney(minor: number, code: string): string {
  const d = currencyDigits(code);
  const major = minor / 10 ** d; // display only
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    }).format(major);
  } catch {
    return `${minorToInput(minor, code)} ${code}`;
  }
}

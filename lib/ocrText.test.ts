import { describe, expect, it } from "vitest";
import { parseReceiptText } from "./ocrText";
import { normalizeReceipt } from "./receipt";

const SAMPLE = `SPICE GARDEN
Tel 04 123 4567
Date 10/12/2026
2 x Garlic Naan        12.00
Chicken Tikka Masala    45.50
Mineral Water           8.00
Mango Lassi            15.00
Subtotal               80.50
Discount               -5.00
Service Charge 10%      8.05
VAT 5%                  4.03
TOTAL AED              87.58
Card                   87.58
Thank you!`;

describe("parseReceiptText", () => {
  it("extracts items, charges, totals and currency", () => {
    const raw = parseReceiptText(SAMPLE);
    expect(raw.currency).toBe("AED");
    expect(raw.items!.map((i) => i.name)).toEqual([
      "Garlic Naan",
      "Chicken Tikka Masala",
      "Mineral Water",
      "Mango Lassi",
    ]);
    expect(raw.items![0].quantity).toBe(2);
    expect(raw.subtotal).toBe(80.5);
    expect(raw.total).toBe(87.58);
    expect(raw.charges!.map((c) => c.type)).toEqual(["discount", "service", "tax"]);
  });

  it("normalises to minor units with sharedByAll table items", () => {
    const r = normalizeReceipt(parseReceiptText(SAMPLE));
    expect(r.currency).toBe("AED");
    expect(r.items[0].lineTotal).toBe(1200);
    expect(r.items[0].sharedByAll).toBe(true); // naan
    expect(r.items[2].sharedByAll).toBe(true); // water
    expect(r.items[1].sharedByAll).toBe(false);
    expect(r.charges[0].amount).toBe(-500);
    expect(r.total).toBe(8758);
  });

  it("handles 3-decimal currencies", () => {
    const r = normalizeReceipt({ items: [{ name: "Machboos", lineTotal: 2.75 }], currency: "KWD" });
    expect(r.items[0].lineTotal).toBe(2750);
  });
});

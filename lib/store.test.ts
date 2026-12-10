import { describe, expect, it } from "vitest";
import { computeSplit } from "./split";
import { allCharges, changeCurrency, emptyBill, removePerson, tipAmount, type Bill } from "./store";

const base = (): Bill => ({
  ...emptyBill("USD"),
  items: [
    { id: "a", name: "Curry", quantity: 1, unitPrice: 1250, lineTotal: 1250, sharedByAll: false },
    { id: "b", name: "Rice", quantity: 1, unitPrice: 333, lineTotal: 333, sharedByAll: true },
  ],
  charges: [{ id: "t", label: "VAT", amount: 79, type: "tax" }],
  receiptTotal: 1662,
  people: [
    { id: "x", name: "Ali" },
    { id: "y", name: "Sara" },
  ],
  assignments: { a: { everyone: false, shares: { x: 2, y: 1 } } },
});

describe("store helpers", () => {
  it("summary grand total equals receipt total + tip", () => {
    const b = { ...base(), tip: { mode: "percent" as const, value: 15 } };
    const tip = tipAmount(b);
    expect(tip).toBe(Math.round((1583 * 15) / 100));
    const r = computeSplit(b.items, b.people, b.assignments, allCharges(b));
    expect(r.unassigned).toEqual([]);
    expect(r.people.reduce((s, p) => s + p.total, 0)).toBe(b.receiptTotal! + tip);
  });

  it("changeCurrency keeps displayed values across digit changes", () => {
    const k = changeCurrency(base(), "KWD"); // 3 decimals
    expect(k.items[0].lineTotal).toBe(12500);
    expect(k.receiptTotal).toBe(16620);
    const j = changeCurrency(base(), "JPY"); // 0 decimals
    expect(j.items[0].lineTotal).toBe(13); // 12.50 -> 13 (rounded)
  });

  it("removePerson cleans up their shares", () => {
    const b = removePerson(base(), "x");
    expect(b.people.map((p) => p.id)).toEqual(["y"]);
    expect(b.assignments.a).toEqual({ everyone: false, shares: { y: 1 } });
  });
});

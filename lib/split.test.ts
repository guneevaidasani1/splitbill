import { describe, expect, it } from "vitest";
import {
  computeSplit,
  largestRemainder,
  splitIntoUnits,
  type Charge,
  type Item,
  type Person,
} from "./split";

const people: Person[] = [
  { id: "ali", name: "Ali" },
  { id: "sara", name: "Sara" },
  { id: "omar", name: "Omar" },
];

const item = (id: string, lineTotal: number, sharedByAll = false): Item => ({
  id,
  name: id,
  quantity: 1,
  unitPrice: lineTotal,
  lineTotal,
  sharedByAll,
});

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const byId = (r: ReturnType<typeof computeSplit>) =>
  Object.fromEntries(r.people.map((p) => [p.personId, p]));

describe("largestRemainder", () => {
  it("always sums to the amount", () => {
    for (const amt of [0, 1, 7, 100, 101, 999, 12345, -1, -101]) {
      for (const w of [[1], [1, 1], [1, 1, 1], [2, 1], [3, 5, 7], [1, 0, 1]]) {
        expect(sum(largestRemainder(amt, w))).toBe(amt);
      }
    }
  });

  it("gives zero to zero-weight people", () => {
    expect(largestRemainder(101, [1, 0, 1])[1]).toBe(0);
  });

  it("is deterministic and rotates leftover with offset", () => {
    expect(largestRemainder(100, [1, 1, 1], 0)).toEqual([34, 33, 33]);
    expect(largestRemainder(100, [1, 1, 1], 1)).toEqual([33, 34, 33]);
    expect(largestRemainder(100, [1, 1, 1], 2)).toEqual([33, 33, 34]);
  });
});

describe("computeSplit", () => {
  it("equal split among selected people", () => {
    const r = computeSplit(
      [item("pizza", 3000)],
      people,
      { pizza: { everyone: false, shares: { ali: 1, sara: 1 } } },
      [],
    );
    const p = byId(r);
    expect(p.ali.total).toBe(1500);
    expect(p.sara.total).toBe(1500);
    expect(p.omar.total).toBe(0);
    expect(p.omar.items).toHaveLength(0);
  });

  it("custom shares: Ali 2 portions, Sara 1 portion", () => {
    const r = computeSplit(
      [item("curry", 3000)],
      people,
      { curry: { everyone: false, shares: { ali: 2, sara: 1 } } },
      [],
    );
    const p = byId(r);
    expect(p.ali.total).toBe(2000);
    expect(p.sara.total).toBe(1000);
  });

  it("sharedByAll items default to Everyone", () => {
    const r = computeSplit([item("water", 900, true)], people, {}, []);
    expect(r.unassigned).toEqual([]);
    expect(r.people.map((p) => p.total)).toEqual([300, 300, 300]);
  });

  it("explicit Everyone assignment includes all people", () => {
    const r = computeSplit(
      [item("bread", 600)],
      people,
      { bread: { everyone: true } },
      [],
    );
    expect(r.people.map((p) => p.total)).toEqual([200, 200, 200]);
  });

  it("reports unassigned items", () => {
    const r = computeSplit(
      [item("a", 100), item("b", 200)],
      people,
      { a: { everyone: false, shares: { ali: 1 } }, b: { everyone: false, shares: {} } },
      [],
    );
    expect(r.unassigned).toEqual(["b"]);
  });

  it("charges are split equally among everyone", () => {
    const charges: Charge[] = [
      { id: "vat", label: "VAT", amount: 300, type: "tax" },
      { id: "svc", label: "Service", amount: 600, type: "service" },
    ];
    const r = computeSplit(
      [item("steak", 6000)],
      people,
      { steak: { everyone: false, shares: { ali: 1 } } },
      charges,
    );
    const p = byId(r);
    expect(p.ali.chargesTotal).toBe(300);
    expect(p.sara.chargesTotal).toBe(300);
    expect(p.omar.chargesTotal).toBe(300);
    expect(p.ali.total).toBe(6300);
    expect(p.sara.total).toBe(300);
  });

  it("applies a discount (negative charge)", () => {
    const r = computeSplit(
      [item("meal", 9000, true)],
      people,
      {},
      [{ id: "d", label: "10% off", amount: -900, type: "discount" }],
    );
    expect(r.people.map((p) => p.total)).toEqual([2700, 2700, 2700]);
    expect(r.total).toBe(8100);
  });

  it("odd-cent discount still sums exactly", () => {
    const r = computeSplit(
      [item("meal", 1000, true)],
      people,
      {},
      [{ id: "d", label: "Promo", amount: -101, type: "discount" }],
    );
    expect(sum(r.people.map((p) => p.chargesTotal))).toBe(-101);
    expect(sum(r.people.map((p) => p.total))).toBe(899);
  });

  it("rounds an odd number of cents without losing any", () => {
    const r = computeSplit([item("dessert", 1001, true)], people, {}, []);
    const totals = r.people.map((p) => p.total).sort();
    expect(totals).toEqual([333, 334, 334]);
    expect(sum(totals)).toBe(1001);
  });

  it("spreads leftover cents across people rather than one person", () => {
    // three items of 100 split 3 ways: each person should get one extra cent
    const r = computeSplit(
      [item("a", 100, true), item("b", 100, true), item("c", 100, true)],
      people,
      {},
      [],
    );
    expect(r.people.map((p) => p.total)).toEqual([100, 100, 100]);
  });

  it("per-person totals add up exactly to the bill total", () => {
    const items = [
      item("curry", 4733),
      item("naan", 1199, true),
      item("rice", 857, true),
      item("lassi", 1567),
      item("kebab", 3301),
    ];
    const charges: Charge[] = [
      { id: "vat", label: "VAT 5%", amount: 583, type: "tax" },
      { id: "svc", label: "Service 10%", amount: 1166, type: "service" },
      { id: "disc", label: "Discount", amount: -777, type: "discount" },
      { id: "tip", label: "Tip", amount: 1001, type: "tip" },
    ];
    const four = [...people, { id: "zed", name: "Zed" }];
    const r = computeSplit(
      items,
      four,
      {
        curry: { everyone: false, shares: { ali: 2, sara: 1, zed: 3 } },
        lassi: { everyone: false, shares: { omar: 1 } },
        kebab: { everyone: false, shares: { ali: 1, omar: 1, zed: 1 } },
      },
      charges,
    );
    const billTotal = sum(items.map((i) => i.lineTotal)) + sum(charges.map((c) => c.amount));
    expect(r.unassigned).toEqual([]);
    expect(r.total).toBe(billTotal);
    expect(sum(r.people.map((p) => p.total))).toBe(billTotal);
    for (const p of r.people) {
      expect(Number.isInteger(p.total)).toBe(true);
      expect(p.total).toBe(p.itemsTotal + p.chargesTotal);
    }
  });
});

describe("splitIntoUnits", () => {
  it("splits 3x Naan into 3 unit items that sum to the line total", () => {
    const naan: Item = { id: "n", name: "Naan", quantity: 3, unitPrice: 333, lineTotal: 1000, sharedByAll: false };
    const units = splitIntoUnits(naan, (i) => `n${i}`);
    expect(units).toHaveLength(3);
    expect(units.every((u) => u.quantity === 1 && u.name === "Naan")).toBe(true);
    expect(sum(units.map((u) => u.lineTotal))).toBe(1000);
  });
});

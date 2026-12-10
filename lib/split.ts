// Pure bill-splitting logic. All money is integer minor units (cents, fils…).
// No floats are ever used for money amounts.

export type ChargeType = "tax" | "service" | "fee" | "discount" | "tip";

export interface Item {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number; // minor units
  lineTotal: number; // minor units — the amount actually split
  sharedByAll: boolean;
}

export interface Charge {
  id: string;
  label: string;
  amount: number; // minor units; discounts are negative
  type: ChargeType;
}

export interface Person {
  id: string;
  name: string;
}

/**
 * How an item is shared.
 * - `everyone`: split equally among all people (resolved at calculation time,
 *   so people added later are included automatically).
 * - `shares`: personId -> number of portions. Equal split = 1 portion each.
 */
export type Assignment =
  | { everyone: true }
  | { everyone: false; shares: Record<string, number> };

export type Assignments = Record<string, Assignment | undefined>;

export interface LineShare {
  id: string;
  label: string;
  amount: number;
}

export interface PersonBreakdown {
  personId: string;
  name: string;
  items: LineShare[];
  charges: LineShare[];
  itemsTotal: number;
  chargesTotal: number;
  total: number;
}

export interface SplitResult {
  people: PersonBreakdown[];
  /** Items with no valid assignment (no one selected). */
  unassigned: string[];
  itemsTotal: number;
  chargesTotal: number;
  /** Sum of everything that was distributed (equals sum of person totals). */
  total: number;
}

/**
 * Split `amount` in proportion to integer `weights` using the largest-remainder
 * method. The result always sums exactly to `amount`.
 *
 * Leftover units go to the largest fractional remainders; ties are broken in
 * index order starting from `offset` (rotating the offset per line spreads
 * leftover cents fairly across people instead of always favouring person #1).
 */
export function largestRemainder(
  amount: number,
  weights: number[],
  offset = 0,
): number[] {
  if (!Number.isInteger(amount)) throw new Error("amount must be an integer");
  const n = weights.length;
  if (n === 0) return [];
  if (weights.some((w) => !Number.isInteger(w) || w < 0))
    throw new Error("weights must be non-negative integers");
  const totalW = weights.reduce((a, b) => a + b, 0);
  if (totalW === 0) throw new Error("weights must not all be zero");

  // Work on the absolute value so flooring behaves for negatives (discounts).
  const sign = amount < 0 ? -1 : 1;
  const abs = Math.abs(amount);

  const base = weights.map((w) => Math.floor((abs * w) / totalW));
  // Remainder numerators (exact integers, no float error): (abs*w) mod totalW
  const rem = weights.map((w) => (abs * w) % totalW);
  let leftover = abs - base.reduce((a, b) => a + b, 0);

  const start = ((offset % n) + n) % n;
  const order = weights
    .map((_, i) => i)
    .filter((i) => weights[i] > 0)
    .sort((a, b) => {
      if (rem[b] !== rem[a]) return rem[b] - rem[a];
      const ra = (a - start + n) % n;
      const rb = (b - start + n) % n;
      return ra - rb;
    });

  for (let k = 0; leftover > 0; k++, leftover--) {
    base[order[k % order.length]] += 1;
  }
  return base.map((v) => (v === 0 ? 0 : v * sign));
}

/** Resolve an item's assignment into per-person integer weights (or null). */
export function resolveWeights(
  item: Item,
  people: Person[],
  assignment: Assignment | undefined,
): number[] | null {
  const a: Assignment | undefined =
    assignment ?? (item.sharedByAll ? { everyone: true } : undefined);
  if (!a) return null;
  if (a.everyone) return people.length ? people.map(() => 1) : null;
  const weights = people.map((p) => {
    const s = a.shares[p.id] ?? 0;
    return s > 0 ? Math.floor(s) : 0;
  });
  return weights.some((w) => w > 0) ? weights : null;
}

/** Split a line of quantity N into N unit items whose totals sum exactly. */
export function splitIntoUnits(item: Item, newId: (i: number) => string): Item[] {
  const q = Math.max(1, Math.floor(item.quantity));
  if (q <= 1) return [item];
  const parts = largestRemainder(item.lineTotal, Array(q).fill(1));
  return parts.map((amt, i) => ({
    id: newId(i),
    name: item.name,
    quantity: 1,
    unitPrice: amt,
    lineTotal: amt,
    sharedByAll: item.sharedByAll,
  }));
}

/**
 * Main calculation: (items, people, assignments, charges) -> per-person breakdown.
 * Items are split by their assignment; every charge is split equally among
 * everyone. Per-person totals always sum exactly to items + charges
 * (provided every item is assigned).
 */
export function computeSplit(
  items: Item[],
  people: Person[],
  assignments: Assignments,
  charges: Charge[],
): SplitResult {
  const out: PersonBreakdown[] = people.map((p) => ({
    personId: p.id,
    name: p.name,
    items: [],
    charges: [],
    itemsTotal: 0,
    chargesTotal: 0,
    total: 0,
  }));
  const unassigned: string[] = [];
  let itemsTotal = 0;
  let chargesTotal = 0;
  let line = 0; // rotates tie-breaking so leftover cents are spread around

  for (const item of items) {
    const weights = resolveWeights(item, people, assignments[item.id]);
    if (!weights) {
      unassigned.push(item.id);
      continue;
    }
    itemsTotal += item.lineTotal;
    const parts = largestRemainder(item.lineTotal, weights, line++);
    parts.forEach((amt, i) => {
      if (weights[i] === 0) return;
      out[i].items.push({ id: item.id, label: item.name, amount: amt });
      out[i].itemsTotal += amt;
    });
  }

  if (people.length > 0) {
    const equal = people.map(() => 1);
    for (const c of charges) {
      if (c.amount === 0) continue;
      chargesTotal += c.amount;
      const parts = largestRemainder(c.amount, equal, line++);
      parts.forEach((amt, i) => {
        out[i].charges.push({ id: c.id, label: c.label, amount: amt });
        out[i].chargesTotal += amt;
      });
    }
  }

  for (const p of out) p.total = p.itemsTotal + p.chargesTotal;

  return {
    people: out,
    unassigned,
    itemsTotal,
    chargesTotal,
    total: itemsTotal + chargesTotal,
  };
}

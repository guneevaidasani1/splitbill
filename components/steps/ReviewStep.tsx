"use client";
import { formatMoney } from "@/lib/money";
import { newId } from "@/lib/receipt";
import { splitIntoUnits, type Item } from "@/lib/split";
import { chargesSum, itemsSum, type Bill } from "@/lib/store";
import { CurrencyPicker } from "../CurrencyPicker";
import { changeCurrency } from "@/lib/store";
import { Button, Card, MoneyInput } from "../ui";

type Update = (fn: (b: Bill) => Bill) => void;

export function ReviewStep({ bill, update }: { bill: Bill; update: Update }) {
  const cur = bill.currency;
  const fmt = (n: number) => formatMoney(n, cur);
  const parsed = itemsSum(bill) + chargesSum(bill);
  const mismatch = bill.receiptTotal !== null && bill.receiptTotal !== parsed;

  const setItem = (id: string, patch: Partial<Item>) =>
    update((b) => ({ ...b, items: b.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

  const splitUnits = (item: Item) =>
    update((b) => {
      const units = splitIntoUnits(item, () => newId());
      const idx = b.items.findIndex((i) => i.id === item.id);
      const items = [...b.items];
      items.splice(idx, 1, ...units);
      const assignments = { ...b.assignments };
      delete assignments[item.id];
      return { ...b, items, assignments };
    });

  return (
    <div className="flex flex-col gap-3 pb-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Review items</h2>
        <CurrencyPicker value={cur} onChange={(c) => update((b) => changeCurrency(b, c))} />
      </div>

      {bill.source === "tesseract" && (
        <p className="rounded-2xl bg-amber-950/60 p-3 text-sm text-amber-200">
          Read with the backup reader — please check names and prices carefully.
        </p>
      )}

      {bill.items.length === 0 && (
        <p className="py-6 text-center text-zinc-500">No items yet. Add what you ordered below.</p>
      )}

      {bill.items.map((item) => (
        <Card key={item.id} className="flex flex-col gap-2 !p-3">
          <div className="flex gap-2">
            <input
              aria-label="Item name"
              value={item.name}
              placeholder="Item name"
              onChange={(e) => setItem(item.id, { name: e.target.value })}
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-zinc-800 px-3 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              aria-label={`Delete ${item.name}`}
              onClick={() =>
                update((b) => ({ ...b, items: b.items.filter((i) => i.id !== item.id) }))
              }
              className="h-12 w-12 shrink-0 rounded-xl text-xl text-rose-400 active:bg-rose-950"
            >
              ✕
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-sm text-zinc-400">
              Qty
              <input
                inputMode="numeric"
                aria-label="Quantity"
                value={item.quantity}
                onChange={(e) => {
                  const q = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1));
                  setItem(item.id, { quantity: q, lineTotal: item.unitPrice * q });
                }}
                onFocus={(e) => e.target.select()}
                className="min-h-12 w-14 rounded-xl bg-zinc-800 text-center text-zinc-100 outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <MoneyInput
              ariaLabel="Line total"
              value={item.lineTotal}
              currency={cur}
              onChange={(v) => {
                const lt = Math.max(0, v ?? 0);
                setItem(item.id, { lineTotal: lt, unitPrice: Math.round(lt / item.quantity) });
              }}
              className="min-w-0 flex-1"
            />
          </div>
          {item.quantity > 1 && (
            <button
              onClick={() => splitUnits(item)}
              className="min-h-10 self-start rounded-xl px-2 text-sm font-medium text-emerald-400 active:bg-zinc-800"
            >
              Split into {item.quantity} separate {item.name || "items"}
            </button>
          )}
        </Card>
      ))}

      <Button
        variant="soft"
        onClick={() =>
          update((b) => ({
            ...b,
            items: [...b.items, { id: newId(), name: "", quantity: 1, unitPrice: 0, lineTotal: 0, sharedByAll: false }],
          }))
        }
      >
        + Add item
      </Button>

      <Card className="mt-2 flex flex-col gap-2">
        <Row label="Items" value={fmt(itemsSum(bill))} />
        {bill.charges.length > 0 && <Row label="Tax, service & discounts" value={fmt(chargesSum(bill))} />}
        <Row label="Parsed total" value={fmt(parsed)} bold />
        <div className="flex items-center justify-between gap-3">
          <span className="text-zinc-400">Receipt total</span>
          <MoneyInput
            ariaLabel="Receipt total"
            value={bill.receiptTotal}
            currency={cur}
            placeholder="optional"
            onChange={(v) => update((b) => ({ ...b, receiptTotal: v }))}
            className="w-36"
          />
        </div>
        {mismatch && (
          <p className="rounded-2xl bg-rose-950/70 p-3 text-sm text-rose-200">
            ⚠️ Totals don&apos;t match — off by {fmt(Math.abs(parsed - bill.receiptTotal!))}.
            Check the items above (and charges on the Extras step).
          </p>
        )}
        {bill.receiptTotal !== null && !mismatch && (
          <p className="text-sm text-emerald-400">✓ Matches the receipt</p>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-bold" : "text-zinc-400"}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

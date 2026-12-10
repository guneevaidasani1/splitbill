"use client";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, ListPlus, Plus, Scissors, TriangleAlert, X } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney } from "@/lib/money";
import { newId } from "@/lib/receipt";
import { splitIntoUnits, type Item } from "@/lib/split";
import { chargesSum, itemsSum, type Bill } from "@/lib/store";
import { CurrencyPicker } from "../CurrencyPicker";
import { changeCurrency } from "@/lib/store";
import { Button, Card, EmptyState, IconButton, Money, MoneyInput, StepHeading } from "../ui";

type Update = (fn: (b: Bill) => Bill) => void;

/** Looks like plain text until hovered or focused: inline editing. */
const inline =
  "min-h-11 rounded-btn bg-transparent px-2.5 text-fg outline-none transition-colors placeholder:text-subtle hover:bg-raised focus:bg-raised focus:ring-2 focus:ring-accent focus-visible:outline-none";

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
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Review items"
        subtitle="Tap any name or price to fix it."
        action={<CurrencyPicker value={cur} onChange={(c) => update((b) => changeCurrency(b, c))} />}
      />

      {bill.source === "tesseract" && (
        <div className="flex items-start gap-3 rounded-card bg-warn-soft p-4 text-sm text-warn-text">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>Read with the backup reader — please check names and prices carefully.</p>
        </div>
      )}

      {bill.items.length === 0 ? (
        <EmptyState icon={ListPlus} title="No items yet" line="Add what you ordered below." />
      ) : (
        <Card className="!p-2 sm:!p-3">
          <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_2.75rem] gap-2 px-2.5 pt-1 pb-2 text-xs font-semibold tracking-wide text-subtle uppercase sm:grid">
            <span>Item</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Price</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>
              {bill.items.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1 py-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_8.5rem_2.75rem] sm:gap-x-2">
                    <input
                      aria-label="Item name"
                      value={item.name}
                      placeholder="Item name"
                      onChange={(e) => setItem(item.id, { name: e.target.value })}
                      className={`${inline} min-w-0 font-medium`}
                    />
                    <IconButton
                      icon={X}
                      tone="danger"
                      label={`Delete ${item.name || "item"}`}
                      onClick={() => update((b) => ({ ...b, items: b.items.filter((i) => i.id !== item.id) }))}
                      className="sm:order-last"
                    />
                    <div className="col-span-2 flex items-center gap-2 sm:contents">
                      <label className="flex items-center gap-1 text-sm text-subtle sm:justify-center">
                        <span className="sm:sr-only">Qty</span>
                        <input
                          inputMode="numeric"
                          aria-label="Quantity"
                          value={item.quantity}
                          onChange={(e) => {
                            const q = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1));
                            setItem(item.id, { quantity: q, lineTotal: item.unitPrice * q });
                          }}
                          onFocus={(e) => e.target.select()}
                          className={`${inline.replace("bg-transparent ", "")} w-14 bg-raised text-center sm:bg-transparent`}
                        />
                      </label>
                      {item.quantity > 1 ? (
                        <button
                          onClick={() => splitUnits(item)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-btn px-2 text-xs font-semibold text-accent-text hover:bg-accent-soft sm:hidden"
                        >
                          <Scissors className="h-3.5 w-3.5" aria-hidden />
                          Split into {item.quantity}
                        </button>
                      ) : (
                        <span className="sm:hidden" />
                      )}
                      <MoneyInput
                        ariaLabel="Line total"
                        value={item.lineTotal}
                        currency={cur}
                        onChange={(v) => {
                          const lt = Math.max(0, v ?? 0);
                          setItem(item.id, { lineTotal: lt, unitPrice: Math.round(lt / item.quantity) });
                        }}
                        className="ml-auto w-32 font-semibold sm:ml-0 sm:w-full sm:bg-transparent"
                      />
                    </div>
                  </div>
                  {item.quantity > 1 && (
                    <button
                      onClick={() => splitUnits(item)}
                      className="mb-2 ml-1 hidden min-h-9 items-center gap-1.5 rounded-btn px-2 text-sm font-medium text-accent-text hover:bg-accent-soft sm:inline-flex"
                    >
                      <Scissors className="h-3.5 w-3.5" aria-hidden />
                      Split into {item.quantity} separate {item.name || "items"}
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </Card>
      )}

      <Button
        variant="secondary"
        className="self-start"
        onClick={() =>
          update((b) => ({
            ...b,
            items: [...b.items, { id: newId(), name: "", quantity: 1, unitPrice: 0, lineTotal: 0, sharedByAll: false }],
          }))
        }
      >
        <Plus className="h-4 w-4" aria-hidden />
        Add item
      </Button>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold">Totals check</h3>
          {bill.receiptTotal === null ? (
            <span className="rounded-full bg-raised px-3 py-1 text-xs font-semibold text-muted">Enter receipt total to check</span>
          ) : mismatch ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-sm font-semibold text-warn-text">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              <span>
                Off by <span className="tnum">{fmt(Math.abs(parsed - bill.receiptTotal!))}</span>
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-text">
              <CircleCheck className="h-4 w-4" aria-hidden />
              Matches receipt
            </span>
          )}
        </div>
        <Row label="Items" value={<Money value={itemsSum(bill)} currency={cur} />} />
        {bill.charges.length > 0 && <Row label="Tax, service & discounts" value={<Money value={chargesSum(bill)} currency={cur} />} />}
        <Row label="Parsed total" value={<Money value={parsed} currency={cur} />} bold />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-muted">Receipt total</span>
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
          <p className="text-sm text-muted">Check the items above (and charges on the Extras step).</p>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: ReactNode; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold" : "text-muted"}`}>
      <span>{label}</span>
      {value}
    </div>
  );
}

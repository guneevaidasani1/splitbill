"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Receipt, Users } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { computeSplit } from "@/lib/split";
import { allCharges, effectiveAssignment, type Bill } from "@/lib/store";
import { Avatar, EmptyState, Money, personColor } from "./ui";

let zig = "M0 0H120";
for (let x = 120; x > 0; x -= 6) zig += `L${x - 3} 4L${x - 6} 0`;
const ZIGZAG = zig + "Z";

/** Read-only live receipt shown beside the steps on wide screens. */
export function BillPreview({ bill }: { bill: Bill }) {
  const cur = bill.currency;
  const r = computeSplit(bill.items, bill.people, bill.assignments, allCharges(bill));
  const charges = allCharges(bill);
  const unassignedTotal = bill.items
    .filter((i) => r.unassigned.includes(i.id))
    .reduce((s, i) => s + i.lineTotal, 0);
  const grand = bill.items.reduce((s, i) => s + i.lineTotal, 0) + charges.reduce((s, c) => s + c.amount, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="relative rounded-t-card bg-card px-5 pt-5 pb-6 shadow-[0_24px_60px_-30px_rgb(0_0_0/0.5)]">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold">
            <Receipt className="h-4 w-4 text-accent-text" aria-hidden />
            Bill preview
          </h3>
          <span className="text-xs font-medium text-subtle">
            {bill.items.length} item{bill.items.length === 1 ? "" : "s"} · {cur}
          </span>
        </div>

        {bill.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Receipt} title="No items yet" line="Scan or add items and they'll show up here." />
          </div>
        ) : (
          <>
            <ul className="mt-4 flex max-h-[40vh] flex-col gap-2.5 overflow-y-auto pr-1 text-sm">
              {bill.items.map((item) => {
                const a = effectiveAssignment(bill, item);
                const ids = a?.everyone ? [] : Object.keys(a?.shares ?? {});
                const unassigned = r.unassigned.includes(item.id);
                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        {item.quantity > 1 && <span className="tnum text-subtle">{item.quantity}× </span>}
                        {item.name || "Item"}
                      </span>
                    </span>
                    {bill.people.length > 0 && (
                      <span className="flex shrink-0 items-center">
                        {a?.everyone ? (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">All</span>
                        ) : unassigned ? (
                          <span className="h-2 w-2 rounded-full bg-amber-400" title="Unassigned" />
                        ) : (
                          <span className="flex -space-x-1">
                            {ids.slice(0, 4).map((pid) => {
                              const p = bill.people.find((x) => x.id === pid);
                              return p ? (
                                <span key={pid} className="flex rounded-full ring-2 ring-card">
                                  <Avatar name={p.name} color={personColor(bill.people, pid)} size="sm" />
                                </span>
                              ) : null;
                            })}
                          </span>
                        )}
                      </span>
                    )}
                    <span className="tnum w-24 shrink-0 text-right text-muted">{formatMoney(item.lineTotal, cur)}</span>
                  </li>
                );
              })}
            </ul>

            {charges.length > 0 && (
              <ul className="mt-3 flex flex-col gap-1.5 border-t border-dashed border-line pt-3 text-sm text-muted">
                {charges.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="truncate">{c.label}</span>
                    <span className="tnum">{formatMoney(c.amount, cur)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-line pt-3">
              <span className="font-semibold">Total</span>
              <Money value={grand} currency={cur} className="font-display text-xl font-bold" />
            </div>
          </>
        )}
        {/* torn receipt edge */}
        <svg className="absolute inset-x-0 -bottom-2 h-2 w-full text-card" preserveAspectRatio="none" viewBox="0 0 120 4" aria-hidden>
          <path d={ZIGZAG} fill="currentColor" />
        </svg>
      </div>

      <div className="rounded-card border border-line bg-card p-5">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <Users className="h-4 w-4 text-accent-text" aria-hidden />
          People
        </h3>
        {bill.people.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Add people to see running totals.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {r.people.map((p) => {
                const c = personColor(bill.people, p.personId);
                const pct = grand > 0 ? Math.min(100, (p.total / grand) * 100) : 0;
                return (
                  <motion.li
                    key={p.personId}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col gap-1.5"
                  >
                    <div className="flex items-center gap-2.5 text-sm">
                      <Avatar name={p.name} color={c} size="sm" />
                      <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                      <Money value={p.total} currency={cur} className="font-semibold" />
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: c.hex }}
                        initial={false}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
                      />
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
            {unassignedTotal > 0 && (
              <li className="flex items-center justify-between rounded-btn bg-warn-soft px-3 py-2 text-sm text-warn-text">
                <span>Unassigned</span>
                <span className="tnum font-semibold">{formatMoney(unassignedTotal, cur)}</span>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

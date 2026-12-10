"use client";
import { HandCoins, Plus, ReceiptText, X } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { newId } from "@/lib/receipt";
import type { Charge, ChargeType } from "@/lib/split";
import { chargesSum, itemsSum, tipAmount, type Bill } from "@/lib/store";
import { Button, Card, EmptyState, IconButton, Money, MoneyInput, StepHeading, fieldClass } from "../ui";

type Update = (fn: (b: Bill) => Bill) => void;
const TYPES: ChargeType[] = ["tax", "service", "fee", "discount"];
const TYPE_LABEL: Record<string, string> = { tax: "Tax", service: "Service", fee: "Fee", discount: "Discount" };

export function ExtrasStep({ bill, update }: { bill: Bill; update: Update }) {
  const cur = bill.currency;
  const fmt = (n: number) => formatMoney(n, cur);

  const setCharge = (id: string, patch: Partial<Charge>) =>
    update((b) => ({ ...b, charges: b.charges.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));

  const tip = tipAmount(bill);
  const total = itemsSum(bill) + chargesSum(bill) + tip;
  const n = Math.max(1, bill.people.length);

  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Tax, service & tip" subtitle={`Split equally between all ${bill.people.length} people.`} />

      {bill.charges.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No charges on this receipt" line="Add tax, service or a discount if it's missing." />
      ) : (
        <Card className="!p-2 sm:!p-3">
          <ul className="divide-y divide-line">
            {bill.charges.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex min-w-0 flex-1 gap-2 sm:contents">
                  <input
                    aria-label="Charge name"
                    value={c.label}
                    onChange={(e) => setCharge(c.id, { label: e.target.value })}
                    className={`${fieldClass} min-w-0 flex-1 font-medium`}
                  />
                  <IconButton
                    icon={X}
                    tone="danger"
                    label={`Delete ${c.label}`}
                    onClick={() => update((b) => ({ ...b, charges: b.charges.filter((x) => x.id !== c.id) }))}
                    className="sm:order-2"
                  />
                </div>
                <div className="flex gap-2 sm:contents">
                  <select
                    aria-label="Charge type"
                    value={c.type}
                    onChange={(e) => {
                      const type = e.target.value as ChargeType;
                      const abs = Math.abs(c.amount);
                      setCharge(c.id, { type, amount: type === "discount" ? -abs : abs });
                    }}
                    className={fieldClass}
                  >
                    {TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </option>
                    ))}
                  </select>
                  <div className="flex min-w-0 flex-1 flex-col items-end gap-0.5 sm:order-1 sm:w-36 sm:flex-none">
                    <MoneyInput
                      ariaLabel="Charge amount"
                      value={Math.abs(c.amount)}
                      currency={cur}
                      onChange={(v) => {
                        const abs = Math.abs(v ?? 0);
                        setCharge(c.id, { amount: c.type === "discount" ? -abs : abs });
                      }}
                      className="w-full font-semibold"
                    />
                  </div>
                </div>
                {c.amount !== 0 && (
                  <p className="tnum text-right text-xs text-subtle sm:order-3 sm:basis-full">
                    {c.type === "discount" ? "−" : ""}≈ {fmt(Math.round(Math.abs(c.amount) / n))} each
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Button
        variant="secondary"
        className="self-start"
        onClick={() =>
          update((b) => ({ ...b, charges: [...b.charges, { id: newId(), label: "Charge", amount: 0, type: "fee" }] }))
        }
      >
        <Plus className="h-4 w-4" aria-hidden />
        Add charge or discount
      </Button>

      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold">
            <HandCoins className="h-4 w-4 text-accent-text" aria-hidden />
            Tip <span className="font-sans text-sm font-normal text-subtle">(optional)</span>
          </h3>
          <div className="flex rounded-btn bg-raised p-1 text-sm" role="group" aria-label="Tip mode">
            {(["percent", "fixed"] as const).map((m) => (
              <button
                key={m}
                aria-pressed={bill.tip.mode === m}
                onClick={() => update((b) => ({ ...b, tip: { mode: m, value: 0 } }))}
                className={`min-h-9 rounded-[9px] px-3 transition-colors ${
                  bill.tip.mode === m ? "bg-accent-soft font-semibold text-accent-text ring-1 ring-accent/40" : "text-muted hover:text-fg"
                }`}
              >
                {m === "percent" ? "%" : "Amount"}
              </button>
            ))}
          </div>
        </div>
        {bill.tip.mode === "percent" ? (
          <div className="grid grid-cols-5 gap-2">
            {[0, 5, 10, 15, 20].map((p) => (
              <button
                key={p}
                aria-pressed={bill.tip.value === p}
                onClick={() => update((b) => ({ ...b, tip: { mode: "percent", value: p } }))}
                className={`tnum min-h-12 rounded-btn font-semibold transition-colors ${
                  bill.tip.value === p ? "bg-accent text-accent-fg" : "bg-raised hover:bg-raised-hover"
                }`}
              >
                {p === 0 ? "None" : `${p}%`}
              </button>
            ))}
          </div>
        ) : (
          <MoneyInput
            ariaLabel="Tip amount"
            value={bill.tip.value || null}
            currency={cur}
            onChange={(v) => update((b) => ({ ...b, tip: { mode: "fixed", value: Math.max(0, v ?? 0) } }))}
          />
        )}
        {tip > 0 && (
          <p className="text-sm text-muted">
            Tip <span className="tnum">{fmt(tip)}</span>
            {bill.tip.mode === "percent" && ` (${bill.tip.value}% of items)`}
          </p>
        )}
      </Card>

      <div className="flex items-baseline justify-between rounded-card bg-accent-soft px-5 py-4">
        <span className="font-semibold">Total</span>
        <Money value={total} currency={cur} className="font-display text-2xl font-bold" />
      </div>
    </div>
  );
}

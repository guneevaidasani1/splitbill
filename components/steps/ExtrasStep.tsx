"use client";
import { formatMoney } from "@/lib/money";
import { newId } from "@/lib/receipt";
import type { Charge, ChargeType } from "@/lib/split";
import { chargesSum, itemsSum, tipAmount, type Bill } from "@/lib/store";
import { Button, Card, MoneyInput } from "../ui";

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
    <div className="flex flex-col gap-3 pb-4">
      <div>
        <h2 className="text-2xl font-bold">Tax, service & tip</h2>
        <p className="text-zinc-400">Split equally between all {bill.people.length} people.</p>
      </div>

      {bill.charges.length === 0 && <p className="text-zinc-500">No charges on this receipt.</p>}

      {bill.charges.map((c) => (
        <Card key={c.id} className="flex flex-col gap-2 !p-3">
          <div className="flex gap-2">
            <input
              aria-label="Charge name"
              value={c.label}
              onChange={(e) => setCharge(c.id, { label: e.target.value })}
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-zinc-800 px-3 outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              aria-label={`Delete ${c.label}`}
              onClick={() => update((b) => ({ ...b, charges: b.charges.filter((x) => x.id !== c.id) }))}
              className="h-12 w-12 shrink-0 rounded-xl text-xl text-rose-400 active:bg-rose-950"
            >
              ✕
            </button>
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Charge type"
              value={c.type}
              onChange={(e) => {
                const type = e.target.value as ChargeType;
                const abs = Math.abs(c.amount);
                setCharge(c.id, { type, amount: type === "discount" ? -abs : abs });
              }}
              className="min-h-12 rounded-xl bg-zinc-800 px-3 outline-none"
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <MoneyInput
              ariaLabel="Charge amount"
              value={Math.abs(c.amount)}
              currency={cur}
              onChange={(v) => {
                const abs = Math.abs(v ?? 0);
                setCharge(c.id, { amount: c.type === "discount" ? -abs : abs });
              }}
              className="min-w-0 flex-1"
            />
          </div>
          {c.amount !== 0 && (
            <p className="text-right text-xs text-zinc-500">
              {c.type === "discount" ? "−" : ""}≈ {fmt(Math.round(Math.abs(c.amount) / n))} each
            </p>
          )}
        </Card>
      ))}

      <Button
        variant="soft"
        onClick={() =>
          update((b) => ({ ...b, charges: [...b.charges, { id: newId(), label: "Charge", amount: 0, type: "fee" }] }))
        }
      >
        + Add charge or discount
      </Button>

      <Card className="mt-2 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-semibold">Tip (optional)</span>
          <div className="flex rounded-xl bg-zinc-800 p-1 text-sm">
            {(["percent", "fixed"] as const).map((m) => (
              <button
                key={m}
                onClick={() => update((b) => ({ ...b, tip: { mode: m, value: 0 } }))}
                className={`min-h-9 rounded-lg px-3 ${bill.tip.mode === m ? "bg-zinc-600 font-semibold" : "text-zinc-400"}`}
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
                onClick={() => update((b) => ({ ...b, tip: { mode: "percent", value: p } }))}
                className={`min-h-12 rounded-xl font-semibold ${
                  bill.tip.value === p ? "bg-emerald-500 text-zinc-950" : "bg-zinc-800"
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
          <p className="text-sm text-zinc-400">
            Tip {fmt(tip)}
            {bill.tip.mode === "percent" && ` (${bill.tip.value}% of items)`}
          </p>
        )}
      </Card>

      <div className="flex justify-between px-1 text-lg font-bold">
        <span>Total</span>
        <span className="tabular-nums">{fmt(total)}</span>
      </div>
    </div>
  );
}

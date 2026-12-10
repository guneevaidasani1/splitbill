"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { computeSplit, type SplitResult } from "@/lib/split";
import { allCharges, tipAmount, type Bill } from "@/lib/store";
import { Avatar, Button, Card, personColor } from "../ui";

export function buildShareText(bill: Bill, r: SplitResult): string {
  const f = (n: number) => formatMoney(n, bill.currency);
  const lines = [`🧾 SplitBill — total ${f(r.total)}`, ""];
  for (const p of r.people) {
    lines.push(`*${p.name}: ${f(p.total)}*`);
    for (const i of p.items) lines.push(`  • ${i.label || "Item"} ${f(i.amount)}`);
    if (p.chargesTotal !== 0) lines.push(`  • Tax/service/tip ${f(p.chargesTotal)}`);
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function SummaryStep({ bill, onReset }: { bill: Bill; onReset: () => void }) {
  const [copied, setCopied] = useState(false);
  const r = computeSplit(bill.items, bill.people, bill.assignments, allCharges(bill));
  const f = (n: number) => formatMoney(n, bill.currency);
  const tip = tipAmount(bill);
  const expected = bill.receiptTotal === null ? null : bill.receiptTotal + tip;
  const sumOfPeople = r.people.reduce((s, p) => s + p.total, 0);

  async function share() {
    const text = buildShareText(bill, r);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-3 pb-4">
      <h2 className="text-2xl font-bold">Who owes what</h2>

      {r.people.map((p) => (
        <Card key={p.personId} className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-3">
              <Avatar name={p.name} color={personColor(bill.people, p.personId)} />
              <span className="text-lg font-semibold">{p.name}</span>
            </span>
            <span className="text-2xl font-extrabold tabular-nums">{f(p.total)}</span>
          </div>
          <div className="flex flex-col gap-1 text-sm text-zinc-400">
            {p.items.map((i) => (
              <div key={i.id} className="flex justify-between gap-2">
                <span className="truncate">{i.label || "Item"}</span>
                <span className="tabular-nums">{f(i.amount)}</span>
              </div>
            ))}
            {p.charges.map((c) => (
              <div key={c.id} className="flex justify-between gap-2 text-zinc-500">
                <span className="truncate">{c.label} (shared)</span>
                <span className="tabular-nums">{f(c.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      ))}

      <Card className="flex flex-col gap-1">
        <div className="flex justify-between text-lg font-bold">
          <span>Grand total</span>
          <span className="tabular-nums">{f(sumOfPeople)}</span>
        </div>
        {expected !== null && (
          <p className={`text-sm ${expected === sumOfPeople ? "text-emerald-400" : "text-rose-300"}`}>
            {expected === sumOfPeople
              ? `✓ Matches receipt total${tip ? ` + ${f(tip)} tip` : ""}`
              : `⚠️ Receipt says ${f(bill.receiptTotal!)}${tip ? ` + ${f(tip)} tip` : ""} — go back to Review to fix`}
          </p>
        )}
      </Card>

      <Button className="min-h-14 text-lg" onClick={share}>
        {copied ? "Copied ✓" : "Copy / Share"}
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          if (confirm("Start over? This clears the current bill.")) onReset();
        }}
      >
        Start over
      </Button>
    </div>
  );
}

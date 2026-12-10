"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, ChevronDown, CircleCheck, MessageCircle, RotateCcw, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { computeSplit, type SplitResult } from "@/lib/split";
import { allCharges, tipAmount, type Bill } from "@/lib/store";
import { Avatar, Button, Card, Money, StepHeading, personColor } from "../ui";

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

export function SummaryStep({ bill, onReset, onBack }: { bill: Bill; onReset: () => void; onBack: () => void }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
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
    <div className="flex flex-1 flex-col gap-4">
      <StepHeading title="Who owes what" subtitle="Tap a name to see the breakdown." />

      <ul className="flex flex-col gap-3">
        {r.people.map((p, idx) => {
          const c = personColor(bill.people, p.personId);
          const isOpen = !!open[p.personId];
          const panelId = `breakdown-${p.personId}`;
          return (
            <motion.li
              key={p.personId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.25 }}
              className={`overflow-hidden rounded-card ring-1 ring-line ${c.soft}`}
            >
              <button
                onClick={() => setOpen((o) => ({ ...o, [p.personId]: !isOpen }))}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Avatar name={p.name} color={c} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-lg font-semibold">{p.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {p.items.length} item{p.items.length === 1 ? "" : "s"}
                    {p.chargesTotal !== 0 && <span className="hidden sm:inline"> + extras</span>}
                  </span>
                </span>
                <Money value={p.total} currency={bill.currency} className="shrink-0 font-display text-2xl leading-none font-bold sm:text-[28px]" />
                <ChevronDown className={`h-5 w-5 shrink-0 text-subtle transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="mx-4 mb-4 flex flex-col gap-1.5 border-t border-line pt-3 text-sm">
                      {p.items.map((i) => (
                        <div key={i.id} className="flex justify-between gap-2">
                          <span className="truncate">{i.label || "Item"}</span>
                          <span className="tnum text-muted">{f(i.amount)}</span>
                        </div>
                      ))}
                      {p.charges.map((c) => (
                        <div key={c.id} className="flex justify-between gap-2 text-muted">
                          <span className="truncate">{c.label} (shared)</span>
                          <span className="tnum">{f(c.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>

      <Card className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Grand total</span>
          <Money value={sumOfPeople} currency={bill.currency} className="font-display text-2xl font-bold" />
        </div>
        {expected !== null &&
          (expected === sumOfPeople ? (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-text">
              <CircleCheck className="h-4 w-4" aria-hidden />
              Matches receipt total{tip ? ` + ${f(tip)} tip` : ""}
            </span>
          ) : (
            <p className="flex items-start gap-2 rounded-btn bg-warn-soft p-3 text-sm text-warn-text">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Receipt says <span className="tnum">{f(bill.receiptTotal!)}</span>
                {tip ? ` + ${f(tip)} tip` : ""} — go back to Review to fix
              </span>
            </p>
          ))}
      </Card>

      <Button
        variant="danger"
        className="self-center"
        onClick={() => {
          if (confirm("Start over? This clears the current bill.")) onReset();
        }}
      >
        <RotateCcw className="h-4 w-4" aria-hidden />
        Start over
      </Button>

      <div className="sticky bottom-0 -mx-5 mt-auto flex gap-2 border-t border-line bg-surface/90 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-md lg:mx-0 lg:px-0 lg:pb-5">
        <Button variant="secondary" className="px-4 sm:px-5" onClick={onBack} aria-label="Back to extras">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Back</span>
        </Button>
        <Button size="lg" className="flex-1" onClick={share}>
          {copied ? (
            <>
              <Check className="h-5 w-5" aria-hidden />
              Copied — paste it in WhatsApp
            </>
          ) : (
            <>
              <MessageCircle className="h-5 w-5" aria-hidden />
              Share on WhatsApp
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useRef } from "react";
import { computeSplit } from "@/lib/split";
import { emptyBill, STEPS, useBill } from "@/lib/store";
import { AssignStep } from "./steps/AssignStep";
import { ExtrasStep } from "./steps/ExtrasStep";
import { PeopleStep } from "./steps/PeopleStep";
import { ReviewStep } from "./steps/ReviewStep";
import { ScanStep } from "./steps/ScanStep";
import { SummaryStep } from "./steps/SummaryStep";
import { Button } from "./ui";

export default function SplitBillApp() {
  const { bill, update, hydrated } = useBill();
  const topRef = useRef<HTMLDivElement>(null);
  const step = bill.step;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  if (!hydrated) {
    return <div className="min-h-dvh bg-zinc-950" />;
  }

  const unassigned =
    step === 3 ? computeSplit(bill.items, bill.people, bill.assignments, []).unassigned.length : 0;

  const gate: { ok: boolean; note?: string } = (() => {
    switch (step) {
      case 0:
        return { ok: bill.items.length > 0 };
      case 1:
        return {
          ok: bill.items.length > 0,
          note: bill.items.length === 0 ? "Add at least one item" : undefined,
        };
      case 2:
        return {
          ok: bill.people.length >= 2,
          note: bill.people.length < 2 ? `Add ${2 - bill.people.length} more ${bill.people.length === 1 ? "person" : "people"}` : undefined,
        };
      case 3:
        return {
          ok: unassigned === 0,
          note: unassigned > 0 ? `${unassigned} item${unassigned === 1 ? "" : "s"} unassigned` : "All items assigned ✓",
        };
      default:
        return { ok: true };
    }
  })();

  const go = (s: number) => update((b) => ({ ...b, step: Math.max(0, Math.min(STEPS.length - 1, s)) }));

  return (
    <div ref={topRef} className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4">
      <header className="sticky top-0 z-10 -mx-4 bg-zinc-950/95 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 backdrop-blur">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-zinc-500">
          <span className="font-bold text-emerald-400">SplitBill</span>
          <span>
            {step + 1}/{STEPS.length} · {STEPS[step]}
          </span>
        </div>
        <div className="flex gap-1" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
          {STEPS.map((s, i) => (
            <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-emerald-500" : "bg-zinc-800"}`} />
          ))}
        </div>
      </header>

      <main className="flex flex-1 flex-col pt-2">
        {step === 0 && <ScanStep bill={bill} update={update} />}
        {step === 1 && <ReviewStep bill={bill} update={update} />}
        {step === 2 && <PeopleStep bill={bill} update={update} />}
        {step === 3 && <AssignStep bill={bill} update={update} />}
        {step === 4 && <ExtrasStep bill={bill} update={update} />}
        {step === 5 && <SummaryStep bill={bill} onReset={() => update(() => emptyBill(bill.currency))} />}
      </main>

      {step > 0 && step < STEPS.length - 1 && (
        <footer className="sticky bottom-0 -mx-4 border-t border-zinc-900 bg-zinc-950/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur">
          {gate.note && (
            <p className={`mb-2 text-center text-sm font-medium ${gate.ok ? "text-emerald-400" : "text-amber-400"}`}>
              {gate.note}
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="soft" className="w-28" onClick={() => go(step - 1)}>
              ← Back
            </Button>
            <Button className="flex-1" disabled={!gate.ok} onClick={() => go(step + 1)}>
              {step === STEPS.length - 2 ? "See split →" : "Next →"}
            </Button>
          </div>
        </footer>
      )}
      {step === STEPS.length - 1 && (
        <footer className="pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <Button variant="ghost" className="w-full" onClick={() => go(step - 1)}>
            ← Back to extras
          </Button>
        </footer>
      )}
      {step === 0 && bill.items.length > 0 && (
        <footer className="pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <Button variant="ghost" className="w-full" onClick={() => go(1)}>
            Continue current bill →
          </Button>
        </footer>
      )}
    </div>
  );
}

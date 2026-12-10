"use client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck } from "lucide-react";
import { useEffect } from "react";
import { computeSplit } from "@/lib/split";
import { emptyBill, STEPS, useBill } from "@/lib/store";
import { BillPreview } from "./BillPreview";
import { AssignStep } from "./steps/AssignStep";
import { ExtrasStep } from "./steps/ExtrasStep";
import { PeopleStep } from "./steps/PeopleStep";
import { ReviewStep } from "./steps/ReviewStep";
import { ScanStep } from "./steps/ScanStep";
import { SummaryStep } from "./steps/SummaryStep";
import { Button, Logo, ThemeToggle } from "./ui";

export default function SplitBillApp() {
  const { bill, update, hydrated } = useBill();
  const step = bill.step;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  if (!hydrated) {
    return <div className="min-h-dvh bg-surface" />;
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
          note: unassigned > 0 ? `${unassigned} unassigned` : "All assigned",
        };
      default:
        return { ok: true };
    }
  })();

  const go = (s: number) => update((b) => ({ ...b, step: Math.max(0, Math.min(STEPS.length - 1, s)) }));

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <div className="mx-auto w-full max-w-[1100px] px-5 pt-3 pb-4 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <Logo />
              <div className="flex items-center gap-2">
                <p className="text-sm">
                  <span className="font-semibold">{STEPS[step]}</span>
                  <span className="tnum ml-2 text-subtle">
                    {step + 1}/{STEPS.length}
                  </span>
                </p>
                <ThemeToggle />
              </div>
            </div>
            <div
              className="mt-3 flex gap-1.5"
              role="progressbar"
              aria-label="Progress"
              aria-valuenow={step + 1}
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
            >
              {STEPS.map((s, i) => (
                <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                  <motion.div
                    className={`h-full rounded-full bg-accent ${i === step ? "motion-safe:animate-step-pulse" : ""}`}
                    initial={false}
                    animate={{ width: i <= step ? "100%" : "0%" }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                  />
                </div>
              ))}
            </div>
          </div>
        </header>

        <div className="mx-auto grid w-full max-w-[1100px] flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 lg:px-8">
          <div className="flex min-w-0 flex-col">
            <main className="flex flex-1 flex-col px-5 pt-6 lg:px-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="flex flex-1 flex-col"
                >
                  {step === 0 && <ScanStep bill={bill} update={update} onContinue={() => go(1)} />}
                  {step === 1 && <ReviewStep bill={bill} update={update} />}
                  {step === 2 && <PeopleStep bill={bill} update={update} />}
                  {step === 3 && <AssignStep bill={bill} update={update} />}
                  {step === 4 && <ExtrasStep bill={bill} update={update} />}
                  {step === 5 && (
                    <SummaryStep
                      bill={bill}
                      onReset={() => update(() => emptyBill(bill.currency))}
                      onBack={() => go(step - 1)}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>

            {step > 0 && step < STEPS.length - 1 && (
              <footer className="sticky bottom-0 z-20 mt-6 border-t border-line bg-surface/90 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-md lg:px-0 lg:pb-5">
                <div className="flex items-center gap-2">
                  <Button variant="secondary" className="px-4 sm:px-5" onClick={() => go(step - 1)} aria-label="Back">
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">Back</span>
                  </Button>
                  {gate.note && (
                    <span
                      role="status"
                      className={`inline-flex min-w-0 items-center gap-1.5 truncate rounded-full px-3 py-1.5 text-sm font-semibold ${
                        gate.ok ? "bg-accent-soft text-accent-text" : "bg-warn-soft text-warn-text"
                      }`}
                    >
                      {gate.ok ? (
                        <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
                      ) : (
                        <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
                      )}
                      <span className="truncate">{gate.note}</span>
                    </span>
                  )}
                  <Button className={`ml-auto sm:min-w-32 sm:flex-none ${gate.note ? "shrink-0" : "flex-1"}`} disabled={!gate.ok} onClick={() => go(step + 1)}>
                    {step === STEPS.length - 2 ? "See split" : "Next"}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </footer>
            )}
          </div>

          <aside className="hidden lg:block" aria-label="Bill preview">
            <div className="sticky top-28 pt-6 pb-8">
              <BillPreview bill={bill} />
            </div>
          </aside>
        </div>
      </div>
    </MotionConfig>
  );
}

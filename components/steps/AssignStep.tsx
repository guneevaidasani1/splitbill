"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, CircleAlert, Smartphone, SlidersHorizontal, Users, X } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { computeSplit, type Assignment, type Item, type Person } from "@/lib/split";
import { effectiveAssignment, type Bill } from "@/lib/store";
import { Avatar, Button, Card, StepHeading, Stepper, personColor } from "../ui";

type Update = (fn: (b: Bill) => Bill) => void;

function sharesOf(a: Assignment | undefined, people: Person[]): Record<string, number> {
  if (!a) return {};
  if (a.everyone) return Object.fromEntries(people.map((p) => [p.id, 1]));
  return a.shares;
}

export function AssignStep({ bill, update }: { bill: Bill; update: Update }) {
  const [passIdx, setPassIdx] = useState<number | null>(null);
  const [customOpen, setCustomOpen] = useState<Record<string, boolean>>({});
  const cur = bill.currency;
  const { people } = bill;

  const setAssignment = (itemId: string, a: Assignment) =>
    update((b) => ({ ...b, assignments: { ...b.assignments, [itemId]: a } }));

  const togglePerson = (item: Item, pid: string) => {
    const shares = { ...sharesOf(effectiveAssignment(bill, item), people) };
    if (shares[pid]) delete shares[pid];
    else shares[pid] = 1;
    setAssignment(item.id, { everyone: false, shares });
  };

  const toggleEveryone = (item: Item) => {
    const a = effectiveAssignment(bill, item);
    setAssignment(item.id, a?.everyone ? { everyone: false, shares: {} } : { everyone: true });
  };

  const setShare = (item: Item, pid: string, n: number) => {
    const shares = { ...sharesOf(effectiveAssignment(bill, item), people) };
    if (n <= 0) delete shares[pid];
    else shares[pid] = n;
    setAssignment(item.id, { everyone: false, shares });
  };

  const split = computeSplit(bill.items, people, bill.assignments, []);
  const perItem = (itemId: string, pid: string) =>
    split.people.find((p) => p.personId === pid)?.items.find((i) => i.id === itemId)?.amount ?? 0;

  // ---------- Pass the phone ----------
  if (passIdx !== null) {
    const person = people[passIdx];
    const c = personColor(people, person.id);
    const last = passIdx === people.length - 1;
    return (
      <div className="flex flex-col gap-4">
        <div className={`flex items-center gap-4 rounded-card p-4 ${c.soft}`}>
          <Avatar name={person.name} color={c} size="xl" />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Smartphone className="h-4 w-4" aria-hidden />
              Pass the phone · <span className="tnum">{passIdx + 1} of {people.length}</span>
            </p>
            <h2 className="text-2xl font-bold">{person.name}, tap what you had</h2>
          </div>
        </div>
        <ul className="flex flex-col gap-2">
          {bill.items.map((item) => {
            const a = effectiveAssignment(bill, item);
            const everyone = !!a?.everyone;
            const mine = everyone || !!sharesOf(a, people)[person.id];
            return (
              <li key={item.id}>
                <motion.button
                  whileTap={everyone ? undefined : { scale: 0.98 }}
                  disabled={everyone}
                  aria-pressed={mine}
                  onClick={() => togglePerson(item, person.id)}
                  className={`flex min-h-16 w-full items-center gap-3 rounded-card border-2 px-4 text-left transition-colors ${
                    mine ? `border-transparent ${c.soft} ring-2 ${c.ring}` : "border-line bg-card hover:bg-raised"
                  } ${everyone ? "cursor-not-allowed opacity-70" : ""}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                      mine ? c.solid : "ring-2 ring-line"
                    }`}
                  >
                    {mine && <Check className="h-4 w-4" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1 font-medium">
                    {item.name || "Item"}
                    {everyone && <EveryoneBadge />}
                  </span>
                  <span className="tnum text-muted">{formatMoney(item.lineTotal, cur)}</span>
                </motion.button>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex gap-2">
          <Button variant="secondary" onClick={() => setPassIdx(null)}>
            <X className="h-4 w-4" aria-hidden />
            Exit
          </Button>
          <Button className="flex-1" onClick={() => setPassIdx(last ? null : passIdx + 1)}>
            {last ? "Done — back to overview" : `Next: ${people[passIdx + 1].name}`}
            {!last && <ArrowRight className="h-4 w-4" aria-hidden />}
          </Button>
        </div>
      </div>
    );
  }

  // ---------- Overview ----------
  return (
    <div className="flex flex-col gap-4">
      <StepHeading
        title="Who had what?"
        subtitle="Tap people on each item."
        action={
          <Button variant="secondary" className="!min-h-11 shrink-0 px-3 text-sm" onClick={() => setPassIdx(0)}>
            <Smartphone className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Pass the phone</span>
            <span className="sm:hidden">Pass</span>
          </Button>
        }
      />

      {bill.items.map((item) => {
        const a = effectiveAssignment(bill, item);
        const everyone = !!a?.everyone;
        const shares = sharesOf(a, people);
        const unassigned = split.unassigned.includes(item.id);
        const isCustom = !everyone && Object.values(shares).some((s) => s > 1);
        const open = customOpen[item.id] ?? isCustom;

        return (
          <Card
            key={item.id}
            className={`flex flex-col gap-3 transition-shadow ${unassigned ? "ring-2 ring-amber-400/50" : ""}`}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 font-semibold">
                {item.name || "Item"}
                {everyone && <EveryoneBadge />}
              </span>
              <span className="tnum shrink-0 font-semibold">{formatMoney(item.lineTotal, cur)}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={() => toggleEveryone(item)}
                aria-pressed={everyone}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors ${
                  everyone ? "bg-accent text-accent-fg hover:bg-accent-hi" : "bg-raised text-muted hover:bg-raised-hover hover:text-fg"
                }`}
              >
                <Users className="h-4 w-4" aria-hidden />
                Everyone
              </motion.button>
              {people.map((p) => {
                const on = !!shares[p.id];
                const c = personColor(people, p.id);
                return (
                  <motion.button
                    key={p.id}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => togglePerson(item, p.id)}
                    aria-pressed={on}
                    className={`flex min-h-11 items-center gap-2 rounded-full py-1 pr-4 pl-1 text-sm font-semibold transition-colors duration-200 ${
                      on ? `${c.solid} shadow-sm` : "bg-raised text-muted hover:bg-raised-hover hover:text-fg"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                        on ? "bg-black/15" : c.solid
                      }`}
                      aria-hidden
                    >
                      {on ? <Check className="h-4 w-4" /> : p.name.trim().charAt(0).toUpperCase() || "?"}
                    </span>
                    {p.name}
                  </motion.button>
                );
              })}
            </div>

            {unassigned ? (
              <p className="flex items-center gap-1.5 text-sm text-warn-text">
                <CircleAlert className="h-4 w-4" aria-hidden />
                Pick who had this
              </p>
            ) : (
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">
                  {everyone ? (
                    <>
                      Split equally · <span className="tnum">{formatMoney(perItem(item.id, people[0]?.id ?? ""), cur)}</span> each
                    </>
                  ) : isCustom ? (
                    "Custom split"
                  ) : (
                    `Split equally between ${Object.keys(shares).length}`
                  )}
                </span>
                <button
                  onClick={() => setCustomOpen((o) => ({ ...o, [item.id]: !open }))}
                  aria-expanded={open}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-btn px-2 font-medium whitespace-nowrap text-accent-text hover:bg-accent-soft"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden />
                  {open ? "Hide" : "Custom"}<span className="hidden sm:inline">&nbsp;split</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
                </button>
              </div>
            )}

            <AnimatePresence initial={false}>
              {open && !unassigned && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-2 border-t border-line pt-3">
                    <p className="text-xs font-semibold tracking-wide text-subtle uppercase">Portions per person</p>
                    {people.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <Avatar name={p.name} color={personColor(people, p.id)} size="sm" />
                          <span className="truncate">{p.name}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="tnum w-20 text-right text-sm text-muted">
                            {shares[p.id] ? formatMoney(perItem(item.id, p.id), cur) : "—"}
                          </span>
                          <Stepper value={shares[p.id] ?? 0} onChange={(n) => setShare(item, p.id, n)} label={`${p.name}'s portions`} />
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        );
      })}
    </div>
  );
}

function EveryoneBadge() {
  return (
    <span className="ml-2 inline-flex translate-y-[-1px] items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 align-middle text-[11px] font-semibold text-accent-text">
      <Users className="h-3 w-3" aria-hidden />
      Everyone
    </span>
  );
}

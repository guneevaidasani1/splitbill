"use client";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import { computeSplit, type Assignment, type Item, type Person } from "@/lib/split";
import { effectiveAssignment, type Bill } from "@/lib/store";
import { Avatar, Button, Card, Stepper, personColor } from "../ui";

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
    const last = passIdx === people.length - 1;
    return (
      <div className="flex flex-col gap-3 pb-4">
        <div className="flex items-center gap-3 py-2">
          <Avatar name={person.name} color={personColor(people, person.id)} size="lg" />
          <div>
            <p className="text-sm text-zinc-400">
              Pass the phone · {passIdx + 1} of {people.length}
            </p>
            <h2 className="text-2xl font-bold">{person.name}, tap what you had</h2>
          </div>
        </div>
        {bill.items.map((item) => {
          const a = effectiveAssignment(bill, item);
          const everyone = !!a?.everyone;
          const mine = everyone || !!sharesOf(a, people)[person.id];
          return (
            <button
              key={item.id}
              disabled={everyone}
              onClick={() => togglePerson(item, person.id)}
              className={`flex min-h-16 items-center justify-between rounded-2xl border-2 px-4 text-left transition-colors ${
                mine ? "border-emerald-500 bg-emerald-500/10" : "border-zinc-800 bg-zinc-900"
              } ${everyone ? "opacity-60" : ""}`}
            >
              <span className="font-medium">
                {mine ? "✓ " : ""}
                {item.name || "Item"}
                {everyone && <span className="ml-2 text-xs text-zinc-400">Everyone</span>}
              </span>
              <span className="tabular-nums text-zinc-400">{formatMoney(item.lineTotal, cur)}</span>
            </button>
          );
        })}
        <div className="mt-2 flex gap-2">
          <Button variant="ghost" onClick={() => setPassIdx(null)}>
            Exit
          </Button>
          <Button className="flex-1" onClick={() => setPassIdx(last ? null : passIdx + 1)}>
            {last ? "Done — back to overview" : `Next: ${people[passIdx + 1].name} →`}
          </Button>
        </div>
      </div>
    );
  }

  // ---------- Overview ----------
  return (
    <div className="flex flex-col gap-3 pb-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">Who had what?</h2>
        <Button variant="soft" className="!min-h-10 px-3 text-sm" onClick={() => setPassIdx(0)}>
          📱 Pass the phone
        </Button>
      </div>

      {bill.items.map((item) => {
        const a = effectiveAssignment(bill, item);
        const everyone = !!a?.everyone;
        const shares = sharesOf(a, people);
        const unassigned = split.unassigned.includes(item.id);
        const isCustom = !everyone && Object.values(shares).some((s) => s > 1);
        const open = customOpen[item.id] ?? isCustom;

        return (
          <Card key={item.id} className={`flex flex-col gap-3 ${unassigned ? "ring-2 ring-amber-500/60" : ""}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{item.name || "Item"}</span>
              <span className="tabular-nums font-semibold">{formatMoney(item.lineTotal, cur)}</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => toggleEveryone(item)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ${
                  everyone ? "bg-emerald-500 text-zinc-950" : "bg-zinc-800 text-zinc-300"
                }`}
              >
                Everyone
              </button>
              {people.map((p) => {
                const on = !!shares[p.id];
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePerson(item, p.id)}
                    aria-pressed={on}
                    className={`flex min-h-11 items-center gap-2 rounded-full py-1 pr-4 pl-1 text-sm font-medium transition-colors ${
                      on ? "bg-zinc-100 text-zinc-900" : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    <span className={on ? "" : "opacity-40"}>
                      <Avatar name={p.name} color={personColor(people, p.id)} size="sm" />
                    </span>
                    {p.name}
                  </button>
                );
              })}
            </div>

            {!unassigned && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">
                  {everyone
                    ? `Split equally · ${formatMoney(perItem(item.id, people[0]?.id ?? ""), cur)} each`
                    : isCustom
                      ? "Custom split"
                      : `Split equally between ${Object.keys(shares).length}`}
                </span>
                <button
                  onClick={() => setCustomOpen((o) => ({ ...o, [item.id]: !open }))}
                  className="min-h-10 rounded-xl px-2 font-medium text-emerald-400 active:bg-zinc-800"
                >
                  {open ? "Hide custom split" : "Custom split"}
                </button>
              </div>
            )}

            {open && !unassigned && (
              <div className="flex flex-col gap-2 border-t border-zinc-800 pt-3">
                <p className="text-xs text-zinc-500">Portions per person</p>
                {people.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={p.name} color={personColor(people, p.id)} size="sm" />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="w-20 text-right text-sm tabular-nums text-zinc-400">
                        {shares[p.id] ? formatMoney(perItem(item.id, p.id), cur) : "—"}
                      </span>
                      <Stepper value={shares[p.id] ?? 0} onChange={(n) => setShare(item, p.id, n)} />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

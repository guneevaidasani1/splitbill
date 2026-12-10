"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, Search, UserPlus, Users, X } from "lucide-react";
import { useState } from "react";
import { PRESET_NAMES } from "@/lib/presetNames";
import { newId } from "@/lib/receipt";
import { removePerson, type Bill } from "@/lib/store";
import { Avatar, Button, EmptyState, StepHeading, personColor } from "../ui";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Does the query match the start of the name or of any word in it? ("na" -> "Naman Kumar", "Dhruv S Nair") */
function matches(name: string, query: string) {
  const q = norm(query);
  if (!q) return true;
  const n = norm(name);
  return n.startsWith(q) || n.split(" ").some((w) => w.startsWith(q));
}

export function PeopleStep({ bill, update }: { bill: Bill; update: (fn: (b: Bill) => Bill) => void }) {
  const [name, setName] = useState("");

  const findPerson = (n: string) => bill.people.find((p) => norm(p.name) === norm(n));

  const addName = (raw: string) => {
    const n = raw.trim().replace(/\s+/g, " ");
    if (!n) return;
    // Use the preset's capitalisation if the typed name matches one
    const display = PRESET_NAMES.find((p) => norm(p) === norm(n)) ?? n;
    update((b) =>
      b.people.some((p) => norm(p.name) === norm(display))
        ? b
        : { ...b, people: [...b.people, { id: newId(), name: display }] },
    );
  };

  const togglePreset = (preset: string) => {
    const existing = findPerson(preset);
    if (existing) update((b) => removePerson(b, existing.id));
    else addName(preset);
    setName("");
  };

  const suggestions = PRESET_NAMES.filter((p) => matches(p, name));
  const alreadyAdded = name.trim() !== "" && !!findPerson(name);

  return (
    <div className="flex flex-col gap-6">
      <StepHeading title="Who's splitting?" subtitle="Tap names below, or type a new one. At least 2 people." />

      <section aria-label="People splitting this bill">
        {bill.people.length === 0 ? (
          <EmptyState icon={Users} title="Nobody added yet" line="Pick from the names below or type one in." />
        ) : (
          <motion.ul layout className="flex flex-wrap gap-2">
            <AnimatePresence initial={false} mode="popLayout">
              {bill.people.map((p) => {
                const c = personColor(bill.people, p.id);
                return (
                  <motion.li
                    key={p.id}
                    layout
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                    className={`flex items-center gap-2.5 rounded-full py-1.5 pr-1.5 pl-1.5 ring-1 ring-line ${c.soft}`}
                  >
                    <Avatar name={p.name} color={c} size="lg" />
                    <span className="font-display text-lg font-semibold">{p.name}</span>
                    <button
                      aria-label={`Remove ${p.name}`}
                      onClick={() => update((b) => removePerson(b, p.id))}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger-text"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Enter with exactly one matching preset picks it ("jee" + Enter -> Jeet)
          const pick = suggestions.length === 1 && !findPerson(suggestions[0]) ? suggestions[0] : name;
          addName(pick);
          setName("");
        }}
        className="flex gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-subtle" aria-hidden />
          <input
            enterKeyHint="done"
            autoCapitalize="words"
            aria-label="Search or add a name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Search or add a name"
            className="min-h-14 w-full rounded-btn border border-line bg-card pr-4 pl-12 text-lg text-fg outline-none transition-shadow placeholder:text-subtle focus:ring-2 focus:ring-accent focus-visible:outline-none"
          />
        </div>
        <Button type="submit" size="lg" disabled={!name.trim() || alreadyAdded}>
          <UserPlus className="h-5 w-5" aria-hidden />
          <span className="hidden sm:inline">Add</span>
          <span className="sr-only sm:hidden">Add</span>
        </Button>
      </form>

      {suggestions.length > 0 ? (
        <section aria-label="Quick pick">
          <h3 className="mb-3 text-sm font-semibold tracking-wide text-subtle uppercase">Quick pick</h3>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((preset) => {
              const on = !!findPerson(preset);
              return (
                <motion.button
                  key={preset}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => togglePreset(preset)}
                  aria-pressed={on}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors ${
                    on
                      ? "bg-accent text-accent-fg hover:bg-accent-hi"
                      : "bg-card text-fg ring-1 ring-line hover:bg-raised"
                  }`}
                >
                  {on ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4 text-subtle" aria-hidden />}
                  {preset}
                </motion.button>
              );
            })}
          </div>
        </section>
      ) : (
        name.trim() && (
          <p className="text-sm text-muted">
            Press Add to add &ldquo;{name.trim()}&rdquo;.
          </p>
        )
      )}

      {bill.people.length === 1 && <p className="text-sm text-muted">Add one more person.</p>}
    </div>
  );
}

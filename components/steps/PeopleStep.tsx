"use client";
import { useState } from "react";
import { PRESET_NAMES } from "@/lib/presetNames";
import { newId } from "@/lib/receipt";
import { removePerson, type Bill } from "@/lib/store";
import { Avatar, personColor } from "../ui";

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
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Who&apos;s splitting?</h2>
        <p className="text-zinc-400">Tap names below, or type a new one. At least 2 people.</p>
      </div>

      {bill.people.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {bill.people.map((p) => (
            <span key={p.id} className="flex items-center gap-2 rounded-full bg-zinc-800 py-1 pr-1 pl-1">
              <Avatar name={p.name} color={personColor(bill.people, p.id)} />
              <span className="font-medium">{p.name}</span>
              <button
                aria-label={`Remove ${p.name}`}
                onClick={() => update((b) => removePerson(b, p.id))}
                className="h-10 w-10 rounded-full text-zinc-400 active:bg-zinc-700"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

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
        <input
          enterKeyHint="done"
          autoCapitalize="words"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Search or add a name"
          className="min-h-14 min-w-0 flex-1 rounded-2xl bg-zinc-800 px-4 text-lg outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={!name.trim() || alreadyAdded}
          className="min-h-14 rounded-2xl bg-emerald-500 px-5 text-lg font-bold text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          Add
        </button>
      </form>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((preset) => {
            const on = !!findPerson(preset);
            return (
              <button
                key={preset}
                onClick={() => togglePreset(preset)}
                aria-pressed={on}
                className={`min-h-11 rounded-full px-4 text-sm font-medium transition-colors ${
                  on ? "bg-emerald-500 text-zinc-950" : "bg-zinc-900 text-zinc-300 ring-1 ring-zinc-700 active:bg-zinc-800"
                }`}
              >
                {on ? "✓ " : "+ "}
                {preset}
              </button>
            );
          })}
        </div>
      ) : (
        name.trim() && <p className="text-sm text-zinc-500">Press Add to add &ldquo;{name.trim()}&rdquo;.</p>
      )}

      {bill.people.length === 1 && <p className="text-sm text-zinc-500">Add one more person.</p>}
    </div>
  );
}

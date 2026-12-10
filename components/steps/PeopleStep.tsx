"use client";
import { useState } from "react";
import { newId } from "@/lib/receipt";
import { removePerson, type Bill } from "@/lib/store";
import { Avatar, personColor } from "../ui";

export function PeopleStep({ bill, update }: { bill: Bill; update: (fn: (b: Bill) => Bill) => void }) {
  const [name, setName] = useState("");

  const add = () => {
    const n = name.trim();
    if (!n) return;
    update((b) => ({ ...b, people: [...b.people, { id: newId(), name: n }] }));
    setName("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Who&apos;s splitting?</h2>
        <p className="text-zinc-400">Type a name, press Enter. At least 2 people.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex gap-2"
      >
        <input
          autoFocus
          enterKeyHint="done"
          autoCapitalize="words"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="min-h-14 min-w-0 flex-1 rounded-2xl bg-zinc-800 px-4 text-lg outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="min-h-14 rounded-2xl bg-emerald-500 px-5 text-lg font-bold text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
        >
          Add
        </button>
      </form>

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
      {bill.people.length === 1 && <p className="text-sm text-zinc-500">Add one more person.</p>}
    </div>
  );
}

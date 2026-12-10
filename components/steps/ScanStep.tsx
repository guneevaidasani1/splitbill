"use client";
import { useRef, useState } from "react";
import { scanReceipt } from "@/lib/scan";
import { loadReceipt, type Bill } from "@/lib/store";
import { Button } from "../ui";

export function ScanStep({ bill, update }: { bill: Bill; update: (fn: (b: Bill) => Bill) => void }) {
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPreview(URL.createObjectURL(file));
    try {
      const { receipt, source } = await scanReceipt(file, setStatus, bill.currency);
      // Always go to Review (even with 0 items) so the user can fix things there.
      update((b) => loadReceipt(b, receipt, source));
    } catch (e) {
      console.error(e);
      setError("Something went wrong reading that photo. Try again or enter items manually.");
    } finally {
      setStatus(null);
      if (camRef.current) camRef.current.value = "";
      if (libRef.current) libRef.current.value = "";
    }
  }

  if (status) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview
          <img src={preview} alt="Receipt" className="max-h-64 rounded-2xl opacity-60" />
        )}
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-zinc-700 border-t-emerald-500" />
        <p className="text-lg text-zinc-300">{status}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 py-6">
      <div className="mb-4 text-center">
        <div className="mb-3 text-6xl">🧾</div>
        <h1 className="text-3xl font-bold">Split the bill</h1>
        <p className="mt-2 text-zinc-400">Snap the receipt — we&apos;ll work out who owes what.</p>
      </div>

      {/* capture hint opens the camera directly on most phones */}
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={libRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      <Button className="min-h-16 text-lg" onClick={() => camRef.current?.click()}>
        📷 Take photo
      </Button>
      <Button variant="soft" className="min-h-14" onClick={() => libRef.current?.click()}>
        Choose from library
      </Button>
      <Button
        variant="ghost"
        onClick={() =>
          update((b) =>
            b.source === "gemini" || b.source === "tesseract"
              ? // discard the previously scanned receipt, start a fresh manual one
                { ...b, items: [], charges: [], assignments: {}, receiptTotal: null, receiptSubtotal: null, source: "manual", step: 1 }
              : { ...b, source: "manual", step: 1 },
          )
        }
      >
        Enter items manually
      </Button>

      {error && <p className="rounded-2xl bg-rose-950/60 p-4 text-center text-rose-300">{error}</p>}
    </div>
  );
}

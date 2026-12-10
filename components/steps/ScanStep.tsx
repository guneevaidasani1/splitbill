"use client";
import { motion } from "framer-motion";
import { ArrowRight, Camera, CircleAlert, HandCoins, ImagePlus, PencilLine, ScanLine, Upload, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { scanReceipt } from "@/lib/scan";
import { loadReceipt, type Bill } from "@/lib/store";
import { Button } from "../ui";

export function ScanStep({
  bill,
  update,
  onContinue,
}: {
  bill: Bill;
  update: (fn: (b: Bill) => Bill) => void;
  onContinue: () => void;
}) {
  const camRef = useRef<HTMLInputElement>(null);
  const libRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // A drop that misses the zone shouldn't navigate away to the image
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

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

  const enterManually = () =>
    update((b) =>
      b.source === "gemini" || b.source === "tesseract"
        ? // discard the previously scanned receipt, start a fresh manual one
          { ...b, items: [], charges: [], assignments: {}, receiptTotal: null, receiptSubtotal: null, source: "manual", step: 1 }
        : { ...b, source: "manual", step: 1 },
    );

  if (status) {
    const backup = /backup reader/i.test(status);
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center" role="status" aria-live="polite">
        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-glow blur-3xl" aria-hidden />
          <div className="relative overflow-hidden rounded-card border border-line bg-card shadow-2xl">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local blob preview
              <img src={preview} alt="Your receipt" className="max-h-80 w-auto max-w-[260px] object-cover" />
            ) : (
              <div className="h-72 w-52" />
            )}
            <div
              className="absolute inset-x-0 h-[3px] bg-accent-hi shadow-[0_0_16px_4px_var(--glow)] motion-safe:animate-scan-line"
              aria-hidden
            />
            <div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-black/30" aria-hidden />
          </div>
        </div>
        <div>
          <p className="font-display text-xl font-bold">{backup ? "Using backup reader…" : "Reading items…"}</p>
          <p className="mt-1 max-w-xs text-sm text-muted">{status}</p>
        </div>
      </div>
    );
  }

  const hasSaved = bill.items.length > 0;

  return (
    <div className="flex flex-1 flex-col gap-8 pb-4">
      {/* capture hint opens the camera directly on most phones */}
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={libRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      {hasSaved && (
        <motion.button
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={onContinue}
          className="group flex items-center gap-3 rounded-card border border-line bg-card p-4 text-left transition-colors hover:border-accent/50 hover:bg-raised"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-accent-soft text-accent-text">
            <ScanLine className="h-5 w-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">You have an unfinished bill</span>
            <span className="tnum block text-sm text-muted">
              {bill.items.length} item{bill.items.length === 1 ? "" : "s"}, {bill.people.length}{" "}
              {bill.people.length === 1 ? "person" : "people"}
            </span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold text-accent-text">
            Continue
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </motion.button>
      )}

      <div className="flex flex-col items-center gap-6 pt-2 text-center">
        <ReceiptIllustration />
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Split the bill</h1>
          <p className="mt-2 text-muted sm:text-lg">Snap the receipt — we&apos;ll work out who owes what.</p>
        </div>
      </div>

      {/* Desktop: drag and drop */}
      <button
        onClick={() => libRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFile(e.dataTransfer.files?.[0]);
        }}
        className={`hidden flex-col items-center gap-3 rounded-card border-2 border-dashed px-6 py-10 transition-colors lg:flex ${
          dragging ? "border-accent bg-accent-soft" : "border-line bg-card hover:border-accent/60 hover:bg-raised"
        }`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-text">
          <Upload className="h-6 w-6" aria-hidden />
        </span>
        <span className="text-lg font-semibold">Drop a receipt photo here or click to upload</span>
        <span className="text-sm text-muted">A clear, flat photo works best</span>
      </button>

      <HowItWorks />

      {error && (
        <div className="flex items-start gap-3 rounded-card bg-danger-soft p-4 text-danger-text" role="alert">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>{error}</p>
        </div>
      )}

      <div className="flex justify-center">
        <Button variant="ghost" onClick={enterManually}>
          <PencilLine className="h-4 w-4" aria-hidden />
          Enter items manually
        </Button>
      </div>

      {/* Phone: actions pinned to the bottom */}
      <div className="sticky bottom-0 -mx-5 mt-auto flex flex-col gap-2 border-t border-line bg-surface/90 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-md lg:hidden">
        <Button size="lg" onClick={() => camRef.current?.click()}>
          <Camera className="h-5 w-5" aria-hidden />
          Take photo
        </Button>
        <Button variant="secondary" onClick={() => libRef.current?.click()}>
          <ImagePlus className="h-4 w-4" aria-hidden />
          Choose from library
        </Button>
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    { icon: ScanLine, title: "Scan", line: "Photo of the receipt" },
    { icon: Users, title: "Assign", line: "Tap who had what" },
    { icon: HandCoins, title: "Settle", line: "Share the totals" },
  ];
  return (
    <section aria-labelledby="how-heading">
      <h2 id="how-heading" className="mb-3 text-sm font-semibold tracking-wide text-subtle uppercase">
        How it works
      </h2>
      <ol className="grid grid-cols-3 gap-2">
        {steps.map(({ icon: Icon, title, line }, i) => (
          <li key={title} className="relative flex flex-col items-center gap-2 rounded-card border border-line bg-card px-2 py-4 text-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-text">
              <Icon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="text-sm font-semibold">
              <span className="tnum text-subtle">{i + 1}. </span>
              {title}
            </span>
            <span className="text-xs text-muted">{line}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ReceiptIllustration() {
  let edge = "";
  for (let x = 140; x > 28; x -= 8) edge += `L${x - 4} 192L${x - 8} 184`;
  return (
    <div className="relative" aria-hidden>
      <div className="absolute inset-0 m-auto h-40 w-40 rounded-full bg-glow blur-3xl" />
      <svg viewBox="0 0 160 210" className="relative h-44 w-auto drop-shadow-2xl sm:h-52">
        <path d={`M28 14a8 8 0 0 1 8-8h96a8 8 0 0 1 8 8v170${edge}V14z`} className="fill-card stroke-line" strokeWidth="1.5" />
        <rect x="58" y="22" width="44" height="7" rx="3.5" className="fill-raised" />
        {[44, 62, 80, 98].map((y, i) => (
          <g key={y}>
            <rect x="40" y={y} width={[52, 40, 58, 34][i]} height="6" rx="3" className="fill-raised" />
            <rect x="104" y={y} width="24" height="6" rx="3" className="fill-raised" />
          </g>
        ))}
        <path d="M40 120h88" className="stroke-line" strokeWidth="1.5" strokeDasharray="4 4" />
        <rect x="40" y="134" width="30" height="8" rx="4" fill="#10b981" />
        <rect x="96" y="134" width="32" height="8" rx="4" fill="#34d399" />
        <g transform="translate(64 152)">
          <circle cx="8" cy="8" r="8" fill="#fb7185" />
          <circle cx="20" cy="8" r="8" fill="#38bdf8" />
          <circle cx="32" cy="8" r="8" fill="#fbbf24" />
        </g>
      </svg>
    </div>
  );
}

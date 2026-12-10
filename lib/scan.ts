"use client";
// Client-side scanning: compress -> Gemini route -> Tesseract fallback.
import { parseReceiptText } from "./ocrText";
import { normalizeReceipt, type ParsedReceipt } from "./receipt";

export async function compressImage(file: File, maxDim = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(
    () => null,
  );
  let w: number, h: number, source: CanvasImageSource;
  if (bitmap) {
    w = bitmap.width;
    h = bitmap.height;
    source = bitmap;
  } else {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = URL.createObjectURL(file);
    });
    w = img.naturalWidth;
    h = img.naturalHeight;
    source = img;
  }
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  bitmap?.close();
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress failed"))), "image/jpeg", quality),
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

async function tesseractParse(
  blob: Blob,
  onProgress: (msg: string) => void,
  fallbackCurrency: string,
): Promise<ParsedReceipt> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress(`Reading receipt… ${Math.round(m.progress * 100)}%`);
    },
  });
  try {
    const { data } = await worker.recognize(blob);
    return normalizeReceipt(parseReceiptText(data.text), fallbackCurrency);
  } finally {
    await worker.terminate();
  }
}

export interface ScanResult {
  receipt: ParsedReceipt;
  source: "gemini" | "tesseract";
  notice?: string;
}

export async function scanReceipt(
  file: File,
  onStatus: (msg: string) => void,
  fallbackCurrency = "USD",
): Promise<ScanResult> {
  onStatus("Preparing photo…");
  const blob = await compressImage(file);

  onStatus("Scanning receipt…");
  let notice = "Couldn't reach the scanner, using backup reader";
  try {
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: await blobToBase64(blob), mimeType: "image/jpeg" }),
    });
    if (res.ok) {
      return { receipt: (await res.json()) as ParsedReceipt, source: "gemini" };
    }
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    if (err.error === "rate_limited") notice = "Scanner is busy, using backup reader";
    else if (err.error === "no_items") notice = "Scanner found no items, trying backup reader";
  } catch {
    /* network error -> fallback */
  }

  onStatus(notice);
  const receipt = await tesseractParse(blob, (m) => onStatus(`${notice}. ${m}`), fallbackCurrency);
  return { receipt, source: "tesseract", notice };
}

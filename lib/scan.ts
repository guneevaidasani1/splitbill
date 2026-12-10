"use client";
// Client-side scanning: compress -> Gemini route -> Tesseract fallback.
import { parseReceiptText } from "./ocrText";
import { normalizeReceipt, type ParsedReceipt } from "./receipt";

async function loadImage(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number; done: () => void }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (bitmap) return { source: bitmap, w: bitmap.width, h: bitmap.height, done: () => bitmap.close() };
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = url;
  });
  return { source: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

function drawScaled(img: { source: CanvasImageSource; w: number; h: number }, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.w * scale);
  canvas.height = Math.round(img.h * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

/** Downscale + JPEG-compress for upload (keeps requests small and fast). */
export async function compressImage(file: Blob, maxDim = 1600, quality = 0.82): Promise<Blob> {
  const img = await loadImage(file);
  const { canvas } = drawScaled(img, Math.min(1, maxDim / Math.max(img.w, img.h)));
  img.done();
  return new Promise((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("compress failed"))), "image/jpeg", quality),
  );
}

/**
 * Prepare a photo for Tesseract: OCR misses lines on small images, so scale the
 * long side to ~2000px (upscaling small photos), convert to greyscale and
 * stretch the contrast.
 */
export async function prepareForOcr(file: Blob): Promise<HTMLCanvasElement> {
  const img = await loadImage(file);
  const scale = Math.min(4, 2000 / Math.max(img.w, img.h));
  const { canvas, ctx } = drawScaled(img, scale);
  img.done();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < px.length; i += 4) {
    const g = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
    px[i] = g;
    if (g < lo) lo = g;
    if (g > hi) hi = g;
  }
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < px.length; i += 4) {
    const v = ((px[i] - lo) * 255) / range;
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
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
  file: Blob,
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
    const { data } = await worker.recognize(await prepareForOcr(file));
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
  const receipt = await tesseractParse(file, (m) => onStatus(`${notice}. ${m}`), fallbackCurrency);
  return { receipt, source: "tesseract", notice };
}

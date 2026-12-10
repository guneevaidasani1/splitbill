// Server route: sends a receipt photo to Gemini and returns structured JSON.
// The API key stays on the server (GEMINI_API_KEY) and is never sent to the client.
import { normalizeReceipt, type RawReceipt } from "@/lib/receipt";

export const maxDuration = 60;

const MAX_BASE64 = 6_000_000; // ~4.4 MB image, under Vercel's 4.5 MB body cap

const PROMPT = `You are a precise receipt parser. Read this restaurant receipt photo and return JSON.
Rules:
- items: every ordered line item. name (clean, human readable), quantity (integer, default 1),
  unitPrice (price for one unit), lineTotal (total for the line as printed).
- sharedByAll: true for table items normally shared by everyone: water, bread, naan, rice,
  pita, papadum, cover charge, mezze platters, etc. Otherwise false.
- charges: tax/VAT, service charge, other fees, and discounts. type is one of
  "tax", "service", "fee", "discount". Give amount as a positive number for all types.
- subtotal and total exactly as printed (null if missing).
- currency: ISO 4217 code (e.g. "USD", "AED", "GBP", "EUR", "INR"). Infer from symbols,
  language or location if not explicit.
- All amounts are plain numbers in major units (e.g. 12.50). Do not invent items.
- Do NOT include subtotal/total/payment/change/cash/card lines as items or charges.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          quantity: { type: "NUMBER" },
          unitPrice: { type: "NUMBER" },
          lineTotal: { type: "NUMBER" },
          sharedByAll: { type: "BOOLEAN" },
        },
        required: ["name", "quantity", "unitPrice", "lineTotal", "sharedByAll"],
      },
    },
    charges: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          amount: { type: "NUMBER" },
          type: { type: "STRING", enum: ["tax", "service", "fee", "discount"] },
        },
        required: ["label", "amount", "type"],
      },
    },
    subtotal: { type: "NUMBER", nullable: true },
    total: { type: "NUMBER", nullable: true },
    currency: { type: "STRING" },
  },
  required: ["items", "charges", "currency"],
};

// Tried in order after GEMINI_MODEL (if set). All are vision-capable Flash models.
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-3.5-flash-lite"];

const fail =(error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("no_key", 503);

  let body: { image?: string; mimeType?: string };
  try {
    body = await request.json();
  } catch {
    return fail("bad_request", 400);
  }
  const image = body.image?.replace(/^data:[^,]+,/, "");
  const mimeType = body.mimeType || "image/jpeg";
  if (!image || !/^image\//.test(mimeType)) return fail("bad_request", 400);
  if (image.length > MAX_BASE64) return fail("too_large", 413);

  // Free-tier Flash models are often briefly overloaded (503) or rate-limited
  // (429, quotas are per model), so try a few in order before giving up.
  const models = [
    ...new Set(
      [process.env.GEMINI_MODEL, ...FALLBACK_MODELS].filter((m): m is string => !!m?.trim()),
    ),
  ];
  const payload = JSON.stringify({
    contents: [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType, data: image } }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: SCHEMA },
  });
  const deadline = Date.now() + 55_000;

  let res: Response | null = null;
  let busy = false;
  // Two rounds: overload spikes are usually brief, so after every model says
  // "busy" wait a moment and try once more before falling back to Tesseract.
  rounds: for (let round = 0; round < 2; round++) {
    if (round > 0) {
      if (!busy || deadline - Date.now() < 15_000) break;
      await new Promise((r) => setTimeout(r, 2_000));
    }
    for (const model of models) {
      const remaining = deadline - Date.now();
      if (remaining < 5_000) break rounds;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: payload,
          signal: AbortSignal.timeout(Math.min(40_000, remaining)),
        });
        if (r.ok) {
          res = r;
          break rounds;
        }
        const detail = (await r.text()).slice(0, 300);
        console.error(`Gemini ${model} -> ${r.status}`, detail);
        if (r.status === 429 || r.status === 503) busy = true;
        else if (r.status !== 404 && r.status !== 500) return fail("upstream_error", 502);
      } catch (e) {
        console.error(`Gemini ${model} -> network error`, (e as Error).message);
      }
    }
  }
  if (!res) return busy ? fail("rate_limited", 429) : fail("unreachable", 502);

  try {
    const data = await res.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    const raw = JSON.parse(text) as RawReceipt;
    const parsed = normalizeReceipt(raw);
    if (parsed.items.length === 0) return fail("no_items", 422);
    return Response.json(parsed);
  } catch {
    return fail("bad_response", 502);
  }
}

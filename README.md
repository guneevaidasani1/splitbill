# SplitBill

Snap a restaurant receipt on your phone and see exactly what everyone owes.

1. **Scan** – take a photo or pick one from your library (or enter items manually).
2. **Review** – fix any misread items; a warning appears if the parsed total doesn't match the receipt.
3. **People** – add names as chips.
4. **Assign** – tap who shared each item, use custom portions, or "Pass the phone".
5. **Extras** – tax, service, fees, discounts and an optional tip, split equally.
6. **Summary** – per-person totals that add up exactly to the bill, with a Copy/Share button for WhatsApp.

It runs entirely in the browser, with no login and no database. The bill is saved to `localStorage`, so refreshing the page doesn't lose it.
Receipts are read by Google Gemini through a server route. If Gemini is busy or rate-limited, the app falls back to reading the photo on your phone with Tesseract.js.
All money is stored as integer minor units, and splits use the largest-remainder method, so the shares always add up to the cent. See `lib/split.ts` and its tests.

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # then put your key in .env.local
npm run dev                  # http://localhost:3000
npm test                     # unit tests (Vitest)
```

To try it on your phone, open `http://<your-computer's-LAN-IP>:3000` while both devices are on the same Wi-Fi.
Note that the camera input needs HTTPS on some phones. The Vercel deployment provides HTTPS.

## Get a free Gemini API key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Click **Create API key** and copy it.
3. Put it in `.env.local`:
   ```
   GEMINI_API_KEY=your-key-here
   ```
   `.env.local` is git-ignored. Never commit your key.

The free tier has per-minute and per-day request limits. When you hit them, the app shows "Scanner is busy, using backup reader" and uses Tesseract instead.
Free-tier models are sometimes briefly overloaded, so the app tries `gemini-flash-latest`, then `gemini-3.5-flash`, then `gemini-3.5-flash-lite`. To try a model of your own first, set `GEMINI_MODEL`, for example `GEMINI_MODEL=gemini-3.8-flash`.

## Deploy on Vercel (free Hobby plan)

1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new), sign in with GitHub, and **Import** the `splitbill` repo.
3. Before clicking Deploy, open **Environment Variables** and add `GEMINI_API_KEY` with your key.
4. Click **Deploy**. You'll get a URL like `https://splitbill-xxxx.vercel.app` to share.

If you add or change an environment variable after deploying, go to **Deployments**, open the latest one, and choose **⋯ → Redeploy**. The change only takes effect after a redeploy.

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS · Gemini API · Tesseract.js · Vitest

/**
 * SplitBill design system.
 *
 * Colour values live as CSS variables in app/globals.css (one set per theme) and are exposed
 * to Tailwind via `@theme`, so components use semantic classes:
 *   surfaces  bg-surface (page) < bg-card < bg-raised (inputs, chips, nested blocks)
 *   text      text-fg, text-muted, text-subtle, text-accent-text, text-warn-text, text-danger-text
 *   accent    bg-accent / bg-accent-hi (emerald 500 → 400), text-accent-fg on top of it
 *   radius    rounded-card (16px), rounded-btn (12px)
 * The values here mirror the CSS for use in JS (SVG fills, meta theme-color).
 */

export const accent = {
  base: "#10b981", // emerald-500
  hi: "#34d399", // emerald-400
  fg: "#022c22",
} as const;

export const surfaces = {
  dark: { bg: "#09090b", card: "#141417", raised: "#222226", fg: "#fafafa", muted: "#a1a1aa" },
  light: { bg: "#f4f4f5", card: "#ffffff", raised: "#ececef", fg: "#18181b", muted: "#52525b" },
} as const;

export const radius = { card: 16, button: 12 } as const;

/** 8px spacing scale. In Tailwind (4px base) use the even steps: 2, 4, 6, 8, 10, 12. */
export const space = [8, 16, 24, 32, 40, 48] as const;

export type ThemeName = "dark" | "light";
export const THEME_KEY = "splitbill:theme";

/**
 * Person colours. Bright 400 fills with near-black text pass AA in both themes.
 * Full class strings (no interpolation) so Tailwind's scanner picks them up.
 */
export interface PersonColor {
  /** filled avatar / selected chip */
  solid: string;
  /** soft tinted background */
  soft: string;
  /** ring / border in the person's colour */
  ring: string;
  /** raw hex, for SVG and inline styles */
  hex: string;
}

export const PERSON_COLORS: PersonColor[] = [
  { solid: "bg-rose-400 text-zinc-950", soft: "bg-rose-400/15", ring: "ring-rose-400", hex: "#fb7185" },
  { solid: "bg-sky-400 text-zinc-950", soft: "bg-sky-400/15", ring: "ring-sky-400", hex: "#38bdf8" },
  { solid: "bg-amber-400 text-zinc-950", soft: "bg-amber-400/15", ring: "ring-amber-400", hex: "#fbbf24" },
  { solid: "bg-violet-400 text-zinc-950", soft: "bg-violet-400/15", ring: "ring-violet-400", hex: "#a78bfa" },
  { solid: "bg-teal-400 text-zinc-950", soft: "bg-teal-400/15", ring: "ring-teal-400", hex: "#2dd4bf" },
  { solid: "bg-orange-400 text-zinc-950", soft: "bg-orange-400/15", ring: "ring-orange-400", hex: "#fb923c" },
  { solid: "bg-pink-400 text-zinc-950", soft: "bg-pink-400/15", ring: "ring-pink-400", hex: "#f472b6" },
  { solid: "bg-indigo-400 text-zinc-950", soft: "bg-indigo-400/15", ring: "ring-indigo-400", hex: "#818cf8" },
  { solid: "bg-lime-400 text-zinc-950", soft: "bg-lime-400/15", ring: "ring-lime-400", hex: "#a3e635" },
  { solid: "bg-cyan-400 text-zinc-950", soft: "bg-cyan-400/15", ring: "ring-cyan-400", hex: "#22d3ee" },
];

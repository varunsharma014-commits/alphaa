// The post layouts, and which one comes next. The same variety as our outreach samples: posts from one
// business share its colours, logo and font, but never the same arrangement twice in a row (guide 11, rule 12).
// Pure: no database, no drawing (lib/card-layout-draw.ts draws, lib/social-card.ts picks).

/**
 * classic  headline on top, drawn object under it (or beside it on a wide image)
 * poster   the picture fills the image, headline at the bottom
 * split    picture on top, a solid colour panel with the headline under it (side by side when wide)
 * inset    big headline on the brand's dark (or light) colour, the picture framed in the bottom right corner
 */
export const CARD_LAYOUTS = ["classic", "poster", "split", "inset"] as const
export type CardLayout = (typeof CARD_LAYOUTS)[number]
export const isCardLayout = (v: unknown): v is CardLayout => typeof v === "string" && (CARD_LAYOUTS as readonly string[]).includes(v)
/** What a real photo can use (it has no words-first version). */
export const PHOTO_LAYOUTS: readonly CardLayout[] = ["poster", "split", "inset"]

/** The next layout: one not used lately, else the one used longest ago. `recent` = newest first; never repeats the newest. */
export function pickLayout(recent: (string | null | undefined)[], allowed: readonly CardLayout[] = CARD_LAYOUTS): CardLayout {
  // Images made before layouts existed were all the classic one (cards) or the poster (photos).
  const used = recent.map((r) => (isCardLayout(r) ? r : allowed[0]))
  let best = allowed[0], age = -1
  for (const l of allowed) {
    const at = used.indexOf(l)
    const a = at < 0 ? Infinity : at
    if (a > age) { best = l; age = a }
  }
  return best
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lum = (h: string) => { const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** WCAG contrast between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
/** Text that reads on this colour: white when it passes 4.5:1, else near-black (one of the two always does). */
export const readable = (bg: string) => (contrast("#ffffff", bg) >= 4.5 ? "#ffffff" : contrast("#111111", bg) >= 4.5 ? "#111111" : "#000000")

export const mix = (c: string, to: string, t: number) => { const a = rgb(c), b = rgb(to); return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("")}` }
/** The colour, moved toward black or white only as far as it needs to reach `min` contrast on `bg`. */
export function toContrast(c: string, bg: string, min: number): string {
  const to = lum(bg) > 0.18 ? "#000000" : "#ffffff"
  for (let t = 0; t < 1; t += 0.05) { const m = mix(c, to, t); if (contrast(m, bg) >= min) return m }
  return to
}

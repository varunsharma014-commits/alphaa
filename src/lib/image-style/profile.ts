// The style profile: everything that makes one customer's images look like theirs.
// Built once from onboarding + brand data (brand kit, voice, business type), stored under
// ImageSettings.profile, editable, and handed to BOTH the renderer (layouts.ts) and the photo
// planner (post-photo.ts planShot). Pure functions here; lib/image-style/store.ts does the database.
import { contrast, mix, readable, toContrast } from "@/lib/card-layouts"
import type { PostFont } from "@/lib/photo-type"

export const LAYOUT_IDS = [
  "photoBand", "splitPhoto", "archPhoto", "quoteCard", "statCard", "checklist", "beforeAfter", "offerBadge",
  "testimonial", "frameCard", "bandStack", "typeOnly", "carouselCover", "carouselInner", "crossOut", "notification", "fillBlank", "saidCard",
] as const
export type LayoutId = (typeof LAYOUT_IDS)[number]
export const isLayoutId = (v: unknown): v is LayoutId => typeof v === "string" && (LAYOUT_IDS as readonly string[]).includes(v)

export const MODES = ["light", "dark", "brand"] as const
export type Mode = (typeof MODES)[number]
export const MOTIFS = ["none", "dots", "stripes", "arch", "grid", "rings", "corner"] as const
export type Motif = (typeof MOTIFS)[number]
export const DIRECTIONS = ["bold", "clean", "editorial", "photo"] as const
export type DirectionId = (typeof DIRECTIONS)[number]
export const PACK_IDS = ["health", "food", "trades", "retail", "professional", "fitness", "beauty", "general"] as const
export type PackId = (typeof PACK_IDS)[number]

export type StyleProfile = {
  v: 1
  name: string
  businessType: string
  pack: PackId
  /** 60% base / 30% support / 10% accent. The accent is for the call to action and the badge only. */
  colors: { primary: string; secondary: string; accent: string }
  font: {
    /** A Google Fonts family for headlines (the brand's own), or null for one of ours. */
    head: string | null
    body: string | null
    /** The bundled typeface used when there is no brand font or it can't be loaded. */
    bundled: PostFont
  }
  logo: { main: string | null; onDark: string | null; onLight: string | null } | null
  /** The look of any photo made for this brand (colour, light, feeling). Goes into the photo planner. */
  mood: string
  /** How the brand talks: used when picking words and the feeling of a layout. */
  tone: string
  motif: Motif
  direction: DirectionId
  /** Light / dark / brand backgrounds, in the order they alternate down a feed. */
  modes: Mode[]
  prefer: LayoutId[]
  avoid: LayoutId[]
  /** Fields the owner changed by hand: a rebuild from brand data leaves these alone. */
  edited: string[]
}

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v)

// ── Colour helpers ───────────────────────────────────────────────────────────
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")
export function toHsl(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map((v) => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(hue * 60 + 360) % 360, s, l]
}
export function fromHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return `#${hex2((r + m) * 255)}${hex2((g + m) * 255)}${hex2((b + m) * 255)}`
}

// ── Palette: the 60/30/10 roles, per background mode ─────────────────────────
export type Palette = {
  mode: Mode
  /** 60%: the page. */
  base: string
  /** 30%: panels and cards. */
  surface: string
  /** Text on the base. At least 7:1. */
  ink: string
  /** Text on the surface. At least 4.5:1. */
  surfaceInk: string
  /** Quiet text (labels, the footer). At least 4.5:1 on the base. */
  muted: string
  /** 10%: the call to action and the badge only. */
  accent: string
  accentInk: string
  /** The page is too close to white or black to hold its edge in a feed: draw a hairline. */
  edge: string | null
}

export function paletteFor(p: Pick<StyleProfile, "colors">, mode: Mode): Palette {
  const { primary, secondary } = p.colors
  let base: string, surface: string, ink: string, accent: string
  if (mode === "light") {
    base = mix(primary, "#ffffff", 0.9); surface = mix(primary, "#ffffff", 0.76)
    ink = toContrast(mix(primary, "#000000", 0.78), base, 8)
    accent = secondary
  } else if (mode === "dark") {
    base = mix(primary, "#000000", 0.8); surface = mix(primary, "#000000", 0.62)
    ink = toContrast(mix(primary, "#ffffff", 0.94), base, 9)
    accent = contrast(secondary, base) >= 3 ? secondary : toContrast(secondary, base, 3)
  } else {
    base = primary; surface = mix(primary, readable(primary), 0.14)
    ink = readable(primary)
    accent = contrast(secondary, primary) >= 3 ? secondary : ink
  }
  const surfaceInk = contrast(ink, surface) >= 4.5 ? ink : toContrast(ink, surface, 4.5)
  const muted = toContrast(mix(ink, base, 0.38), base, 4.5)
  const edge = contrast(base, "#ffffff") < 1.5 || contrast(base, "#000000") < 1.5 ? mix(ink, base, 0.82) : null
  return { mode, base, surface, ink, surfaceInk, muted, accent, accentInk: readable(accent), edge }
}

// ── Defaults by kind of business ─────────────────────────────────────────────
export type PackDefaults = { pack: PackId; mood: string; motif: Motif; direction: DirectionId; bundled: PostFont; modes: Mode[]; primary: string; secondary: string }
export const PACK_DEFAULTS: Record<PackId, PackDefaults> = {
  health: { pack: "health", mood: "clean, calm, bright morning light, soft shadows, pale blues and greens, a pleasant everyday detail of care", motif: "rings", direction: "clean", bundled: "grotesk", modes: ["light", "brand", "light", "dark"], primary: "#0f766e", secondary: "#f59e0b" },
  food: { pack: "food", mood: "warm, appetising, low golden light, wood and linen, rich reds and ochres, real crumbs and steam", motif: "arch", direction: "editorial", bundled: "serif", modes: ["dark", "brand", "light"], primary: "#7c2d12", secondary: "#facc15" },
  trades: { pack: "trades", mood: "honest, hard daylight, worn metal and tools, strong shadows, steel blue and safety orange", motif: "stripes", direction: "bold", bundled: "poster", modes: ["brand", "dark", "light"], primary: "#1e3a8a", secondary: "#f97316" },
  retail: { pack: "retail", mood: "styled still life, soft window light, textured fabrics and paper, muted blush and sage with one bold colour", motif: "arch", direction: "editorial", bundled: "soft", modes: ["light", "brand", "dark"], primary: "#9d174d", secondary: "#14532d" },
  professional: { pack: "professional", mood: "composed, dark wood and leather, brass, cool window light, deep navy and burgundy, still and serious", motif: "grid", direction: "editorial", bundled: "serif", modes: ["dark", "light", "brand"], primary: "#1e293b", secondary: "#b45309" },
  fitness: { pack: "fitness", mood: "high contrast, hard gym light, chalk, steel and rubber, black with one neon colour, motion and effort", motif: "stripes", direction: "bold", bundled: "poster", modes: ["dark", "brand", "dark", "light"], primary: "#111111", secondary: "#a3e635" },
  beauty: { pack: "beauty", mood: "soft glow, petals and glass, powder pinks and cream, gentle diffused light", motif: "rings", direction: "editorial", bundled: "soft", modes: ["light", "brand", "light", "dark"], primary: "#be185d", secondary: "#7c3aed" },
  general: { pack: "general", mood: "natural light, one real everyday object shot close, honest colour", motif: "dots", direction: "clean", bundled: "grotesk", modes: ["light", "brand", "dark"], primary: "#1d4ed8", secondary: "#f59e0b" },
}

export function packFor(businessType: string | null | undefined): PackId {
  const t = (businessType ?? "").toLowerCase()
  if (/dent|clinic|doctor|medical|physio|chiro|optic|vet|pharma|health|therap|orthodon/.test(t)) return "health"
  if (/restaurant|caf[eé]|coffee|baker|bistro|pizza|bar\b|pub\b|catering|food|chef|deli|brewery|wine/.test(t)) return "food"
  if (/plumb|electric|hvac|heating|roof|contract|build|paint|clean|landscap|mov(er|ing)|garage|auto|mechanic|handyman|pest|locksmith|tow|construct/.test(t)) return "trades"
  if (/gym|fitness|crossfit|yoga|pilates|box|martial|train|sport|climb/.test(t)) return "fitness"
  if (/salon|spa\b|beauty|barber|nail|lash|skin|massage|hair|makeup|tattoo/.test(t)) return "beauty"
  if (/boutique|shop|store|retail|gift|jewel|fashion|cloth|florist|flower|candle|furniture|decor|book/.test(t)) return "retail"
  if (/law|attorney|legal|account|tax|consult|financ|insur|real estate|realtor|architect|agency|notary/.test(t)) return "professional"
  return "general"
}

export type DeriveInput = {
  name: string
  businessType: string
  brand?: { primary?: string | null; colors?: string[]; font?: string | null; fontSecondary?: string | null; logo?: string | null; logos?: { onDark?: string | null; onLight?: string | null } | null } | null
  voice?: { style?: string | null } | null
  stored?: Partial<StyleProfile> | null
}

const clean = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null)

/** The profile for a customer: brand data first, then the defaults of their kind of business, then what the owner changed by hand. */
export function deriveProfile(i: DeriveInput): StyleProfile {
  const pack = i.stored?.pack && (PACK_IDS as readonly string[]).includes(i.stored.pack) ? i.stored.pack : packFor(i.businessType)
  const d = PACK_DEFAULTS[pack]
  const cols = (i.brand?.colors ?? []).filter(isHex)
  const primary = isHex(i.brand?.primary) ? i.brand!.primary! : cols[0] ?? d.primary
  // The second colour: the brand's next colour that is really different, else a turn around the wheel from the first.
  const far = cols.find((c) => c.toLowerCase() !== primary.toLowerCase() && Math.abs(toHsl(c)[2] - toHsl(primary)[2]) + Math.abs(toHsl(c)[0] - toHsl(primary)[0]) / 360 > 0.18)
  const secondary = far ?? (cols.length ? fromHsl((toHsl(primary)[0] + 40) % 360, 0.72, 0.5) : d.secondary)
  const base: StyleProfile = {
    v: 1,
    name: i.name || "Your business",
    businessType: i.businessType,
    pack,
    colors: { primary, secondary, accent: secondary },
    font: { head: clean(i.brand?.font), body: clean(i.brand?.fontSecondary), bundled: d.bundled },
    logo: i.brand ? { main: i.brand.logo ?? null, onDark: i.brand.logos?.onDark ?? null, onLight: i.brand.logos?.onLight ?? null } : null,
    mood: d.mood,
    tone: clean(i.voice?.style) ?? "plain, warm, direct",
    motif: d.motif,
    direction: d.direction,
    modes: d.modes,
    prefer: [],
    avoid: [],
    edited: [],
  }
  const s = i.stored
  if (!s) return base
  const keep = new Set(s.edited ?? [])
  const out: StyleProfile = { ...base, edited: [...keep] }
  // What the owner chose by hand wins; what was derived is refreshed.
  if (keep.has("colors") && s.colors) out.colors = { primary: isHex(s.colors.primary) ? s.colors.primary : primary, secondary: isHex(s.colors.secondary) ? s.colors.secondary : secondary, accent: isHex(s.colors.accent) ? s.colors.accent : secondary }
  if (keep.has("font") && s.font) out.font = { ...base.font, ...s.font }
  if (keep.has("mood") && s.mood) out.mood = s.mood
  if (keep.has("tone") && s.tone) out.tone = s.tone
  if (keep.has("motif") && s.motif && (MOTIFS as readonly string[]).includes(s.motif)) out.motif = s.motif
  if (s.direction && (DIRECTIONS as readonly string[]).includes(s.direction)) out.direction = s.direction // the style the owner picked (directions.ts)
  if (keep.has("modes") && s.modes?.length) out.modes = s.modes.filter((m) => (MODES as readonly string[]).includes(m))
  out.prefer = (s.prefer ?? []).filter(isLayoutId)
  out.avoid = (s.avoid ?? []).filter(isLayoutId)
  return out
}

/** A patch from the owner (the editor): clean it and mark what they changed. */
export function applyEdit(p: StyleProfile, patch: Partial<Pick<StyleProfile, "colors" | "font" | "mood" | "tone" | "motif" | "direction" | "modes" | "prefer" | "avoid">>): StyleProfile {
  const out: StyleProfile = { ...p, edited: [...p.edited] }
  const mark = (k: string) => { if (!out.edited.includes(k)) out.edited.push(k) }
  if (patch.colors) {
    const c = patch.colors
    out.colors = { primary: isHex(c.primary) ? c.primary : p.colors.primary, secondary: isHex(c.secondary) ? c.secondary : p.colors.secondary, accent: isHex(c.accent) ? c.accent : p.colors.accent }
    mark("colors")
  }
  if (patch.font) { out.font = { head: clean(patch.font.head), body: clean(patch.font.body), bundled: p.font.bundled }; mark("font") }
  if (typeof patch.mood === "string" && patch.mood.trim()) { out.mood = patch.mood.trim().slice(0, 240); mark("mood") }
  if (typeof patch.tone === "string" && patch.tone.trim()) { out.tone = patch.tone.trim().slice(0, 120); mark("tone") }
  if (patch.motif && (MOTIFS as readonly string[]).includes(patch.motif)) { out.motif = patch.motif; mark("motif") }
  if (patch.direction && (DIRECTIONS as readonly string[]).includes(patch.direction)) out.direction = patch.direction
  if (patch.modes?.length) { out.modes = patch.modes.filter((m) => (MODES as readonly string[]).includes(m)); mark("modes") }
  if (patch.prefer) out.prefer = patch.prefer.filter(isLayoutId)
  if (patch.avoid) out.avoid = patch.avoid.filter(isLayoutId)
  return out
}

/** What the photo planner needs of the profile: the palette and the mood of the brand. */
export function photoBrief(p: StyleProfile): { palette: string; mood: string; tone: string } {
  const named = (c: string) => {
    const [h, s, l] = toHsl(c)
    if (s < 0.12) return l > 0.7 ? "off-white" : l < 0.25 ? "charcoal" : "grey"
    const hue = h < 15 || h >= 345 ? "red" : h < 40 ? "orange" : h < 65 ? "yellow" : h < 160 ? "green" : h < 200 ? "teal" : h < 255 ? "blue" : h < 300 ? "purple" : "pink"
    return `${l < 0.3 ? "deep " : l > 0.7 ? "pale " : ""}${hue}`
  }
  return { palette: `${named(p.colors.primary)} (main), ${named(p.colors.secondary)} (accent)`, mood: p.mood, tone: p.tone }
}

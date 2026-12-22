// The look of a post picture: one strong photo, and (often) a few words in one big display typeface,
// set straight on a calm part of the photo. No gradient, no accent bar, no logo tile, no drawings.
// The words only go where they can be read: every spot is measured (how busy the photo is there, and
// the contrast with the ink) in the size being drawn, so a crop for another platform finds its own
// place. When nothing is calm enough, the photo goes out without words, which beats covering it up.
// Also draws the last resort when there is no photo at all: the words on the brand's colour.
import path from "path"
import { readFile } from "fs/promises"
import opentype from "opentype.js"
import { Resvg } from "@resvg/resvg-js"
import jpeg from "jpeg-js"
import { contrast, mix, readable } from "@/lib/card-layouts"
import { OUT_PX, safeZone, type ImageFormat } from "@/lib/image-formats"
import { loadFonts } from "@/lib/social-card"

type Font = ReturnType<typeof opentype.parse>
type Glyph = ReturnType<Font["charToGlyph"]>

// ── Typefaces ────────────────────────────────────────────────────────────────
// One per brand, always the same one, so a feed looks like it belongs to somebody.
export const POST_FONTS = ["serif", "soft", "grotesk", "poster"] as const
export type PostFont = (typeof POST_FONTS)[number]
export const isPostFont = (v: unknown): v is PostFont => typeof v === "string" && (POST_FONTS as readonly string[]).includes(v)

type Face = { file: string; /** Biggest size on a 1080-wide picture. */ size: number; lead: number; track: number; upper?: boolean }
const FACE: Record<PostFont, Face> = {
  serif: { file: "instrument-serif-italic.ttf", size: 176, lead: 0.9, track: -0.02 },
  soft: { file: "fraunces-400.ttf", size: 158, lead: 0.94, track: -0.03 },
  grotesk: { file: "bricolage-800.ttf", size: 176, lead: 0.9, track: -0.035 },
  poster: { file: "anton-400.ttf", size: 236, lead: 1.04, track: -0.005, upper: true },
}

/** The typeface for a kind of business. */
export function fontFor(businessType: string | null | undefined): PostFont {
  const t = (businessType ?? "").toLowerCase()
  if (/flor|flower|salon|beauty|skin|lash|nail|spa\b|boutique|jewel|yoga|pilates|therap|counsel|gift|candle|fashion|cloth|baby|doula|massage|wellness/.test(t)) return "soft"
  if (/caf|coffee|baker|bakery|restaurant|bistro|wine|chef|cater|hotel|inn\b|wedding|event|photograph|interior|furniture|architect|law|attorney|real estate|realtor|galler|tea\b|winery|travel/.test(t)) return "serif"
  if (/auto|car\b|cars|garage|mechanic|detail|tire|tyre|gym|fitness|crossfit|boxing|martial|barber|construct|contractor|roof|mov(er|ing)|towing|tattoo|weld|landscap|concrete|excavat|motor|truck|sport|burger|bbq|pizza/.test(t)) return "poster"
  return "grotesk"
}

const loaded = new Map<PostFont, Promise<Font>>()
function face(name: PostFont): Promise<Font> {
  const hit = loaded.get(name)
  if (hit) return hit
  const p = readFile(path.join(process.cwd(), "scripts/assets/post-fonts", FACE[name].file)).then((b) => opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer))
  p.catch(() => loaded.delete(name))
  loaded.set(name, p)
  return p
}
const draws = (f: Font, t: string) => [...t].every((ch) => /\s/.test(ch) || f.charToGlyph(ch).index > 0)

/** The font that can draw these words: the brand's, else Inter Bold (more accents). Null = neither can. */
async function setFor(name: PostFont, words: string, custom?: { f: Font; m: Face } | null): Promise<{ f: Font; m: Face; text: string } | null> {
  const m = custom?.m ?? FACE[name]
  const text = m.upper ? words.toLocaleUpperCase() : words
  const f = custom?.f ?? (await face(name).catch(() => null))
  if (f && draws(f, text)) return { f, m, text }
  const inter = (await loadFonts()).bold
  return draws(inter, words) ? { f: inter, m: { file: "", size: 132, lead: 1, track: -0.045 }, text: words } : null
}

// ── Setting words ────────────────────────────────────────────────────────────
type Line = { d: string; x1: number; x2: number; y1: number; y2: number }
/** One line at 0,0 as a path plus the box its ink really fills. Kerned pairs, then tracking. */
function setLine(f: Font, text: string, size: number, track: number): Line {
  let d = "", cx = 0, prev: Glyph | null = null
  const b = { x1: Infinity, x2: -Infinity, y1: Infinity, y2: -Infinity }
  for (const ch of text) {
    const g = f.charToGlyph(ch)
    if (prev) cx += (f.getKerningValue(prev, g) * size) / f.unitsPerEm
    const p = g.getPath(cx, 0, size)
    d += p.toPathData(1)
    if (ch.trim()) {
      const q = p.getBoundingBox()
      b.x1 = Math.min(b.x1, q.x1); b.x2 = Math.max(b.x2, q.x2); b.y1 = Math.min(b.y1, q.y1); b.y2 = Math.max(b.y2, q.y2)
    }
    cx += ((g.advanceWidth ?? 0) * size) / f.unitsPerEm + track * size
    prev = g
  }
  return { d, ...b }
}

/** Every way to break the words into up to `max` lines, the most even ones first. */
function breaks(words: string[], max: number): string[][] {
  const out: string[][] = []
  const go = (i: number, lines: string[]) => {
    if (i === words.length) { out.push(lines); return }
    if (lines.length === max) return
    for (let j = i + 1; j <= words.length; j++) go(j, [...lines, words.slice(i, j).join(" ")])
  }
  go(0, [])
  return out
}

type Block = { lines: Line[]; w: number; h: number; lh: number; size: number }
/** The words as a block no wider than maxW and no taller than maxH at this size: the squarest fit. */
function setBlock(f: Font, m: Face, text: string, size: number, maxW: number, maxH: number): Block | null {
  const words = text.trim().split(/\s+/)
  let best: { b: Block; score: number } | null = null
  for (const ls of breaks(words.slice(0, 12), words.length > 6 ? 5 : 4)) {
    const lines = ls.map((l) => setLine(f, l, size, m.track))
    const w = Math.max(...lines.map((l) => l.x2 - l.x1)), lh = size * m.lead
    const h = (lines.length - 1) * lh + (lines[lines.length - 1].y2 - lines[0].y1)
    if (w > maxW || h > maxH) continue
    // Prefer a block with even lines; a single short word alone on the last line looks like a mistake.
    const widths = lines.map((l) => l.x2 - l.x1), avg = widths.reduce((a, x) => a + x, 0) / widths.length
    const uneven = widths.reduce((a, x) => a + Math.abs(x - avg), 0) / widths.length / avg
    const orphan = lines.length > 1 && ls[ls.length - 1].length <= 2 ? 0.5 : 0
    const score = uneven + orphan + Math.abs(Math.log(w / h / 1.35)) * 0.35
    if (!best || score < best.score) best = { b: { lines, w, h, lh, size }, score }
  }
  return best?.b ?? null
}

// ── Measuring the photo ──────────────────────────────────────────────────────
type Grid = { w: number; h: number; k: number; lum: Float32Array; edge: Float32Array; rgb: Uint8Array }
const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }

const cover = (photo: Buffer, x: number, y: number, w: number, h: number, id: string) =>
  `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${photo.toString("base64")}"/></g>`
const page = (W: number, H: number, inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${inner}</svg>`

/** The cropped photo on a small grid: brightness, how much it changes from cell to cell, and colour. */
function measure(photo: Buffer, W: number, H: number): Grid {
  const r = new Resvg(page(W, H, cover(photo, 0, 0, W, H, "m")), { fitTo: { mode: "width", value: Math.round(W / 6) }, background: "#222222" }).render()
  const n = r.width * r.height, px = r.pixels
  const lum = new Float32Array(n), edge = new Float32Array(n), rgb = new Uint8Array(n * 3), tone = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = px[i * 4], b = px[i * 4 + 1], c = px[i * 4 + 2]
    rgb.set([a, b, c], i * 3)
    lum[i] = 0.2126 * lin(a) + 0.7152 * lin(b) + 0.0722 * lin(c)
    tone[i] = 0.299 * a + 0.587 * b + 0.114 * c
  }
  for (let y = 1; y < r.height - 1; y++) for (let x = 1; x < r.width - 1; x++) {
    const i = y * r.width + x
    edge[i] = Math.abs(tone[i + 1] - tone[i - 1]) + Math.abs(tone[i + r.width] - tone[i - r.width])
  }
  return { w: r.width, h: r.height, k: r.width / W, lum, edge, rgb }
}

type Box = { x: number; y: number; w: number; h: number }
const lumOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) }

function median(g: Grid, x0: number, x1: number, y0: number, y1: number, c: number): number {
  const seen = new Uint32Array(256)
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) seen[g.rgb[(y * g.w + x) * 3 + c]]++
  const half = ((x1 - x0) * (y1 - y0)) / 2
  let sum = 0
  for (let v = 0; v < 256; v++) if ((sum += seen[v]) >= half) return v
  return 255
}

/** How a box of the photo reads: `busy` = average change, `hard` = share of sharp outlines, `weak` = share of it where this ink has too little contrast, `other` = share in a clearly different colour from the rest: the subject reaching in. */
function read(g: Grid, b: Box, ink: string, shade = 0): { busy: number; weak: number; hard: number; other: number; rgb: string } {
  const x0 = Math.max(0, Math.floor(b.x * g.k)), x1 = Math.min(g.w, Math.ceil((b.x + b.w) * g.k))
  const y0 = Math.max(0, Math.floor(b.y * g.k)), y1 = Math.min(g.h, Math.ceil((b.y + b.h) * g.k))
  const L = lumOf(ink)
  let n = 0, busy = 0, weak = 0, hard = 0
  const s = [0, 0, 0]
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * g.w + x
    // A shade of black at `shade` over the photo dims the light it gives off by about this much.
    const l = g.lum[i] * (1 - shade) ** 2.2
    n++
    busy += Math.min(g.edge[i], 90) * (1 - shade)
    if (g.edge[i] * (1 - shade) > 42) hard++
    if ((Math.max(l, L) + 0.05) / (Math.min(l, L) + 0.05) < 3.2) weak++
    s[0] += g.rgb[i * 3]; s[1] += g.rgb[i * 3 + 1]; s[2] += g.rgb[i * 3 + 2]
  }
  if (!n) return { busy: 99, weak: 1, hard: 1, other: 1, rgb: "#222222" }
  const mid = [0, 1, 2].map((c) => median(g, x0, x1, y0, y1, c))
  let other = 0
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * g.w + x) * 3
    if (Math.hypot(g.rgb[i] - mid[0], g.rgb[i + 1] - mid[1], g.rgb[i + 2] - mid[2]) > 85) other++
  }
  return { busy: busy / n, weak: weak / n, hard: hard / n, other: other / n, rgb: `#${s.map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("")}` }
}

// ── Placing the words ────────────────────────────────────────────────────────
export const SPOTS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const
export type Spot = (typeof SPOTS)[number]
export const isSpot = (v: unknown): v is Spot => typeof v === "string" && (SPOTS as readonly string[]).includes(v)
const LIGHT = "#fff8ee", DARK = "#15120f"
const BUSY_MAX = 13, WEAK_MAX = 0.03
// A sharp outline under the words means they sit across the subject, which always looks like a mistake.
const HARD_MAX = 0.014
// Smaller words clear of the subject beat bigger ones that touch it; only then is a light touch allowed.
const OTHER_MAX = 0.001

type Placed = { block: Block; x: number; y: number; right: boolean; ink: string; shade: number; spot: Spot; under: string }

function place(g: Grid, W: number, H: number, safe: { top: number; bottom: number }, set: { f: Font; m: Face; text: string }, want: { spot: Spot; ink: string | null }): Placed | null {
  const wide = W > H * 1.2
  // Sizes are for a 1080-wide picture; a wide one is judged by its height.
  const k = wide ? H / 900 : W / 1080
  const M = 96 * (wide ? H / 1080 : W / 1080)
  const maxW = wide ? W * 0.62 : W - M * 2
  const maxH = (H - safe.top - safe.bottom) * 0.46
  const spots: Spot[] = [want.spot, ...SPOTS.filter((s) => s !== want.spot)]
  const inks = [...new Set([want.ink, LIGHT, DARK].filter((c): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c)))]
  for (const [shade, clear] of [[0, OTHER_MAX], [0, 1], [0.34, 1]]) {
    for (const scale of [1, 0.88, 0.77, 0.67, 0.58, 0.5]) {
      const block = setBlock(set.f, set.m, set.text, Math.round(set.m.size * k * scale), maxW, maxH)
      if (!block) continue
      for (const spot of spots) {
        const right = spot.endsWith("right"), top = spot.startsWith("top")
        const x = right ? W - M - block.w : M
        const y = top ? Math.max(M, safe.top + 20 * k) : H - Math.max(M, safe.bottom + 20 * k) - block.h
        // Room to breathe: words that brush the subject look like a mistake.
        const pad = 32 * k
        const box = { x: x - pad, y: y - pad, w: block.w + pad * 2, h: block.h + pad * 2 }
        for (const ink of shade ? [LIGHT] : inks) {
          const r = read(g, box, ink, shade)
          if (r.busy <= BUSY_MAX && r.weak <= WEAK_MAX && r.hard <= HARD_MAX && r.other <= clear) return { block, x, y, right, ink, shade, spot, under: r.rgb }
        }
      }
    }
  }
  return null
}

function drawBlock(b: Block, x: number, y: number, right: boolean, ink: string): string {
  return b.lines.map((l, i) => {
    const dx = right ? x + b.w - l.x2 : x - l.x1
    const dy = y - b.lines[0].y1 + i * b.lh
    return `<path transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})" d="${l.d}" fill="${ink}"/>`
  }).join("")
}

const toJpeg = (svg: string, W: number, bg = "#222222") => {
  const r = new Resvg(svg, { fitTo: { mode: "width", value: W }, background: bg }).render()
  return Buffer.from(jpeg.encode({ data: Buffer.from(r.pixels), width: r.width, height: r.height }, 90).data)
}

export type PhotoPostInput = {
  /** A clean JPEG (photo-render.ts normalizePhoto). */
  photo: Buffer
  /** The photo's own size: a tall photo in a wide picture sits beside the words instead of under them. */
  px?: { w: number; h: number }
  /** What's written on it. Empty = the photo alone. */
  words?: string | null
  font: PostFont
  /** Where the art director wants the words, and in what colour; both are only wishes. */
  spot?: Spot | null
  ink?: string | null
  size?: ImageFormat
  dims?: { w: number; h: number }
}
export type PhotoPost = { jpeg: Buffer; /** False when no part of the photo was calm enough. */ worded: boolean; spot: Spot | null; ink: string | null }

/** The photo filling the picture, with the words where they can be read. */
export async function renderPhotoPost(input: PhotoPostInput): Promise<PhotoPost> {
  const { w: W, h: H } = input.dims ?? OUT_PX[input.size ?? "portrait"]
  const safe = input.dims ? { top: 0, bottom: 0 } : safeZone(input.size ?? "portrait")
  const words = (input.words ?? "").trim().replace(/\s+/g, " ").slice(0, 90)
  const plain = () => ({ jpeg: toJpeg(page(W, H, cover(input.photo, 0, 0, W, H, "p")), W), worded: false, spot: null, ink: null })
  const set = words ? await setFor(input.font, words) : null
  if (!set) return plain()
  const want = { spot: input.spot ?? "top-left", ink: input.ink ?? null }

  if (W > H * 1.2 && input.px && input.px.h > input.px.w * 1.05) {
    // A tall photo would lose most of itself in a wide crop: keep it whole on one side and set the
    // words on the colour it has behind them.
    const tall = OUT_PX.portrait
    const p = place(measure(input.photo, tall.w, tall.h), tall.w, tall.h, { top: 0, bottom: 0 }, set, want)
    const pw = Math.round(Math.min(W * 0.52, (H * input.px.w) / input.px.h * 1.2)), M = 96 * (H / 1080)
    const bg = p ? mix(p.under, "#000000", p.shade) : null
    const ink = bg && p ? (contrast(p.ink, bg) >= 4.5 ? p.ink : readable(bg)) : null
    if (bg && ink) {
      for (const scale of [1, 0.88, 0.77, 0.67, 0.58, 0.5]) {
        const b = setBlock(set.f, set.m, set.text, Math.round(set.m.size * (H / 860) * scale), W - pw - M * 2, H - M * 2)
        if (!b) continue
        return { jpeg: toJpeg(page(W, H, `<rect width="${W}" height="${H}" fill="${bg}"/>${cover(input.photo, W - pw, 0, pw, H, "p")}${drawBlock(b, M, H - M - b.h, false, ink)}`), W), worded: true, spot: "bottom-left", ink }
      }
    }
    return plain()
  }

  const p = place(measure(input.photo, W, H), W, H, safe, set, want)
  if (!p) return plain()
  // Only when the photo needs it: a soft shadow that fades out well past the words, never a band.
  const soft = p.shade
    ? `<defs><radialGradient id="s" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#000" stop-opacity="${p.shade + 0.08}"/><stop offset="0.55" stop-color="#000" stop-opacity="${p.shade}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><ellipse cx="${p.x + p.block.w / 2}" cy="${p.y + p.block.h / 2}" rx="${p.block.w * 1.25}" ry="${p.block.h * 1.5}" fill="url(#s)"/>`
    : ""
  return { jpeg: toJpeg(page(W, H, cover(input.photo, 0, 0, W, H, "p") + soft + drawBlock(p.block, p.x, p.y, p.right, p.ink)), W), worded: true, spot: p.spot, ink: p.ink }
}

/** Words on the brand's colour: a customer's own words, or when there is no photo to use. Null = no font can draw them. */
export async function renderWordsPost(input: { words: string; font: PostFont; bg: string; size?: ImageFormat; dims?: { w: number; h: number } }): Promise<Buffer | null> {
  const { w: W, h: H } = input.dims ?? OUT_PX[input.size ?? "portrait"]
  const safe = input.dims ? { top: 0, bottom: 0 } : safeZone(input.size ?? "portrait")
  const words = input.words.trim().replace(/\s+/g, " ").slice(0, 160)
  const set = words ? await setFor(input.font, words) : null
  if (!set) return null
  const bg = /^#[0-9a-f]{6}$/i.test(input.bg) ? input.bg : DARK
  const ink = contrast(LIGHT, bg) >= 4.5 ? LIGHT : contrast(DARK, bg) >= 4.5 ? DARK : readable(bg)
  const wide = W > H * 1.2, k = wide ? H / 900 : W / 1080, M = 96 * (wide ? H / 1080 : W / 1080)
  const top = Math.max(M, safe.top + 20), maxH = H - top - Math.max(M, safe.bottom + 20)
  for (let scale = 1.15; scale > 0.28; scale -= 0.07) {
    const size = Math.round(set.m.size * k * scale)
    const b = words.split(" ").length <= 12 ? setBlock(set.f, set.m, set.text, size, W - M * 2, maxH) : flow(set, size, W - M * 2, maxH)
    if (b) return toJpeg(page(W, H, `<rect width="${W}" height="${H}" fill="${bg}"/>${drawBlock(b, M, top, false, ink)}`), W, bg)
  }
  return null
}

/** Longer text (a review): plain line filling. */
function flow(set: { f: Font; m: Face; text: string }, size: number, maxW: number, maxH: number): Block | null {
  const lines: string[] = []
  for (const w of set.text.split(" ")) {
    const t = lines.length ? `${lines[lines.length - 1]} ${w}` : w
    const l = setLine(set.f, t, size, set.m.track)
    if (lines.length && l.x2 - l.x1 <= maxW) lines[lines.length - 1] = t
    else lines.push(w)
  }
  const ls = lines.map((l) => setLine(set.f, l, size, set.m.track)), lh = size * Math.max(set.m.lead, 1)
  const w = Math.max(...ls.map((l) => l.x2 - l.x1)), h = (ls.length - 1) * lh + (ls[ls.length - 1].y2 - ls[0].y1)
  return w <= maxW && h <= maxH ? { lines: ls, w, h, lh, size } : null
}

// Used by the layout library (lib/image-style/): the same measuring and setting, one place.
export { setFor, setBlock, setLine, drawBlock, toJpeg, page, cover, measure, read, place, face, FACE, flow, breaks }
export type { Font, Face, Block, Line, Grid }

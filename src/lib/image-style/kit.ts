// Drawing helpers shared by every layout: the canvas context, balanced headline setting, body
// paragraphs, the logo/name footer and the brand motifs. SVG text is always drawn as paths.
import { contrast, mix, readable } from "@/lib/card-layouts"
import { flow, setBlock, setLine, type Block, type Face, type Font } from "@/lib/photo-type"
import { loadFonts, logoData, pathFor, textWidth, wrap } from "@/lib/social-card"
import type { SafeBox } from "@/lib/image-formats"
import type { Head } from "./fonts"
import type { Motif, Palette, StyleProfile } from "./profile"

export type Logo = { uri: string; w: number; h: number; light: boolean }
export type Content = {
  headline: string
  sub?: string | null
  items?: string[] | null
  stat?: { value: string; label?: string } | null
  /** The number was pulled out of the headline, not given: a weaker reason to use the big-number layout. */
  statDerived?: boolean
  quote?: { text: string; who?: string | null } | null
  before?: { label?: string; text: string } | null
  after?: { label?: string; text: string } | null
  offer?: { big: string; small?: string | null } | null
  cta?: string | null
  index?: { n: number; of: number } | null
  /** Stop-scroll patterns (lib/creative/hooks.ts PATTERNS). swap = a belief crossed out above the headline. */
  swap?: { wrong: string } | null
  /** The headline shown as a phone notification with this label ("Missed call"). */
  notice?: { from: string } | null
  /** The headline stops before its last word; a blank is drawn after it. */
  blank?: boolean
  /** The headline is something customers say out loud: drawn as speech, never as a review (no stars, no name). */
  said?: boolean
  /** The owner's real photo, or a made one (never with people), already cleaned. */
  photo?: Buffer | null
}
export type Metrics = { headSize: number; bodySize: number; textShare: number; usedPhoto: boolean; empty: number; /** The smallest text drawn, in px at this size. */ minText: number; /** The emptiest text box: the share of its height with nothing in it (0 = hugs its text). */ boxSlack: number; /** Heights of the text boxes drawn, top to bottom. */ boxes: number[] }
export type Ctx = {
  W: number
  H: number
  /** Scale against the 1080 master. */
  k: number
  /** The 96px margin at this scale. */
  M: number
  /** Where text may go (the paid vertical zone, the organic story zone, or the margins). */
  box: SafeBox
  wide: boolean
  p: StyleProfile
  pal: Palette
  head: Head
  inter: { regular: Font; bold: Font }
  logos: { main: Logo | null; onDark: Logo | null; onLight: Logo | null }
  c: Content
  /** 0..1, picks between the variants inside one layout (footer, motif placement). */
  seed: number
  m: Metrics
  id: string
}

export const newMetrics = (): Metrics => ({ headSize: 0, bodySize: 0, textShare: 0, usedPhoto: false, empty: 0, minText: 0, boxSlack: 0, boxes: [] })
let ids = 0
export const uid = (p: string) => `${p}${++ids}`

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// ── Setting headlines ────────────────────────────────────────────────────────
export type Place = { svg: string; x: number; y: number; w: number; h: number; size: number }
type HeadOpts = { x: number; y: number; w: number; h: number; ink: string; align?: "left" | "center" | "right"; valign?: "top" | "middle" | "bottom"; min?: number; max?: number; text?: string; face?: { f: Font; m: Face } }

/** The headline at the biggest size that fits the region, with even lines. Null when it can't reach the minimum size (72px at 1080). */
export function setHead(ctx: Ctx, o: HeadOpts): Place | null {
  const face = o.face ?? ctx.head
  const raw = (o.text ?? ctx.c.headline).trim().replace(/\s+/g, " ")
  const text = face.m.upper ? raw.toLocaleUpperCase() : raw
  const min = (o.min ?? 72) * ctx.k
  const top = Math.min(o.max ?? 140, face.m.size * 0.85) * ctx.k
  for (let size = Math.round(top); size >= Math.floor(min); size -= 4) {
    const b = text.split(" ").length <= 12 ? setBlock(face.f, face.m, text, size, o.w, o.h) : flow({ f: face.f, m: face.m, text }, size, o.w, o.h)
    if (!b) continue
    if (b.w * b.h > ctx.W * ctx.H * 0.3) continue // text area stays under 30% of the picture (guide 11 §4)
    ctx.m.headSize = ctx.m.headSize ? Math.min(ctx.m.headSize, size) : size
    ctx.m.textShare += (b.w * b.h) / (ctx.W * ctx.H)
    return { ...draw(b, o), size }
  }
  return null
}

function draw(b: Block, o: HeadOpts): { svg: string; x: number; y: number; w: number; h: number } {
  const align = o.align ?? "left", valign = o.valign ?? "top"
  const x = align === "left" ? o.x : align === "center" ? o.x + (o.w - b.w) / 2 : o.x + o.w - b.w
  const y = valign === "top" ? o.y : valign === "middle" ? o.y + (o.h - b.h) / 2 : o.y + o.h - b.h
  const svg = b.lines.map((l, i) => {
    const lw = l.x2 - l.x1
    const lx = align === "left" ? x : align === "center" ? x + (b.w - lw) / 2 : x + b.w - lw
    return `<path transform="translate(${(lx - l.x1).toFixed(1)} ${(y - b.lines[0].y1 + i * b.lh).toFixed(1)})" d="${l.d}" fill="${o.ink}"/>`
  }).join("")
  return { svg, x, y, w: b.w, h: b.h }
}

/** One line in the headline face (a number, a label), shrunk to fit the width. */
export function setOne(ctx: Ctx, text: string, o: { x: number; y: number; w: number; size: number; min?: number; ink: string; align?: "left" | "center" | "right"; face?: { f: Font; m: Face } }): Place | null {
  const face = o.face ?? ctx.head
  const t = face.m.upper ? text.toLocaleUpperCase() : text
  for (let size = Math.round(o.size); size >= (o.min ?? 40) * ctx.k; size -= 4) {
    const l = setLine(face.f, t, size, face.m.track)
    const w = l.x2 - l.x1
    if (w > o.w) continue
    const x = o.align === "center" ? o.x + (o.w - w) / 2 : o.align === "right" ? o.x + o.w - w : o.x
    return { svg: `<path transform="translate(${(x - l.x1).toFixed(1)} ${(o.y - l.y1).toFixed(1)})" d="${l.d}" fill="${o.ink}"/>`, x, y: o.y, w, h: l.y2 - l.y1, size }
  }
  return null
}

// ── Body text (Inter) ────────────────────────────────────────────────────────
export function para(ctx: Ctx, text: string, o: { x: number; y: number; w: number; size: number; ink: string; bold?: boolean; align?: "left" | "center"; maxLines?: number; lead?: number; min?: number }): { svg: string; h: number; w: number; size: number } | null {
  const f = o.bold ? ctx.inter.bold : ctx.inter.regular
  const lead = o.lead ?? 1.28
  for (let size = Math.round(o.size); size >= Math.max(1, (o.min ?? 36) * ctx.k); size -= 2) {
    const lines = wrap(f, text, size, o.w)
    if (o.maxLines && lines.length > o.maxLines) continue
    const widest = Math.max(...lines.map((l) => textWidth(f, l, size, -0.03)))
    if (widest > o.w + 1) continue
    const svg = lines.map((l, i) => {
      const lw = textWidth(f, l, size, -0.03)
      const x = o.align === "center" ? o.x + (o.w - lw) / 2 : o.x
      return pathFor(f, l, x, o.y + size * 0.92 + i * size * lead, size, o.ink, -0.03)
    }).join("")
    ctx.m.bodySize = ctx.m.bodySize ? Math.min(ctx.m.bodySize, size) : size
    ctx.m.minText = ctx.m.minText ? Math.min(ctx.m.minText, size) : size
    return { svg, h: size * 0.92 + (lines.length - 1) * size * lead + size * 0.22, w: widest, size }
  }
  return null
}

// ── Backgrounds, motifs, edge ────────────────────────────────────────────────
export function background(ctx: Ctx, color: string): string {
  const e = ctx.pal.edge
  return `<rect width="${ctx.W}" height="${ctx.H}" fill="${color}"/>${e ? `<rect x="1.5" y="1.5" width="${ctx.W - 3}" height="${ctx.H - 3}" fill="none" stroke="${e}" stroke-width="3"/>` : ""}`
}

/** A quiet pattern in the brand's motif. `tone` is a colour only a little different from the page. */
export function motif(ctx: Ctx, kind: Motif, r: { x: number; y: number; w: number; h: number }, tone: string, from: "tl" | "tr" | "bl" | "br" = "br"): string {
  const id = uid("m"), k = ctx.k
  const clip = `<clipPath id="${id}"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/></clipPath>`
  const ox = from.endsWith("r") ? r.x + r.w : r.x, oy = from.startsWith("b") ? r.y + r.h : r.y
  let g = ""
  if (kind === "dots") { const s = 44 * k; for (let y = r.y + s / 2; y < r.y + r.h; y += s) for (let x = r.x + s / 2; x < r.x + r.w; x += s) g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(5 * k).toFixed(1)}" fill="${tone}"/>` }
  else if (kind === "stripes") { const s = 36 * k; for (let d = -r.h; d < r.w + r.h; d += s) g += `<line x1="${r.x + d}" y1="${r.y + r.h}" x2="${r.x + d + r.h}" y2="${r.y}" stroke="${tone}" stroke-width="${(12 * k).toFixed(1)}"/>` }
  else if (kind === "grid") { const s = 60 * k; for (let x = r.x; x <= r.x + r.w; x += s) g += `<line x1="${x}" y1="${r.y}" x2="${x}" y2="${r.y + r.h}" stroke="${tone}" stroke-width="${2 * k}"/>`; for (let y = r.y; y <= r.y + r.h; y += s) g += `<line x1="${r.x}" y1="${y}" x2="${r.x + r.w}" y2="${y}" stroke="${tone}" stroke-width="${2 * k}"/>` }
  else if (kind === "rings") { for (let i = 1; i <= 7; i++) g += `<circle cx="${ox}" cy="${oy}" r="${(i * 62 * k).toFixed(1)}" fill="none" stroke="${tone}" stroke-width="${(10 * k).toFixed(1)}"/>` }
  else if (kind === "arch") { for (let i = 1; i <= 5; i++) { const w = i * 90 * k; g += `<path d="M${ox - w} ${oy} v${-w} a${w} ${w} 0 0 1 ${2 * w} 0 v${w} z" fill="none" stroke="${tone}" stroke-width="${(10 * k).toFixed(1)}"/>` } }
  else if (kind === "corner") { g += `<circle cx="${ox}" cy="${oy}" r="${(360 * k).toFixed(1)}" fill="${tone}"/>` }
  return kind === "none" ? "" : `${clip}<g clip-path="url(#${id})">${g}</g>`
}
export const tone = (ctx: Ctx, bg: string, amount = 0.09) => mix(bg, readable(bg), amount)

// ── Photos and shapes ────────────────────────────────────────────────────────
export function photoIn(ctx: Ctx, photo: Buffer, r: { x: number; y: number; w: number; h: number }, shape: "rect" | "arch" | "circle" = "rect"): string {
  const id = uid("p")
  const d = shape === "arch" ? `<path d="M${r.x} ${r.y + r.h} V${r.y + r.w / 2} a${r.w / 2} ${r.w / 2} 0 0 1 ${r.w} 0 V${r.y + r.h} z"/>` : shape === "circle" ? `<circle cx="${r.x + r.w / 2}" cy="${r.y + r.h / 2}" r="${Math.min(r.w, r.h) / 2}"/>` : `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`
  ctx.m.usedPhoto = true
  return `<clipPath id="${id}">${d}</clipPath><g clip-path="url(#${id})"><image x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${photo.toString("base64")}"/></g>`
}

/** What stands in for a photo: the brand's own panel with a big initial. Never a stock picture, never empty. */
export function artPanel(ctx: Ctx, r: { x: number; y: number; w: number; h: number }, shape: "rect" | "arch" = "rect"): string {
  const fill = ctx.pal.mode === "brand" ? mix(ctx.p.colors.primary, "#000000", 0.18) : ctx.pal.surface
  const ink = readable(fill)
  const id = uid("a")
  const clip = shape === "arch" ? `<path d="M${r.x} ${r.y + r.h} V${r.y + r.w / 2} a${r.w / 2} ${r.w / 2} 0 0 1 ${r.w} 0 V${r.y + r.h} z"/>` : `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`
  const initial = (ctx.p.name.trim()[0] ?? "A").toLocaleUpperCase()
  const big = setOne(ctx, initial, { x: r.x, y: r.y + r.h * 0.5 - Math.min(r.w, r.h) * 0.3, w: r.w, size: Math.min(r.w, r.h) * 0.7, min: 40, ink: mix(fill, ink, 0.2), align: "center" })
  return `<clipPath id="${id}">${clip}</clipPath><g clip-path="url(#${id})"><rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fill}"/>${motif(ctx, ctx.p.motif === "none" ? "dots" : ctx.p.motif, r, mix(fill, ink, 0.1), "tr")}${big?.svg ?? ""}</g>`
}

// ── Footer: logo or business name on every image ────────────────────────────
export const FOOT = 64
export type FooterOpts = { bg: string; align?: "left" | "center" | "right"; ink?: string; x?: number; w?: number; y?: number }
/** The logo (the version that suits this background) or the business name, 56–72px tall at the bottom margin. */
export function footer(ctx: Ctx, o: FooterOpts): { svg: string; top: number } {
  const h = FOOT * ctx.k
  const cy = (o.y ?? ctx.box.y1 - h / 2)
  const x0 = o.x ?? ctx.box.x0, w = o.w ?? ctx.box.x1 - ctx.box.x0
  const dark = contrast("#000000", o.bg) < contrast("#ffffff", o.bg) // a dark background
  const logo = (dark ? ctx.logos.onDark : ctx.logos.onLight) ?? ctx.logos.main
  let svg = "", used = 0
  if (logo) {
    const lh = h, lw = Math.min(w * 0.5, (logo.w / logo.h) * lh)
    used = lw
    const x = o.align === "center" ? x0 + (w - lw) / 2 : o.align === "right" ? x0 + w - lw : x0
    // A logo that would vanish on this background gets a plain tile behind it.
    const vanishes = (dark && !logo.light && !ctx.logos.onDark) || (!dark && logo.light && !ctx.logos.onLight)
    if (vanishes) svg += `<rect x="${x - 14 * ctx.k}" y="${cy - lh / 2 - 10 * ctx.k}" width="${lw + 28 * ctx.k}" height="${lh + 20 * ctx.k}" rx="${14 * ctx.k}" fill="${logo.light ? "#111111" : "#ffffff"}"/>`
    svg += `<image x="${x}" y="${cy - lh / 2}" width="${lw}" height="${lh}" preserveAspectRatio="xMidYMid meet" href="${logo.uri}"/>`
  } else {
    const ink = o.ink ?? (contrast(ctx.pal.muted, o.bg) >= 4.5 ? ctx.pal.muted : readable(o.bg))
    const name = ctx.p.name.trim().slice(0, 36)
    const face = { f: ctx.head.f, m: ctx.head.m }
    const nm = setOne(ctx, name, { x: x0, y: cy - h * 0.34, w, size: h * 0.78, min: 32, ink, align: o.align ?? "left", face })
    if (nm) { svg = nm.svg.replace(/translate\(([-\d.]+) ([-\d.]+)\)/, (_m, a, b) => `translate(${a} ${(parseFloat(b) + (cy - (nm.y + nm.h / 2))).toFixed(1)})`); used = nm.w }
  }
  void used
  return { svg, top: cy - h / 2 }
}

// ── Small shapes ─────────────────────────────────────────────────────────────
export function pill(ctx: Ctx, text: string, o: { x: number; y: number; fill: string; ink?: string; size?: number; align?: "left" | "right" | "center"; w?: number }): { svg: string; w: number; h: number } {
  const size = (o.size ?? 40) * ctx.k, f = ctx.inter.bold
  const tw = textWidth(f, text, size, -0.01), padX = size * 0.9, h = size * 2
  const w = tw + padX * 2
  const x = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x
  const ink = o.ink ?? readable(o.fill)
  return { svg: `<rect x="${x}" y="${o.y}" width="${w}" height="${h}" rx="${h / 2}" fill="${o.fill}"/>${pathFor(f, text, x + padX, o.y + h / 2 + size * 0.33, size, ink, -0.01)}`, w, h }
}
export const star = (cx: number, cy: number, r: number, fill: string) => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}` }).join(" ")
  return `<polygon points="${pts}" fill="${fill}"/>`
}
export const check = (cx: number, cy: number, r: number, fill: string, ink: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/><path d="M${cx - r * 0.42} ${cy + r * 0.02} L${cx - r * 0.1} ${cy + r * 0.34} L${cx + r * 0.46} ${cy - r * 0.3}" fill="none" stroke="${ink}" stroke-width="${r * 0.22}" stroke-linecap="round" stroke-linejoin="round"/>`
export const arrow = (x: number, y: number, len: number, w: number, stroke: string) => `<path d="M${x} ${y} H${x + len} M${x + len - len * 0.28} ${y - len * 0.28} L${x + len} ${y} L${x + len - len * 0.28} ${y + len * 0.28}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`

export async function loadInter() { return loadFonts() }
export async function loadLogos(p: StyleProfile) {
  const [main, onDark, onLight] = await Promise.all([logoData(p.logo?.main ?? null), logoData(p.logo?.onDark ?? null), logoData(p.logo?.onLight ?? null)])
  return { main, onDark, onLight }
}

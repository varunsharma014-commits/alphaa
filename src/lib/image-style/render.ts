// Draws one post image (or one ad size) from a style profile: pick a layout, draw it in the
// brand's palette and typeface, check the finished picture, and redraw once in another layout if it fails.
import { toJpeg } from "@/lib/photo-type"
import { AD_SIZES, storyOrganicBox, verticalAdBox, type AdSize, type ImageFormat, type SafeBox } from "@/lib/image-formats"
import { lookAtFinished, checkPixels, type Flaw, type Verdict } from "./critique"
import { headFace } from "./fonts"
import { loadInter, loadLogos, newMetrics, type Content, type Ctx, type Metrics } from "./kit"
import { LAYOUTS } from "./layouts"
import { FROM_WRITER, modeFor, rank, type Stats } from "./packs"
import { paletteFor, type LayoutId, type StyleProfile } from "./profile"

export type Target = { W: number; H: number; box: SafeBox; wide: boolean; k: number }

/** Canvas, text box and scale for each size. Margins are 96px at 1080 wide (guide 11). */
export function targetFor(size: ImageFormat | AdSize | "storyAd"): Target {
  const dims = size === "storyAd" ? AD_SIZES.story : size === "landscape" ? AD_SIZES.landscape : size === "wide" ? { w: 1920, h: 1080 } : size === "link" ? { w: 1920, h: 1080 } : size === "story" ? AD_SIZES.story : size === "square" ? AD_SIZES.square : AD_SIZES.portrait
  const { w: W, h: H } = dims
  const wide = W > H
  const k = wide ? H / 1080 : W / 1080
  const M = Math.round(96 * k)
  let box: SafeBox = { x0: M, x1: W - M, y0: M, y1: H - M }
  if (size === "story") { const o = storyOrganicBox(W, H); box = { x0: M, x1: W - M, y0: o.y0, y1: o.y1 } }
  if (size === "storyAd") { const a = verticalAdBox(W, H); box = { x0: Math.max(M, a.x0), x1: Math.min(W - M, a.x1), y0: a.y0, y1: a.y1 } }
  return { W, H, box, wide, k }
}

export type RenderIn = {
  profile: StyleProfile
  content: Content
  size: ImageFormat | AdSize | "storyAd"
  /** Layouts used lately, newest first. */
  recent?: (string | null | undefined)[]
  stats?: Stats
  /** The writer's visual.layout, if any. */
  writer?: string | null
  /** Draw exactly this one (an ad set uses one layout in every size). */
  force?: LayoutId | null
  /** Skip the Claude look (the pixel checks always run). */
  look?: boolean
  /** How many images this brand has made: sets light/dark rotation. */
  count?: number
  mode?: "light" | "dark" | "brand"
}
export type Rendered = { jpeg: Buffer; layout: LayoutId; mode: string; verdict: Verdict; retried: boolean; m: Metrics }

/** Layout gates every picture passes: no text under 20px at 1080 wide, no text box with a void in it. */
export const MIN_TEXT_PX = 20, MAX_BOX_SLACK = 0.12
export function layoutFlaws(m: Metrics, k: number): Flaw[] {
  const out: Flaw[] = []
  if (m.minText && m.minText < MIN_TEXT_PX * k - 0.01) out.push("small_type")
  if (m.boxSlack > MAX_BOX_SLACK) out.push("empty_half")
  return out
}

/** The headline's number, as a big-number layout wants it ("Booked within 2 hours" -> 2 hours). */
export function withStat(c: Content): Content {
  if (c.stat || c.index || c.items?.length || c.quote || c.offer || c.before || c.swap || c.notice || c.blank || c.said) return c
  const m = c.headline.match(/(?:[$€£]\s?)?\d[\d,.]*\s?(?:%|\+|k\b|x\b|min(?:ute)?s?\b|hrs?\b|hours?\b|days?\b|weeks?\b|years?\b)?|24\/7/i)
  if (!m) return c
  const value = m[0].trim()
  return { ...c, statDerived: true, stat: { value } }
}

async function drawOne(i: RenderIn, layout: LayoutId, mode: "light" | "dark" | "brand") {
  const t = targetFor(i.size)
  const [head, inter, logos] = await Promise.all([headFace(i.profile), loadInter(), loadLogos(i.profile)])
  const ctx: Ctx = { W: t.W, H: t.H, k: t.k, M: Math.round(96 * t.k), box: t.box, wide: t.wide, p: i.profile, pal: paletteFor(i.profile, mode), head, inter, logos, c: i.content, seed: ((i.count ?? 0) * 0.37) % 1, m: newMetrics(), id: layout }
  const inner = LAYOUTS[layout].draw(ctx)
  if (!inner) return null
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${t.W}" height="${t.H}" viewBox="0 0 ${t.W} ${t.H}">${inner}</svg>`
  const buf = toJpeg(svg, t.W, ctx.pal.base)
  return { buf, m: ctx.m }
}

export async function renderStyled(i: RenderIn): Promise<Rendered | null> {
  const content = withStat(i.content)
  const t = targetFor(i.size)
  const order = i.force ? [i.force] : rank({ profile: i.profile, content, hasPhoto: !!content.photo, wide: t.wide, recent: i.recent ?? [], stats: i.stats, wanted: i.writer ? FROM_WRITER[i.writer] ?? null : null })
  const mode = i.mode ?? modeFor(i.profile, i.count ?? i.recent?.length ?? 0)
  const j = { ...i, content }
  let best: Rendered | null = null, rendered = 0
  for (const layout of order) {
    if (rendered >= 2) break
    const mt = LAYOUTS[layout]
    if (t.wide && !mt.wide) continue
    const made = await drawOne(j, layout, mode).catch((err) => { console.error("[image-style] draw", layout, err instanceof Error ? err.message : err); return null })
    if (!made) continue // didn't fit this layout: try the next without using the retry
    rendered++
    const gate = layoutFlaws(made.m, t.k)
    const px0 = checkPixels(made.buf, made.m)
    const px: Verdict = gate.length ? { ...px0, ok: false, flaws: [...px0.flaws, ...gate] } : px0
    const eye = px.ok && i.look !== false ? await lookAtFinished(made.buf, { name: i.profile.name, kind: i.profile.businessType, mood: i.profile.mood }) : null
    const verdict: Verdict = eye && !eye.ok ? eye : px
    const out: Rendered = { jpeg: made.buf, layout, mode, verdict, retried: rendered > 1, m: made.m }
    if (verdict.ok) return out
    if (!best || (best.verdict.flaws.length > verdict.flaws.length)) best = out
  }
  return best
}

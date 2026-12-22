// Draws the poster, split and inset layouts (lib/card-layouts.ts). The classic one stays in
// lib/social-card.ts, and a photo's poster in lib/photo-render.ts; both load this file when they need it.
// The picture is either a drawn object (lib/card-art.ts) or a real photo, cropped to fill its space.
import { luminance } from "@/lib/brand-kit"
import { artSvg, type ArtColors, type CardObject } from "@/lib/card-art"
import { contrast, mix, readable, toContrast, type CardLayout } from "@/lib/card-layouts"
import { DESIGN_PX, safeZone, type ImageFormat } from "@/lib/image-formats"
import { FOOTER_H, footerMark, hex, houseTone, loadFonts, covered, pathFor, shade, textWidth, wrap, type CardInput, type CardStyle } from "@/lib/social-card"

const M = 96
type Box = { x: number; y: number; w: number; h: number }
export type Picture = { object: CardObject } | { photo: string }

export type Look = {
  /** Behind the headline and logo. */ panel: string
  /** Behind the picture. */ stage: string
  ink: string
  accent: string
}

/** The colours of a layout: the brand's own, moved only as far as reading needs (text 4.5:1, shapes 3:1). */
export function lookFor(layout: CardLayout, style: CardStyle, primary: string | null, tone: ReturnType<typeof houseTone> | null): Look {
  const brand = hex(primary ?? "#2b2d33").toLowerCase()
  const pale = luminance(brand) > 0.82
  const base = pale ? "#1b1c22" : brand
  let panel: string, stage: string
  if (tone) {
    panel = layout === "split" ? "#ffffff" : tone.bg
    stage = layout === "poster" ? tone.bg : tone.soft
  } else if (style === "gradient") {
    panel = layout === "split" ? base : shade(base, luminance(base) > 0.35 ? -0.8 : -0.62)
    stage = layout === "split" ? shade(base, 0.84) : layout === "poster" ? panel : shade(base, luminance(base) > 0.35 ? 0 : 0.12)
  } else if (style === "editorial") {
    panel = "#101114"
    stage = layout === "split" ? shade(base, 0.8) : layout === "poster" ? panel : base
  } else {
    panel = style === "warm" ? "#f6ebdd" : "#fafaf7"
    stage = layout === "poster" ? panel : layout === "split" ? base : shade(base, 0.78)
  }
  const ink = tone ? "#111114" : style === "warm" ? "#2b1a0e" : readable(panel)
  return { panel, stage, ink, accent: toContrast(tone ? tone.accent : base, panel, 3) }
}

/** The drawn object's colours on the ground it stands on. */
function artColors(ground: string, base: string, disc: string): ArtColors {
  // The accent sits on white paper and on the ground: the brand colour when it shows on both, else a warm yellow.
  const accent = contrast(base, "#ffffff") >= 2 && contrast(base, ground) >= 1.6 ? base : "#ffc857"
  return { paper: "#ffffff", ink: "#1b1c22", soft: "#dfe3ea", accent, halo: disc, haloOpacity: 1 }
}

/** The whole image as SVG. Null when the headline can't be drawn large enough in this layout (the caller uses the classic one). */
export async function layoutSvg(layout: Exclude<CardLayout, "classic">, input: CardInput, format: ImageFormat, pic: Picture): Promise<string | null> {
  const f = await loadFonts()
  const headline = input.headline.trim().replace(/\s+/g, " ").slice(0, 80)
  if (!headline || !covered(f.bold, headline)) return null
  const { w: W, h: H } = DESIGN_PX[format]
  const safe = safeZone(format)
  const wide = W > H
  const style: CardStyle = input.style ?? (input.brand?.primary ? "gradient" : "editorial")
  const tone = input.house ? houseTone(headline) : null
  const L = lookFor(layout, style, input.brand?.primary ?? null, tone)
  const base = tone ? tone.accent : hex(input.brand?.primary ?? "#f5b83d").toLowerCase()
  const footerTop = H - safe.bottom - FOOTER_H
  const cy = footerTop + FOOTER_H / 2 + 2
  const top = safe.top + M
  const foot = await footerMark(input, { x: M, cy, bg: L.panel, ink: L.ink, tile: "auto", house: !!tone })

  // The headline: as large as fits, never under 72 (112 on the 1920 canvas, 72 once it is shown at 1200).
  const fit = (maxW: number, maxH: number, start: number) => {
    let best: { size: number; lines: string[]; h: number } | null = null
    for (let size = start; size >= (wide ? 112 : 72); size -= 4) {
      // A line fewer is worth up to a fifth of the size: it leaves the picture more room.
      if (best && size < best.size * 0.8) break
      const lines = wrap(f.bold, headline, size, maxW)
      if (lines.length <= (wide ? 4 : 3) && lines.length * size * 1.06 <= maxH && lines.every((l) => textWidth(f.bold, l, size, -0.035) <= maxW) && (!best || lines.length < best.lines.length)) best = { size, lines, h: lines.length * size * 1.06 }
    }
    return best
  }
  const text = (t: { size: number; lines: string[] }, y: number) => t.lines.map((l, i) => pathFor(f.bold, l, M, y + t.size * 0.8 + i * t.size * 1.06, t.size, L.ink, -0.035)).join("")
  const rule = (y: number) => `<rect x="${M}" y="${y.toFixed(1)}" width="88" height="10" rx="5" fill="${L.accent}"/>`

  // The picture inside its box: a photo is cropped to fill it, an object stands in it on a soft disc.
  const picture = (b: Box, ground: string, r = 0, pad = 0.08): string => {
    const clip = `<clipPath id="pic"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${r}"/></clipPath>`
    if ("photo" in pic) return `<defs>${clip}</defs><image x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#pic)" href="${pic.photo}"/>`
    const light = luminance(ground) > 0.4
    // A tint of the brand colour, never grey; on the brand colour itself, a lighter one.
    const disc = light && contrast(base, ground) > 1.3 ? mix(ground, base, 0.32) : shade(ground, light ? 0.45 : 0.16)
    const p = Math.min(b.w, b.h) * pad
    // Story: the platform's own buttons cover the top, so the object stands below them.
    const lift = b.y < safe.top ? safe.top - b.y : 0
    return `<defs>${clip}</defs><g clip-path="url(#pic)"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${ground}"/>` +
      artSvg(pic.object, artColors(ground, base, disc), { x: b.x + p, y: b.y + lift + p, w: b.w - p * 2, h: b.h - lift - p * 2 }) + `</g>`
  }

  const parts = [`<rect width="${W}" height="${H}" fill="${L.panel}"/>`]
  if (layout === "split") {
    if (wide) {
      // Words and logo on the left, the picture fills the right half.
      const edge = Math.round(W * 0.52)
      const t = fit(edge - M - 60, footerTop - top - 90, 168)
      if (!t) return null
      const y = Math.max(top, (footerTop + 40 - t.h) / 2)
      parts.push(picture({ x: edge, y: 0, w: W - edge, h: H }, L.stage), text(t, y))
    } else {
      const minPic = (H - safe.top - safe.bottom) * 0.44
      const t = fit(W - M * 2, footerTop - safe.top - minPic - 84, H > W ? 136 : 120)
      if (!t) return null
      // A short headline leaves the picture more room.
      const edge = Math.round(footerTop - t.h - 84)
      parts.push(picture({ x: 0, y: 0, w: W, h: edge }, L.stage), text(t, edge + 64))
    }
  } else if (layout === "inset") {
    // A glow of the brand colour in the top corner.
    const glow = tone ? tone.soft : base
    parts.push(`<defs><radialGradient id="glow"><stop offset="0" stop-color="${glow}" stop-opacity="${tone ? 1 : 0.42}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><circle cx="${W}" cy="${safe.top}" r="${Math.round(Math.min(W, H) * 0.72)}" fill="url(#glow)"/>`)
    let b: Box
    if (wide) {
      const t = fit(W * 0.5 - M, footerTop - top - 70, 168)
      if (!t) return null
      parts.push(rule(top), text(t, top + 58))
      b = { x: Math.round(W * 0.56), y: M, w: Math.round(W * 0.44) - M, h: H - M * 2 }
    } else {
      const bottom = H - safe.bottom - 72
      const t = fit(W - M * 2, (bottom - top) * 0.5, H > W ? 148 : 124)
      if (!t) return null
      parts.push(rule(top), text(t, top + 58))
      const y = Math.round(top + 58 + t.h + 34)
      // Beside the logo; above it when the business name is long.
      const beside = foot.w <= 330
      b = beside ? { x: M + 372, y, w: W - M * 2 - 372, h: bottom - y } : { x: M + 230, y, w: W - M * 2 - 230, h: footerTop - 4 - y }
    }
    parts.push(picture(b, L.stage, 36), `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="36" fill="none" stroke="${L.accent}" stroke-width="8"/>`)
  } else {
    if ("photo" in pic) return null // a photo poster is lib/photo-render.ts's own drawing
    const col = wide ? W * 0.44 - M : W - M * 2
    const t = fit(col, wide ? footerTop - top - 40 : (footerTop - safe.top) * 0.42, wide ? 176 : H > W ? 148 : 124)
    if (!t) return null
    const y = footerTop - t.h - 6
    // One big disc of the brand colour behind an oversized object: it fills the picture's space, edge to edge.
    const area: Box = wide ? { x: W * 0.47, y: 40, w: W * 0.53 - 40, h: H - 80 } : { x: 30, y: safe.top + 56, w: W - 60, h: y - 48 - safe.top - 56 }
    const disc = tone ? tone.soft : luminance(L.panel) > 0.4 ? shade(base, 0.62) : luminance(base) < 0.02 ? "#3a3d46" : base
    const dx = area.x + area.w / 2, dy = area.y + area.h / 2
    parts.push(`<circle cx="${dx}" cy="${(wide ? dy : dy - area.h * 0.12).toFixed(1)}" r="${(wide ? H * 0.52 : Math.max(area.h * 0.62, W * 0.46)).toFixed(1)}" fill="${disc}"/>`)
    if (!wide) parts.push(`<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.panel}" stop-opacity="0"/><stop offset="1" stop-color="${L.panel}"/></linearGradient></defs>`,
      `<rect y="${(y - 210).toFixed(1)}" width="${W}" height="170" fill="url(#fade)"/><rect y="${(y - 41).toFixed(1)}" width="${W}" height="${H - y + 41}" fill="${L.panel}"/>`)
    parts.push(artSvg(pic.object, { ...artColors(disc, base, disc), haloOpacity: 0 }, area), text(t, y))
  }
  parts.push(foot.svg)
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`
}

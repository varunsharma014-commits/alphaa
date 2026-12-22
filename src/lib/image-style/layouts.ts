// The layout library: 14 distinct ways to lay out one post, all drawn in code (never by an image
// model), all in the customer's own palette, typeface, motif and logo. Every layout keeps the rules
// of coverage guide 11: headline 72px or bigger at 1080, body 36px or bigger, at most 30% of the
// picture is text, 96px margins, a logo or the business name on every image, solid colour behind
// every word (contrast is guaranteed by the palette roles, never by hoping a photo is calm).
import { mix, readable } from "@/lib/card-layouts"
import { FOOT, arrow, artPanel, background, check, footer, motif, para, photoIn, pill, setHead, setOne, star, tone, type Ctx } from "./kit"
import type { LayoutId } from "./profile"

export type LayoutDef = {
  id: LayoutId
  name: string
  /** Can draw in a wide (1.91:1) picture. */
  wide: boolean
  /** The content it needs (beyond the headline). */
  needs?: (c: Ctx["c"]) => boolean
  /** Uses a photo when there is one. */
  photo?: boolean
  draw: (ctx: Ctx) => string | null
}

const above = (ctx: Ctx) => ctx.box.y1 - FOOT * ctx.k - 28 * ctx.k // where content must stop (the footer sits below it)
const inner = (ctx: Ctx) => ({ x: ctx.box.x0, w: ctx.box.x1 - ctx.box.x0 })
const ctaOf = (ctx: Ctx) => ctx.c.cta?.trim() || ""

// 1 ─ photo on top, brand panel under it with the headline
const photoBand: LayoutDef = {
  id: "photoBand", name: "Photo + panel", wide: false, photo: true,
  draw(ctx) {
    const { W, H, k, box, pal, c } = ctx
    const panelTop = Math.round(box.y1 - 470 * k)
    const r = { x: 0, y: 0, w: W, h: panelTop }
    const pic = c.photo ? photoIn(ctx, c.photo, r) : artPanel(ctx, r)
    const { x, w } = inner(ctx)
    const hd = setHead(ctx, { x, y: panelTop + 40 * k, w, h: above(ctx) - panelTop - 56 * k, ink: pal.ink })
    if (!hd) return null
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + pic + hd.svg + f.svg
  },
}

// 2 ─ photo on the left, text on the right (also the wide layout for photos)
const splitPhoto: LayoutDef = {
  id: "splitPhoto", name: "Split", wide: true, photo: true,
  draw(ctx) {
    const { W, H, k, box, pal, c } = ctx
    const pw = Math.round(W * (ctx.wide ? 0.42 : 0.4))
    const r = { x: 0, y: 0, w: pw, h: H }
    const pic = c.photo ? photoIn(ctx, c.photo, r) : artPanel(ctx, r)
    const x = pw + 52 * k, w = box.x1 - x
    const hd = setHead(ctx, { x, y: box.y0, w, h: above(ctx) - box.y0 - (c.sub ? 130 * k : 0), ink: pal.ink, valign: "middle", min: ctx.wide ? 40 : 72 })
    if (!hd) return null
    const sub = c.sub ? para(ctx, c.sub, { x, y: hd.y + hd.h + 28 * k, w, size: 40 * k, ink: pal.muted, maxLines: 3 }) : null
    const f = footer(ctx, { bg: pal.base, x, w })
    return background(ctx, pal.base) + pic + hd.svg + (sub?.svg ?? "") + f.svg
  },
}

// 3 ─ arch-shaped photo (or brand arch), headline centred under it
const archPhoto: LayoutDef = {
  id: "archPhoto", name: "Arch", wide: false, photo: true,
  draw(ctx) {
    const { W, k, box, pal, c } = ctx
    const aw = Math.round(W * 0.58), ah = Math.round((above(ctx) - box.y0) * 0.58)
    const r = { x: (W - aw) / 2, y: box.y0, w: aw, h: ah }
    const pic = c.photo ? photoIn(ctx, c.photo, r, "arch") : artPanel(ctx, r, "arch")
    const { x, w } = inner(ctx)
    const hd = setHead(ctx, { x, y: r.y + ah + 36 * k, w, h: above(ctx) - (r.y + ah + 36 * k), ink: pal.ink, align: "center", valign: "middle" })
    if (!hd) return null
    const f = footer(ctx, { bg: pal.base, align: "center" })
    return background(ctx, pal.base) + motif(ctx, ctx.p.motif, { x: 0, y: 0, w: W, h: ctx.H }, tone(ctx, pal.base, 0.05), "tl") + pic + hd.svg + f.svg
  },
}

// 4 ─ a customer's words, big, with a giant quote mark
const quoteCard: LayoutDef = {
  id: "quoteCard", name: "Quote", wide: false, needs: (c) => !!c.quote?.text,
  draw(ctx) {
    const { H, k, box, pal, c } = ctx
    const q = c.quote!
    const { x, w } = inner(ctx)
    const mark = setOne(ctx, "\u201C", { x, y: box.y0 - 20 * k, w: 300 * k, size: 420 * k, min: 200, ink: mix(pal.base, pal.ink, 0.16) })
    const top = box.y0 + 190 * k
    const hd = setHead(ctx, { x, y: top, w, h: above(ctx) - top - (q.who ? 90 * k : 0), ink: pal.ink, text: q.text.replace(/^["“]|["”]$/g, ""), min: 48, max: 100, valign: "middle" })
    if (!hd) return null
    const who = q.who ? para(ctx, `— ${q.who}`, { x, y: hd.y + hd.h + 36 * k, w, size: 40 * k, ink: pal.muted, bold: true, maxLines: 1 }) : null
    void H
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + (mark?.svg ?? "") + hd.svg + (who?.svg ?? "") + f.svg
  },
}

// 5 ─ one big number
const statCard: LayoutDef = {
  id: "statCard", name: "Big number", wide: true, needs: (c) => !!c.stat?.value,
  draw(ctx) {
    const { W, k, box, pal, c } = ctx
    const s = c.stat!
    const { x, w } = inner(ctx)
    const colW = ctx.wide ? w * 0.46 : w
    const num = setOne(ctx, s.value, { x, y: box.y0 + (ctx.wide ? 40 : 60) * k, w: colW, size: (ctx.wide ? 300 : 380) * k, min: 120, ink: pal.ink })
    if (!num) return null
    const tx = ctx.wide ? x + colW + 40 * k : x
    const ty = ctx.wide ? box.y0 + 60 * k : num.y + num.h + 56 * k
    const ruleW = 120 * k
    const rule = `<rect x="${tx}" y="${ty}" width="${ruleW}" height="${8 * k}" rx="${4 * k}" fill="${pal.ink}"/>`
    const hd = setHead(ctx, { x: tx, y: ty + 40 * k, w: ctx.wide ? box.x1 - tx : w, h: above(ctx) - (ty + 40 * k) - (c.sub ? 120 * k : 0), ink: pal.ink, max: 104, min: ctx.wide ? 36 : 64 })
    if (!hd) return null
    const sub = c.sub ? para(ctx, c.sub, { x: tx, y: hd.y + hd.h + 24 * k, w: ctx.wide ? box.x1 - tx : w, size: 40 * k, ink: pal.muted, maxLines: 2 }) : null
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + motif(ctx, ctx.p.motif, { x: W * 0.55, y: ctx.H * 0.5, w: W * 0.45, h: ctx.H * 0.5 }, tone(ctx, pal.base, 0.05), "br") + num.svg + rule + hd.svg + (sub?.svg ?? "") + f.svg
  },
}

// 6 ─ a short checklist
const checklist: LayoutDef = {
  id: "checklist", name: "Checklist", wide: false, needs: (c) => (c.items?.length ?? 0) >= 2,
  draw(ctx) {
    const { k, box, pal, c } = ctx
    const items = c.items!.slice(0, 4)
    const { x, w } = inner(ctx)
    const rowH = 118 * k, gap = 22 * k
    const rowsH = items.length * rowH + (items.length - 1) * gap
    const hd = setHead(ctx, { x, y: box.y0, w, h: above(ctx) - box.y0 - rowsH - 56 * k, ink: pal.ink, max: 112 })
    if (!hd) return null
    let svg = ""
    let y = above(ctx) - rowsH
    for (const it of items) {
      const t = para(ctx, it, { x: x + 110 * k, y: y + (rowH - 46 * k) / 2 - 4 * k, w: w - 150 * k, size: 46 * k, ink: pal.surfaceInk, bold: true, maxLines: 1, min: 38 })
      if (!t) return null
      svg += `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="${22 * k}" fill="${pal.surface}"/>${check(x + 56 * k, y + rowH / 2, 28 * k, pal.surfaceInk, pal.surface)}${t.svg}`
      y += rowH + gap
    }
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + hd.svg + svg + f.svg
  },
}

// 7 ─ before / after
const beforeAfter: LayoutDef = {
  id: "beforeAfter", name: "Before and after", wide: false, needs: (c) => !!c.before?.text && !!c.after?.text,
  draw(ctx) {
    const { k, box, pal, c } = ctx
    const { x, w } = inner(ctx)
    const hd = setHead(ctx, { x, y: box.y0, w, h: 250 * k, ink: pal.ink, max: 96 })
    if (!hd) return null
    const top = hd.y + hd.h + 40 * k, bottom = above(ctx)
    const pad = 36 * k, gap = 60 * k
    // Each card is as tall as its own words (never half the page with a void under a short line).
    const card = (y: number, fill: string, ink: string, label: string, text: string, size: number) => {
      const l = para(ctx, label.toUpperCase(), { x: x + 44 * k, y: y + pad, w: w - 88 * k, size: 34 * k, ink: mix(fill, ink, 0.75), bold: true, maxLines: 1, min: 32 })
      const t = l ? para(ctx, text, { x: x + 44 * k, y: y + pad + l.h + 14 * k, w: w - 88 * k, size, ink, bold: true, maxLines: 3, min: 40 }) : null
      if (!l || !t) return null
      const h = pad + l.h + 14 * k + t.h + pad
      return { h, slack: (h - (l.h + 14 * k + t.h) - 2 * pad) / h, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${26 * k}" fill="${fill}"/>${l.svg}${t.svg}` }
    }
    const pair = (y0: number, size: number) => {
      const a = card(y0, pal.surface, pal.surfaceInk, c.before?.label ?? "Before", c.before!.text, size)
      if (!a) return null
      const b = card(y0 + a.h + gap, pal.ink, pal.base, c.after?.label ?? "After", c.after!.text, size)
      return b ? { a, b, total: a.h + gap + b.h } : null
    }
    // The biggest type that fits the room, then the pair sits in the middle of it.
    let size = 0, fit: NonNullable<ReturnType<typeof pair>> | null = null
    for (const s of [84, 76, 68, 60, 52, 46, 40]) { const p = pair(top, s * k); if (p && p.total <= bottom - top) { size = s * k; fit = p; break } }
    if (!fit) return null
    const y0 = top + (bottom - top - fit.total) / 2
    const { a, b } = pair(y0, size)!
    ctx.m.boxSlack = Math.max(a.slack, b.slack)
    ctx.m.boxes = [a.h, b.h]
    const mid = y0 + a.h + gap / 2
    const ar = `<circle cx="${ctx.W / 2}" cy="${mid}" r="${34 * k}" fill="${pal.base}"/><path d="M${ctx.W / 2} ${mid - 16 * k} V${mid + 14 * k} M${ctx.W / 2 - 14 * k} ${mid + 2 * k} L${ctx.W / 2} ${mid + 16 * k} L${ctx.W / 2 + 14 * k} ${mid + 2 * k}" fill="none" stroke="${pal.ink}" stroke-width="${7 * k}" stroke-linecap="round" stroke-linejoin="round"/>`
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + hd.svg + a.svg + b.svg + ar + f.svg
  },
}

// 8 ─ an offer in a round badge
const offerBadge: LayoutDef = {
  id: "offerBadge", name: "Offer badge", wide: true, needs: (c) => !!c.offer?.big,
  draw(ctx) {
    const { W, H, k, box, pal, c } = ctx
    const o = c.offer!
    const { x, w } = inner(ctx)
    const r = (ctx.wide ? 0.34 : 0.26) * Math.min(W, H) * 1.0
    const cx = ctx.wide ? box.x1 - r - 10 * k : box.x1 - r, cy = ctx.wide ? (box.y0 + above(ctx)) / 2 : above(ctx) - r - 10 * k
    const hw = ctx.wide ? cx - r - 40 * k - x : w
    const hd = setHead(ctx, { x, y: box.y0, w: hw, h: ctx.wide ? above(ctx) - box.y0 : cy - r - 30 * k - box.y0, ink: pal.ink, max: 124, min: ctx.wide ? 36 : 72 })
    if (!hd) return null
    const big = setOne(ctx, o.big, { x: cx - r * 0.78, y: cy - r * 0.34, w: r * 1.56, size: r * 0.8, min: 50, ink: pal.accentInk, align: "center" })
    if (!big) return null
    const small = o.small ? para(ctx, o.small, { x: cx - r * 0.7, y: big.y + big.h + 18 * k, w: r * 1.4, size: 38 * k, ink: pal.accentInk, bold: true, align: "center", maxLines: 2 }) : null
    const badge = `<g transform="rotate(-8 ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${pal.accent}"/><circle cx="${cx}" cy="${cy}" r="${r - 14 * k}" fill="none" stroke="${pal.accentInk}" stroke-width="${3 * k}" stroke-dasharray="${10 * k} ${10 * k}"/>${big.svg}${small?.svg ?? ""}</g>`
    const cta = ctaOf(ctx) ? pill(ctx, ctaOf(ctx), { x, y: above(ctx) - 80 * k, fill: pal.ink, ink: pal.base, size: 38 }) : null
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + motif(ctx, ctx.p.motif, { x: 0, y: H * 0.5, w: W * 0.6, h: H * 0.5 }, tone(ctx, pal.base, 0.05), "bl") + hd.svg + badge + (cta && !ctx.wide ? cta.svg : "") + f.svg
  },
}

// 9 ─ a review: stars, words, name, on a card
const testimonial: LayoutDef = {
  id: "testimonial", name: "Review card", wide: false, needs: (c) => !!c.quote?.text,
  draw(ctx) {
    const { k, box, pal, c } = ctx
    const q = c.quote!
    const { x, w } = inner(ctx)
    const cardTop = box.y0 + 40 * k, cardBottom = above(ctx)
    const pad = 56 * k
    const stars = [0, 1, 2, 3, 4].map((i) => star(x + pad + 30 * k + i * 76 * k, cardTop + pad + 30 * k, 32 * k, pal.surfaceInk)).join("")
    const body = para(ctx, q.text.replace(/^["“]|["”]$/g, ""), { x: x + pad, y: cardTop + pad + 100 * k, w: w - pad * 2, size: 56 * k, ink: pal.surfaceInk, maxLines: 8, min: 38, lead: 1.3 })
    if (!body) return null
    const who = q.who ? para(ctx, q.who, { x: x + pad, y: Math.min(cardBottom - pad - 50 * k, cardTop + pad + 100 * k + body.h + 40 * k), w: w - pad * 2, size: 40 * k, ink: pal.surfaceInk, bold: true, maxLines: 1 }) : null
    const bottom = Math.min(cardBottom, cardTop + pad + 100 * k + body.h + (q.who ? 150 * k : 80 * k))
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + `<rect x="${x}" y="${cardTop}" width="${w}" height="${bottom - cardTop}" rx="${34 * k}" fill="${pal.surface}"/>` + stars + body.svg + (who?.svg ?? "") + f.svg
  },
}

// 10 ─ a framed, centred card
const frameCard: LayoutDef = {
  id: "frameCard", name: "Framed", wide: true,
  draw(ctx) {
    const { W, H, k, box, pal, c, p } = ctx
    const inset = 44 * k
    const frame = `<rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${pal.ink}" stroke-width="${3 * k}"/><rect x="${inset + 14 * k}" y="${inset + 14 * k}" width="${W - inset * 2 - 28 * k}" height="${H - inset * 2 - 28 * k}" fill="none" stroke="${mix(pal.base, pal.ink, 0.35)}" stroke-width="${1.5 * k}"/>`
    const { x, w } = inner(ctx)
    const label = para(ctx, p.businessType.toUpperCase().slice(0, 40), { x, y: box.y0 + 24 * k, w, size: 32 * k, ink: pal.muted, bold: true, align: "center", maxLines: 1, min: 32 })
    const subH = c.sub ? 120 * k : 0
    const hd = setHead(ctx, { x, y: box.y0 + 100 * k, w, h: above(ctx) - box.y0 - 120 * k - subH, ink: pal.ink, align: "center", valign: "middle", max: 130, min: ctx.wide ? 36 : 72 })
    if (!hd) return null
    const orn = `<line x1="${W / 2 - 90 * k}" y1="${hd.y + hd.h + 34 * k}" x2="${W / 2 - 16 * k}" y2="${hd.y + hd.h + 34 * k}" stroke="${pal.ink}" stroke-width="${3 * k}"/><rect x="${W / 2 - 7 * k}" y="${hd.y + hd.h + 27 * k}" width="${14 * k}" height="${14 * k}" transform="rotate(45 ${W / 2} ${hd.y + hd.h + 34 * k})" fill="${pal.ink}"/><line x1="${W / 2 + 16 * k}" y1="${hd.y + hd.h + 34 * k}" x2="${W / 2 + 90 * k}" y2="${hd.y + hd.h + 34 * k}" stroke="${pal.ink}" stroke-width="${3 * k}"/>`
    const sub = c.sub ? para(ctx, c.sub, { x: x + 40 * k, y: hd.y + hd.h + 70 * k, w: w - 80 * k, size: 42 * k, ink: pal.muted, align: "center", maxLines: 2 }) : null
    const f = footer(ctx, { bg: pal.base, align: "center", y: box.y1 - FOOT * k / 2 - 6 * k })
    return background(ctx, pal.base) + frame + (label?.svg ?? "") + hd.svg + orn + (sub?.svg ?? "") + f.svg
  },
}

// 11 ─ a big colour band with poster type
const bandStack: LayoutDef = {
  id: "bandStack", name: "Colour band", wide: true,
  draw(ctx) {
    const { W, H, k, box, pal, c, p } = ctx
    const band = p.colors.primary, bi = readable(band)
    const lone = !c.sub && !ctaOf(ctx)
    const bh = ctx.wide ? H : lone ? Math.round(above(ctx) + 14 * k) : Math.round(box.y0 + (above(ctx) - box.y0) * 0.64)
    const bw = ctx.wide ? Math.round(W * 0.62) : W
    const { x } = inner(ctx)
    const hd = setHead(ctx, { x, y: box.y0, w: bw - x - (ctx.wide ? 40 * k : box.x0), h: bh - box.y0 - 40 * k, ink: bi, valign: "middle", max: 150, min: ctx.wide ? 36 : 72 })
    if (!hd) return null
    const bandSvg = `<rect width="${bw}" height="${bh}" fill="${band}"/>${motif(ctx, p.motif === "none" ? "stripes" : p.motif, { x: 0, y: 0, w: bw, h: bh }, mix(band, bi, 0.08), "tr")}`
    const lx = ctx.wide ? bw + 40 * k : x, lw = ctx.wide ? box.x1 - lx : box.x1 - x
    const sub = c.sub ? para(ctx, c.sub, { x: lx, y: ctx.wide ? box.y0 + 20 * k : bh + 44 * k, w: lw, size: 44 * k, ink: pal.ink, maxLines: 3 }) : null
    const cta = ctaOf(ctx) ? pill(ctx, ctaOf(ctx), { x: lx, y: above(ctx) - 70 * k, fill: pal.accent, ink: pal.accentInk, size: 38 }) : null
    const f = footer(ctx, { bg: pal.base, x: lx, w: lw })
    return background(ctx, pal.base) + bandSvg + hd.svg + (sub?.svg ?? "") + (cta?.svg ?? "") + f.svg
  },
}

// 12 ─ words only, left aligned, with the brand's motif in a corner
const typeOnly: LayoutDef = {
  id: "typeOnly", name: "Type only", wide: true,
  draw(ctx) {
    const { W, H, k, box, pal, c, p } = ctx
    const { x, w } = inner(ctx)
    const m = motif(ctx, p.motif === "none" ? "corner" : p.motif, { x: W * 0.4, y: 0, w: W * 0.6, h: H * 0.55 }, tone(ctx, pal.base, 0.07), "tr")
    const subH = c.sub ? 130 * k : 0, ctaH = ctaOf(ctx) ? 100 * k : 0
    const lone = !c.sub && !ctaOf(ctx)
    const hd = setHead(ctx, { x, y: box.y0 + (ctx.wide ? 0 : 120 * k), w: ctx.wide ? w * 0.8 : w, h: above(ctx) - box.y0 - (ctx.wide ? 0 : 120 * k) - subH - ctaH, ink: pal.ink, valign: lone ? "middle" : "top", max: 150, min: ctx.wide ? 36 : 72 })
    if (!hd) return null
    const sub = c.sub ? para(ctx, c.sub, { x, y: hd.y + hd.h + 36 * k, w: w * 0.9, size: 44 * k, ink: pal.muted, maxLines: 2 }) : null
    const cta = ctaOf(ctx) ? pill(ctx, ctaOf(ctx), { x, y: above(ctx) - 70 * k, fill: pal.accent, ink: pal.accentInk, size: 38 }) : null
    const f = footer(ctx, { bg: pal.base, align: ctx.seed > 0.5 ? "left" : "right" })
    return background(ctx, pal.base) + m + hd.svg + (sub?.svg ?? "") + (cta?.svg ?? "") + f.svg
  },
}

// 13 ─ first slide of a carousel
const carouselCover: LayoutDef = {
  id: "carouselCover", name: "Carousel cover", wide: false, needs: (c) => !!c.index && c.index.n === 1,
  draw(ctx) {
    const { W, H, k, box, pal, c } = ctx
    const { x, w } = inner(ctx)
    const chip = para(ctx, `${String(c.index!.n).padStart(2, "0")} / ${String(c.index!.of).padStart(2, "0")}`, { x, y: box.y0, w: 300 * k, size: 36 * k, ink: pal.muted, bold: true, maxLines: 1 })
    const hd = setHead(ctx, { x, y: box.y0 + 90 * k, w, h: above(ctx) - box.y0 - 90 * k - 130 * k, ink: pal.ink, valign: "middle", max: 160 })
    if (!hd) return null
    const sw = pill(ctx, "Swipe", { x, y: above(ctx) - 70 * k, fill: pal.accent, ink: pal.accentInk, size: 38 })
    const ar = arrow(x + sw.w + 28 * k, above(ctx) - 70 * k + sw.h / 2, 90 * k, 8 * k, pal.ink)
    const pic = c.photo ? photoIn(ctx, c.photo, { x: W - 360 * k - box.x0, y: box.y0 - 10 * k, w: 360 * k, h: 360 * k }, "circle") : ""
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + motif(ctx, ctx.p.motif, { x: 0, y: H * 0.6, w: W, h: H * 0.4 }, tone(ctx, pal.base, 0.05), "br") + (chip?.svg ?? "") + pic + hd.svg + sw.svg + ar + f.svg
  },
}

// 14 ─ a middle slide: a big step number, one point, a few words
const carouselInner: LayoutDef = {
  id: "carouselInner", name: "Carousel slide", wide: false, needs: (c) => !!c.index && c.index.n > 1,
  draw(ctx) {
    const { W, k, box, pal, c } = ctx
    const { x, w } = inner(ctx)
    const n = setOne(ctx, String(c.index!.n - 1), { x, y: box.y0 - 10 * k, w: 600 * k, size: 460 * k, min: 200, ink: mix(pal.base, pal.ink, 0.12) })
    const top = box.y0 + 250 * k
    const hd = setHead(ctx, { x, y: top, w, h: 330 * k, ink: pal.ink, max: 112, valign: "top" })
    if (!hd) return null
    const body = c.sub ? para(ctx, c.sub, { x, y: hd.y + hd.h + 36 * k, w, size: 50 * k, ink: pal.ink, maxLines: 6, lead: 1.34 }) : null
    const dots = Array.from({ length: c.index!.of }, (_, i) => `<circle cx="${x + 14 * k + i * 44 * k}" cy="${above(ctx) - 6 * k}" r="${(i === c.index!.n - 1 ? 14 : 9) * k}" fill="${i === c.index!.n - 1 ? pal.ink : mix(pal.base, pal.ink, 0.3)}"/>`).join("")
    const f = footer(ctx, { bg: pal.base })
    void W
    return background(ctx, pal.base) + (n?.svg ?? "") + hd.svg + (body?.svg ?? "") + dots + f.svg
  },
}

// 15 ─ cross-out swap: what people believe, struck through, with the truth under it
const crossOut: LayoutDef = {
  id: "crossOut", name: "Cross-out swap", wide: true, needs: (c) => !!c.swap?.wrong?.trim(),
  draw(ctx) {
    const { k, box, pal, c } = ctx
    const { x, w } = inner(ctx)
    const colW = ctx.wide ? w * 0.8 : w
    const region = above(ctx) - box.y0
    const wrong = setOne(ctx, c.swap!.wrong.trim(), { x, y: box.y0 + region * (ctx.wide ? 0.04 : 0.24), w: colW, size: (ctx.wide ? 84 : 118) * k, min: ctx.wide ? 44 : 64, ink: pal.muted })
    if (!wrong) return null
    const bar = Math.max(8 * k, wrong.size * 0.11)
    const strike = `<rect x="${(wrong.x - 14 * k).toFixed(1)}" y="${(wrong.y + wrong.h * 0.5 - bar / 2).toFixed(1)}" width="${(wrong.w + 28 * k).toFixed(1)}" height="${bar.toFixed(1)}" rx="${(bar / 2).toFixed(1)}" fill="${pal.accent}" transform="rotate(-2 ${(wrong.x + wrong.w / 2).toFixed(1)} ${(wrong.y + wrong.h / 2).toFixed(1)})"/>`
    const top = wrong.y + wrong.h + (ctx.wide ? 28 : 56) * k
    const hd = setHead(ctx, { x, y: top, w: colW, h: above(ctx) - top, ink: pal.ink, max: 170, min: ctx.wide ? 40 : 84, valign: "top" })
    if (!hd) return null
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + wrong.svg + strike + hd.svg + f.svg
  },
}

// 16 ─ the headline as a phone notification the reader has had themselves
const notification: LayoutDef = {
  id: "notification", name: "Notification", wide: false, needs: (c) => !!c.notice?.from?.trim(),
  draw(ctx) {
    const { k, box, pal, c } = ctx
    const { x, w } = inner(ctx)
    const pad = 52 * k, icon = 84 * k
    const region = above(ctx) - box.y0
    const hd = setHead(ctx, { x: x + pad, y: 0, w: w - pad * 2, h: region * 0.52, ink: pal.surfaceInk, max: 112, min: 64, valign: "top" })
    if (!hd) return null
    const cardH = pad + icon + 40 * k + hd.h + pad
    const cy = box.y0 + Math.max(0, (region - cardH) / 2)
    const dy = cy + pad + icon + 40 * k - hd.y
    const head = `<g transform="translate(0 ${dy.toFixed(1)})">${hd.svg}</g>`
    const label = para(ctx, c.notice!.from.trim().toUpperCase(), { x: x + pad + icon + 26 * k, y: cy + pad + 16 * k, w: w - pad * 2 - icon - 170 * k, size: 40 * k, ink: mix(pal.surface, pal.surfaceInk, 0.72), bold: true, maxLines: 1, min: 32 })
    if (!label) return null
    const now = para(ctx, "now", { x: x + w - pad - 110 * k, y: cy + pad + 16 * k, w: 110 * k, size: 38 * k, ink: mix(pal.surface, pal.surfaceInk, 0.55), maxLines: 1, min: 32 })
    const shadow = `<rect x="${x + 10 * k}" y="${cy + 18 * k}" width="${w - 20 * k}" height="${cardH}" rx="${56 * k}" fill="${mix(pal.base, pal.ink, 0.16)}"/>`
    const card = `<rect x="${x}" y="${cy}" width="${w}" height="${cardH}" rx="${56 * k}" fill="${pal.surface}"/>`
    const app = `<rect x="${x + pad}" y="${cy + pad}" width="${icon}" height="${icon}" rx="${22 * k}" fill="${pal.accent}"/><circle cx="${x + pad + icon / 2}" cy="${cy + pad + icon / 2}" r="${14 * k}" fill="${pal.accentInk}"/>`
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + shadow + card + app + label.svg + (now?.svg ?? "") + head + f.svg
  },
}

// 17 ─ a sentence that stops before its last word, with the blank drawn
const fillBlank: LayoutDef = {
  id: "fillBlank", name: "Fill in the blank", wide: true, needs: (c) => !!c.blank,
  draw(ctx) {
    const { k, box, pal } = ctx
    const { x, w } = inner(ctx)
    const colW = ctx.wide ? w * 0.8 : w
    const gap = (ctx.wide ? 60 : 110) * k
    const top = box.y0 + (ctx.wide ? 0 : 100 * k)
    const hd = setHead(ctx, { x, y: top, w: colW, h: above(ctx) - top - gap - 40 * k, ink: pal.ink, max: 150, min: ctx.wide ? 40 : 76, valign: ctx.wide ? "top" : "middle" })
    if (!hd) return null
    const bar = Math.max(10 * k, hd.size * 0.1)
    const line = `<rect x="${x}" y="${(hd.y + hd.h + gap - bar).toFixed(1)}" width="${(colW * 0.62).toFixed(1)}" height="${bar.toFixed(1)}" rx="${(bar / 2).toFixed(1)}" fill="${pal.accent}"/>`
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + hd.svg + line + f.svg
  },
}

// 18 ─ something customers say out loud, as speech (not a review: no stars, no name)
const saidCard: LayoutDef = {
  id: "saidCard", name: "Their own words", wide: true, needs: (c) => !!c.said,
  draw(ctx) {
    const { k, box, pal } = ctx
    const { x, w } = inner(ctx)
    const colW = ctx.wide ? w * 0.8 : w
    const region = above(ctx) - box.y0
    const mark = (ctx.wide ? 150 : 260) * k
    const top = box.y0 + region * (ctx.wide ? 0 : 0.16)
    const q = `<g fill="${pal.accent}"><circle cx="${x + mark * 0.2}" cy="${top + mark * 0.32}" r="${mark * 0.2}"/><path d="M${x} ${top + mark * 0.32} Q${x} ${top - mark * 0.1} ${x + mark * 0.36} ${top - mark * 0.12} L${x + mark * 0.36} ${top + mark * 0.02} Q${x + mark * 0.2} ${top + mark * 0.04} ${x + mark * 0.2} ${top + mark * 0.32} Z"/><circle cx="${x + mark * 0.72}" cy="${top + mark * 0.32}" r="${mark * 0.2}"/><path d="M${x + mark * 0.52} ${top + mark * 0.32} Q${x + mark * 0.52} ${top - mark * 0.1} ${x + mark * 0.88} ${top - mark * 0.12} L${x + mark * 0.88} ${top + mark * 0.02} Q${x + mark * 0.72} ${top + mark * 0.04} ${x + mark * 0.72} ${top + mark * 0.32} Z"/></g>`
    const y = top + mark * 0.52 + (ctx.wide ? 24 : 70) * k
    const hd = setHead(ctx, { x, y, w: colW, h: above(ctx) - y, ink: pal.ink, max: 150, min: ctx.wide ? 40 : 76, valign: "top" })
    if (!hd) return null
    const f = footer(ctx, { bg: pal.base })
    return background(ctx, pal.base) + q + hd.svg + f.svg
  },
}

export const LAYOUTS: Record<LayoutId, LayoutDef> = { photoBand, splitPhoto, archPhoto, quoteCard, statCard, checklist, beforeAfter, offerBadge, testimonial, frameCard, bandStack, typeOnly, carouselCover, carouselInner, crossOut, notification, fillBlank, saidCard }

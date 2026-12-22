// The post layouts (lib/card-layouts.ts, lib/card-layout-draw.ts): they rotate, stay readable on any
// brand colour, and draw in every size. No database, no network. Run: npx tsx scripts/test-card-layouts.ts
import assert from "node:assert/strict"
import * as React from "react"
import jpeg from "jpeg-js"
import { CARD_LAYOUTS, PHOTO_LAYOUTS, contrast, pickLayout, readable, toContrast, type CardLayout } from "../src/lib/card-layouts"
import { IMAGE_FORMATS, OUT_PX } from "../src/lib/image-formats"
const react = ((React as unknown as { default?: object }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f

async function main() {
  // Rotation: never twice in a row, and every layout gets its turn.
  for (const allowed of [CARD_LAYOUTS, PHOTO_LAYOUTS]) {
    const seen: CardLayout[] = []
    for (let i = 0; i < 12; i++) seen.unshift(pickLayout(seen.slice(0, 6), allowed))
    seen.forEach((l, i) => i && assert.notEqual(l, seen[i - 1]))
    for (let i = 0; i + allowed.length <= seen.length; i++) assert.equal(new Set(seen.slice(i, i + allowed.length)).size, allowed.length)
  }
  assert.notEqual(pickLayout([null, null]), "classic", "older images were classic, so the next one isn't")

  const { lookFor } = await import("../src/lib/card-layout-draw")
  const { CARD_STYLES, cardPalette, houseTone, renderCardJpeg } = await import("../src/lib/social-card")
  // Readable on any brand colour.
  const colours = ["#000000", "#ffffff", "#ffe600", "#f2b8c6", "#0b6e4f", "#1d4ed8", "#808080", "#ff5a00", "#8a4b2a", "#00e5ff"]
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) colours.push("#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""))
  for (const c of colours) {
    assert.ok(contrast(readable(c), c) >= 4.5, `text on ${c}`)
    assert.ok(contrast(toContrast(c, "#fafaf7", 3), "#fafaf7") >= 3)
    for (const style of CARD_STYLES) {
      for (const layout of CARD_LAYOUTS) {
        const L = lookFor(layout, style, c, null)
        assert.ok(contrast(L.ink, L.panel) >= 4.5, `${layout} ${style} ${c}: ink ${L.ink} on ${L.panel}`)
        assert.ok(contrast(L.accent, L.panel) >= 3, `${layout} ${style} ${c}: accent`)
      }
      const P = cardPalette(style, c)
      for (const bg of [P.bg, P.bg2 ?? P.bg]) assert.ok(contrast(P.ink, bg) >= 4.5, `classic ${style} ${c}: ${P.ink} on ${bg}`)
    }
  }
  for (const h of ["a", "bb", "ccc", "dddd", "eeeee", "ffffff"]) for (const l of CARD_LAYOUTS) { const L = lookFor(l, "gradient", null, houseTone(h)); assert.ok(contrast(L.ink, L.panel) >= 4.5 && contrast(L.accent, L.panel) >= 3) }

  // Every size draws, at its own pixels, and the layouts really differ.
  const card = (layout: CardLayout | undefined, format: (typeof IMAGE_FORMATS)[number], headline = "Fix your leaking tap today") =>
    renderCardJpeg({ headline, businessName: "Riverside Plumbing", brand: { logo: null, primary: "#0b6e4f" }, object: "tools", layout }, format)
  for (const format of IMAGE_FORMATS) {
    const pics = await Promise.all(CARD_LAYOUTS.map((l) => card(l, format)))
    pics.forEach((b) => { const d = jpeg.decode(b!, { useTArray: true }); assert.deepEqual([d.width, d.height], [OUT_PX[format].w, OUT_PX[format].h]) })
    assert.equal(new Set(pics.map((b) => b!.toString("base64"))).size, CARD_LAYOUTS.length, `${format}: four different images`)
  }
  assert.ok((await card(undefined, "square"))!.equals((await card("classic", "square"))!), "no layout = classic, so older images redraw the same")
  // Too long for a layout: still a card (the classic one), never nothing.
  assert.ok(await card("split", "square", "Emergency plumbing appointments available throughout Saskatchewan this weekend"))
  console.log("card layouts OK")
}
main().catch((e) => { console.error(e); process.exit(1) })

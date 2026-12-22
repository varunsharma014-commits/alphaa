// The photo style for social posts: which words may go on a picture, one typeface per trade, every
// size, and words only where they can be read. No database, no network, no AI.
// Run: npx tsx scripts/test-photo-posts.ts
import assert from "node:assert/strict"
import { Resvg } from "@resvg/resvg-js"
import jpeg from "jpeg-js"
import * as React from "react"
import { OUT_PX, type ImageFormat } from "../src/lib/image-formats"

// photo-type → … → lib/auth uses React's server-only cache(); outside Next a pass-through is enough.
const react = ((React as unknown as { default?: object }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f

function picture(body: string, w = 1024, h = 1536): Buffer {
  const r = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`).render()
  return Buffer.from(jpeg.encode({ data: Buffer.from(r.pixels), width: r.width, height: r.height }, 90).data)
}
const px = (b: Buffer) => { const d = jpeg.decode(b, { useTArray: true }); return { w: d.width, h: d.height } }

async function main() {
  const { fontFor, isPostFont, renderPhotoPost, renderWordsPost, POST_FONTS } = await import("../src/lib/photo-type")
  const { safeWords } = await import("../src/lib/post-photo")
  let n = 0
  const ok = (name: string) => { n++; console.log(`ok   ${name}`) }

  const HEAD = "Order Mother's Day flowers early"
  assert.equal(safeWords("Order early", HEAD), "Order early")
  assert.equal(safeWords("“Order early.”", HEAD), "Order early")
  assert.equal(safeWords("50% off today", HEAD), HEAD)
  assert.equal(safeWords("", HEAD), "")
  assert.equal(safeWords("Free delivery", "One two three four five six seven eight"), "")
  assert.equal(safeWords("Save 20%", "Save 10% on boiler checks"), "Save 10% on boiler checks")
  ok("words are the headline or a cut of it, never a new claim")

  assert.deepEqual(["Florist", "Coffee shop", "Roofing contractor", "Accounting software", null].map(fontFor), ["soft", "serif", "poster", "grotesk", "grotesk"])
  assert.ok(isPostFont("serif") && !isPostFont("comic") && !isPostFont(null))
  ok("one typeface per trade")

  const calm = picture(`<rect width="1024" height="1536" fill="#c9674a"/><circle cx="420" cy="1150" r="300" fill="#e8c34a"/>`)
  for (const size of Object.keys(OUT_PX) as ImageFormat[]) {
    const p = await renderPhotoPost({ photo: calm, px: { w: 1024, h: 1536 }, words: "Chase invoices less", font: "grotesk", size })
    assert.deepEqual(px(p.jpeg), OUT_PX[size], `photo ${size}`)
    const w = await renderWordsPost({ words: "Chase invoices less", font: "serif", bg: "#1d3b2f", size })
    assert.ok(w, `words ${size}`)
    assert.deepEqual(px(w), OUT_PX[size], `words ${size}`)
  }
  ok("every size comes out at the right number of pixels")

  for (const font of POST_FONTS) {
    const p = await renderPhotoPost({ photo: calm, words: "Order early", font, size: "portrait" })
    assert.ok(p.worded && p.spot?.startsWith("top"), `${font}: words go in the calm top, not over the subject`)
  }
  ok("words sit clear of the subject")

  let stripes = ""
  for (let y = 0; y < 1536; y += 24) for (let x = (y / 24) % 2 ? 24 : 0; x < 1024; x += 48) stripes += `<rect x="${x}" y="${y}" width="24" height="24" fill="#fff"/>`
  const busy = await renderPhotoPost({ photo: picture(`<rect width="1024" height="1536" fill="#111"/>${stripes}`), words: "Order early", font: "grotesk", size: "portrait" })
  assert.equal(busy.worded, false)
  ok("a picture with no calm corner stays wordless")

  console.log(`\n${n} passed`)
}
main().catch((err) => { console.error(err); process.exit(1) })

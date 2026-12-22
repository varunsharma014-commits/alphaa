// The post picture shows the point (lib/card-art.ts): every object draws, and headlines get the right one.
// Run: npx tsx scripts/test-card-art.ts
import assert from "node:assert/strict"
import { Resvg } from "@resvg/resvg-js"
import * as React from "react"
import { ART, CARD_OBJECTS, artSvg, objectFor, pickObject } from "../src/lib/card-art"

// `cache` only exists in React's server build; social-card pulls in lib/auth.
const react = ((React as { default?: unknown }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = (f: unknown) => f

async function main() {
  assert.equal(objectFor("Blank screen at 11pm?"), "blank_screen")
  assert.equal(objectFor("Still losing calls after 8pm?", "missed calls"), "clock")
  assert.equal(objectFor("Missed calls are booked elsewhere"), "missed_call")
  assert.equal(objectFor("Your next cup is waiting"), "cup", "the thing beats the time word")
  assert.equal(objectFor("Zzz qqq", null, undefined), null)
  assert.equal(pickObject("cup", "Blank screen at 11pm?"), "cup", "the writer's pick wins")
  assert.equal(pickObject("a photo of a man", "Blank screen at 11pm?"), "blank_screen", "an unknown pick falls back to the headline")

  const k = { paper: "#ffffff", ink: "#111111", soft: "#cccccc", accent: "#1f5fbf", halo: "#eeeeee", haloOpacity: 1 }
  const { renderCardJpeg } = await import("../src/lib/social-card")
  for (const o of CARD_OBJECTS) {
    const s = artSvg(o, k, { x: 0, y: 0, w: ART.w, h: ART.h })
    assert.ok(!/<text|<image/.test(s), `${o}: no words or outside pictures`)
    assert.ok(new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="480">${s}</svg>`).render().asPng().length > 1500, `${o} draws`)
  }
  const card = { headline: "Blank screen at 11pm?", businessName: "Shop", brand: { logo: null, primary: "#2e7d4f" } }
  for (const f of ["square", "portrait", "story", "link"] as const) {
    const [plain, drawn] = await Promise.all([renderCardJpeg(card as never, f as never), renderCardJpeg({ ...card, object: "blank_screen" } as never, f as never)])
    assert.ok(plain && drawn && !plain.equals(drawn), `${f}: the object is on the card`)
  }
  console.log(`PASS card-art (${CARD_OBJECTS.length} objects)`)
}
main().catch((e) => { console.error(e); process.exit(1) })

// What a competitor's page says about price and offers, and the diff from last read. Pure, offline.
//   npx tsx scripts/test-competitor-offers.ts
import assert from "node:assert/strict"
import { readOffers, mergeOffers, diffOffers, offersYouLack } from "../src/lib/competitor-offers-rules"

let n = 0
const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok", name) }
const AT = "2026-12-01T00:00:00Z"

t("reads prices and offers from page text, ignores scripts", () => {
  const s = readOffers(`<html><script>var p="$5"</script><h1>Spring special: 20% off</h1><p>Basic plan $99/mo. Premium $1,250. Free quote, no hidden fees.</p></html>`, "https://a.com", AT)
  assert.deepEqual(s.prices.map((p) => p.amount), [99, 1250])
  assert.ok(s.offers.includes("20% off")); assert.ok(s.offers.includes("free quote")); assert.ok(s.offers.includes("no hidden fees"))
})
t("no prices on the page means none reported", () => assert.equal(readOffers("<p>Call us today</p>", "x", AT).prices.length, 0))
t("first read is a baseline: no changes", () => {
  const now = readOffers("<p>Plan $99. 10% off</p>", "x", AT)
  assert.deepEqual(diffOffers("Acme", null, now), [])
})
t("diff names what changed, plain-text name", () => {
  const prev = readOffers("<p>Plan $99. 10% off</p>", "x", AT)
  const now = readOffers("<p>Plan $89. Free trial</p>", "x", AT)
  const d = diffOffers("Acme", prev, now).map((c) => c.text).join(" | ")
  assert.match(d, /Acme now shows “free trial”/); assert.match(d, /no longer shows “10% off”/); assert.match(d, /\$89/); assert.match(d, /no longer shows \$99/)
  assert.doesNotMatch(d, /cheaper|undercut|lower/i)
})
t("no change, no lines", () => {
  const a = readOffers("<p>Plan $99</p>", "x", AT)
  assert.deepEqual(diffOffers("Acme", a, readOffers("<p>Plan $99</p>", "x", AT)), [])
})
t("offers you lack, only when your own page was read", () => {
  const theirs = readOffers("<p>Free estimate. Price match</p>", "x", AT)
  assert.deepEqual(offersYouLack("Acme", null, theirs), [])
  const own = readOffers("<p>Free estimate</p>", "y", AT)
  const l = offersYouLack("Acme", own, theirs)
  assert.equal(l.length, 1); assert.match(l[0], /price match/)
})
t("merge dedupes", () => {
  const a = readOffers("<p>Plan $99. 10% off</p>", "a", AT), b = readOffers("<p>Plan $99. 10% off</p>", "b", AT)
  const m = mergeOffers([a, b], AT)
  assert.equal(m.prices.length, 1); assert.equal(m.offers.length, 1); assert.deepEqual(m.pages, ["a", "b"])
})
console.log(`${n} passed`)

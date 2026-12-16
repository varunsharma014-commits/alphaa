// Link requests screen data: drafts, the once-a-day limit, plan gating. Pure.
//   npx tsx scripts/test-mentions-view.ts
import assert from "node:assert/strict"
import { mentionsView, SEARCH_GAP_MS } from "../src/lib/backlinks/mentions-view"

let n = 0
const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok", name) }
const user = { businessName: "Acme Boilers", websiteUrl: "https://acme.example", fullName: "Sam K." }
const m = { url: "https://blog.example/post", host: "blog.example", title: "Best boiler fixers", snippet: null, linked: false as const }
const now = Date.parse("2026-12-16T12:00:00Z")
const snap = (ago: number) => ({ at: new Date(now - ago).toISOString(), unlinked: [m], checked: 9, notes: [] })

t("never searched: can search, no requests", () => {
  const v = mentionsView(user, null, { paid: true, now })
  assert.equal(v.canSearch, true); assert.equal(v.at, null); assert.equal(v.requests.length, 0); assert.equal(v.nextAt, null)
})
t("each page gets a draft that says the owner sends it", () => {
  const v = mentionsView(user, snap(3600e3), { paid: true, now })
  assert.equal(v.requests.length, 1)
  assert.match(v.requests[0].body, /Acme Boilers/); assert.match(v.requests[0].body, /acme\.example/)
  assert.ok(v.requests[0].todo.some((x) => /send it yourself/.test(x)))
})
t("searched under 24h ago: blocked, next time given", () => {
  const v = mentionsView(user, snap(3600e3), { paid: true, now })
  assert.equal(v.canSearch, false); assert.equal(v.nextAt, new Date(now - 3600e3 + SEARCH_GAP_MS).toISOString())
})
t("searched over 24h ago: open again", () => assert.equal(mentionsView(user, snap(SEARCH_GAP_MS + 1), { paid: true, now }).canSearch, true))
t("free plan or no website: cannot search", () => {
  assert.equal(mentionsView(user, null, { paid: false, now }).canSearch, false)
  const v = mentionsView({ ...user, websiteUrl: null }, null, { paid: true, now })
  assert.equal(v.canSearch, false); assert.equal(v.hasSite, false)
})
t("at most 12 drafts", () => {
  const many = { ...snap(1e9), unlinked: Array.from({ length: 20 }, (_, i) => ({ ...m, url: `https://s${i}.example/p` })) }
  assert.equal(mentionsView(user, many, { paid: true, now }).requests.length, 12)
})
console.log(`${n} passed`)

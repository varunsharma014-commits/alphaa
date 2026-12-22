// Social, CRO, analytics, local, PR and lead modules. Pure, offline.
//   npx tsx scripts/test-marketing-checks.ts
import assert from "node:assert/strict"
import { tagUrl, utmProblems } from "../src/lib/utm"
import { checkPost, postFixes, weakFormats, hookBank } from "../src/lib/social/post-checks"
import { classifyIncoming, replyLate, complaintCauses } from "../src/lib/social/engage"
import { bioProblems } from "../src/lib/social/profile-copy"
import { checkPage } from "../src/lib/cro/page-check"
import { sampleSize, verdict } from "../src/lib/cro/experiments"
import { checkHygiene } from "../src/lib/analytics/hygiene"
import { checkGbp, postBody } from "../src/lib/local/gbp-checks"
import { reviewAlerts, askable } from "../src/lib/local/review-alerts"
import { pressRelease, partnerPitch, crisisReply, webinarPlan } from "../src/lib/pr/kit"
import { slowLeads, medianReplyMinutes, qualifyingQuestions, closeRate } from "../src/lib/leads/handling"

let n = 0
const t = (name: string, f: () => void) => { try { f(); n++; console.log("  ok ", name) } catch (e) { console.error("FAIL", name); throw e } }
const codes = (l: { code: string }[]) => l.map((x) => x.code)

t("utm: consistent, keeps owner values, rejects junk", () => {
  assert.equal(tagUrl({ url: "acme.com/book", source: "Instagram", medium: "social", campaign: "Spring Tune Up" }), "https://acme.com/book?utm_source=instagram&utm_medium=social&utm_campaign=spring-tune-up")
  assert.match(tagUrl({ url: "https://a.com/?utm_source=Mine", source: "x", medium: "social", campaign: "c" })!, /utm_source=Mine/)
  assert.equal(tagUrl({ url: "javascript:alert(1)", source: "x", medium: "social", campaign: "c" }), null)
  assert.deepEqual(utmProblems("https://a.com/?utm_source=X"), ["utm_medium is missing", "utm_campaign is missing", "utm_source has capitals"])
})
t("post checks per platform", () => {
  assert.ok(codes(checkPost({ platform: "x", text: "a ".repeat(150) + "#a #b #c" })).includes("too_long"))
  assert.ok(codes(checkPost({ platform: "x", text: "Book now #a #b #c" })).includes("x_hashtags"))
  assert.ok(codes(checkPost({ platform: "instagram", text: "Book a visit #a #b #c #d #e #f", hasImage: true })).includes("ig_hashtags"))
  assert.ok(codes(checkPost({ platform: "instagram", text: "Book a visit", hasImage: false })).includes("ig_media"))
  assert.ok(codes(checkPost({ platform: "linkedin", text: "Read this https://acme.com/x today" })).includes("li_link"))
  assert.ok(codes(checkPost({ platform: "tiktok", text: "Watch this", hasVideo: false })).includes("tt_video"))
  assert.ok(codes(checkPost({ platform: "facebook", text: "Save this", headline: "Too many words in this headline here" })).includes("headline_words"))
  assert.deepEqual(postFixes(checkPost({ platform: "facebook", text: "Call us to book your spring visit today.", headline: "Spring slots now open", link: "https://acme.com/?utm_source=fb&utm_medium=social&utm_campaign=s" })), [])
})
t("post checks match the house rules (lib/creative/hooks.ts)", () => {
  const ig = (tags: string, headline?: string) => codes(checkPost({ platform: "instagram", text: `Book a visit ${tags}`, headline, hasImage: true }))
  assert.ok(ig("#a #b #c #d").includes("ig_hashtags"))
  assert.ok(!ig("#a #b #c").includes("ig_hashtags"))
  assert.ok(codes(checkPost({ platform: "facebook", text: "Book a visit #a #b #c" })).includes("fb_hashtags"))
  for (const h of ["Spring slots open", "New spring slots now open here"]) assert.ok(ig("", h).includes("headline_words"), h)
  for (const h of ["Spring slots now open", "New spring slots now open"]) assert.ok(!ig("", h).includes("headline_words"), h)
  assert.ok(codes(checkPost({ platform: "facebook", text: "word ".repeat(30) })).includes("hook_long"))
})
t("weak formats and hook bank", () => {
  const posts = [...[5, 6, 7, 8, 9, 9].map((s) => ({ format: "tip", score: s })), ...[1, 1, 1].map((s) => ({ format: "quote", score: s }))]
  assert.deepEqual(weakFormats(posts), ["quote"])
  assert.deepEqual(weakFormats(posts.slice(0, 3)), [])
  const hb = hookBank([{ text: "A\nb", score: 1 }, { text: "Best hook\nrest", score: 9 }, { text: "C", score: 2 }, { text: "D", score: 3 }])
  assert.equal(hb[0].hook, "Best hook")
})
t("engage classification", () => {
  const c = { business: "Acme", phone: "555 0100" }
  assert.equal(classifyIncoming("How much for a quote?", c).kind, "lead")
  const k = classifyIncoming("Terrible service, still waiting for a refund", c)
  assert.equal(k.kind, "complaint"); assert.ok(k.moveToPrivate && k.urgent && k.draft)
  assert.equal(classifyIncoming("Check https://spam.biz crypto guaranteed returns", c).kind, "spam")
  assert.equal(classifyIncoming("Love this, amazing work", c).kind, "praise")
  assert.equal(classifyIncoming("What are your hours on holidays?", c).kind, "question")
  assert.ok(replyLate("lead", 6)); assert.equal(replyLate("praise", 6), null)
  assert.equal(complaintCauses(["so late", "rude staff", "late again"])[0].cause, "Late or missed")
})
t("bio rules", () => {
  assert.ok(bioProblems("tiktok", "x".repeat(90)).some((p) => /limit/.test(p)))
  assert.deepEqual(bioProblems("instagram", "Acme Plumbing in Ottawa. Book a visit below.", { business: "Acme Plumbing", city: "Ottawa" }), [])
})
const GOOD = `<html><head><title>Acme Plumbing Ottawa</title><meta name="viewport" content="width=device-width"><meta name="description" content="Plumbers in Ottawa for repairs and installs, since 2009."></head><body><h1>Plumbing repairs in Ottawa</h1><a href="tel:5550100">Call us</a><a href="/book">Book a visit</a><p>Rated 4.9 by customers. Licensed and insured.</p><form><label for="n">Name</label><input id="n"><input aria-label="Phone"><button>Send</button></form><img src="a.jpg" alt="Our van"></body></html>`
t("page check: good page clean, bad page flagged", () => {
  assert.deepEqual(checkPage(GOOD).filter((x) => x.level === "fix"), [])
  const bad = codes(checkPage(`<html><body><h1>a</h1><h1>b</h1><p>${"x".repeat(4000)}</p><a href="/book">Book</a><form>${"<input name=a><input name=b><input name=c><input name=d><input name=e><input name=f>"}</form><img src=a.jpg></body></html>`, { mobileCall: true }))
  for (const c of ["many_h1", "no_viewport", "no_title", "form_long", "form_no_submit", "no_tel_service", "img_alt"]) assert.ok(bad.includes(c), c)
  assert.ok(codes(checkPage(`<body>${"<p>x</p>".repeat(900)}<a href="/b">Book now</a></body>`)).includes("no_cta_top"))
})
t("experiments: sample size and verdict", () => {
  assert.ok(sampleSize(0.05) > 3000 && sampleSize(0.05) < 12000)
  assert.equal(verdict({ a: { visits: 50, wins: 5 }, b: { visits: 60, wins: 20 } }).state, "keep_running")
  assert.equal(verdict({ a: { visits: 1000, wins: 50 }, b: { visits: 1000, wins: 100 } }).state, "b_wins")
  assert.equal(verdict({ a: { visits: 1000, wins: 100 }, b: { visits: 1000, wins: 50 } }).state, "a_wins")
  assert.equal(verdict({ a: { visits: 1000, wins: 50 }, b: { visits: 1000, wins: 52 } }).state, "no_difference")
})
t("analytics hygiene", () => {
  assert.ok(codes(checkHygiene({ hasAnalytics: false, hasConversionEvent: false })).includes("no_analytics"))
  const h = checkHygiene({ hasAnalytics: true, hasConversionEvent: false, events: ["FormSubmit", "page_view"], servesEu: true, crossDomains: ["pay.example.com"] })
  for (const c of ["no_conversion", "event_names", "consent", "cross_domain", "no_standard_event"]) assert.ok(codes(h).includes(c), c)
  assert.ok(h.find((x) => x.code === "no_conversion")!.owner)
})
t("GBP completeness and post body", () => {
  const f = checkGbp({})
  for (const c of ["description", "category", "hours", "services", "photos", "posts", "website", "phone"]) assert.ok(codes(f).includes(c), c)
  assert.ok(f.find((x) => x.code === "description")!.winnieWrites)
  assert.deepEqual(checkGbp({ description: "x".repeat(300), categories: ["a", "b"], hasHours: true, hasSpecialHours: true, services: ["s"], photoCount: 12, hasLogo: true, hasCover: true, lastPostDaysAgo: 3, websiteUrl: "https://a.com", phone: "1" }), [])
  assert.deepEqual(postBody("hi", { ctaUrl: "https://a.com/?utm_source=gbp", ctaType: "BOOK" }).callToAction, { actionType: "BOOK", url: "https://a.com/?utm_source=gbp" })
  assert.equal((postBody("x".repeat(2000), {}).summary as string).length, 1500)
})
t("review alerts and who to ask", () => {
  const now = new Date("2026-12-15T12:00:00Z")
  const a = reviewAlerts([{ id: "1", stars: 2, at: "2026-12-14T10:00:00Z" }, { id: "2", stars: 5, at: "2026-12-14T10:00:00Z" }, { id: "3", stars: 5, at: "2026-12-05T10:00:00Z" }], now)
  assert.deepEqual(a.map((x) => [x.id, x.kind]), [["1", "new_low"], ["3", "unanswered"]])
  assert.deepEqual(askable([{ id: "a", doneAt: "2026-12-10T00:00:00Z" }, { id: "b", doneAt: "2026-12-14T00:00:00Z" }, { id: "c", doneAt: "2026-12-10T00:00:00Z", hasReview: true }, { id: "d", doneAt: "2026-12-10T00:00:00Z", askedAt: "2026-11-30T00:00:00Z" }], now), ["a"])
})
t("PR and partner kits never invent facts", () => {
  const f = { business: "Acme Plumbing" }
  const r = pressRelease(f)
  assert.ok(r.todo.length >= 5 && /\[/.test(r.body))
  assert.doesNotMatch(partnerPitch({ ...f, city: "Ottawa", what: "We fix pipes" }, "Greenfield Realty").body, /\d{3,}/)
  assert.ok(crisisReply(f).todo.some((x) => /lawyer/.test(x)))
  assert.match(webinarPlan(f, "Winter Pipes").body, /Run of show/)
  assert.doesNotMatch(pressRelease({ ...f, news: "We opened a second shop", date: "Dec 1", city: "Ottawa", owner: "Sam", what: "repairs pipes" }).body, /—| - /)
})
t("lead handling", () => {
  const now = new Date("2026-12-15T12:00:00Z")
  assert.deepEqual(slowLeads([{ id: "a", at: "2026-12-15T09:00:00Z" }, { id: "b", at: "2026-12-15T09:00:00Z", firstReplyAt: "2026-12-15T09:10:00Z" }, { id: "c", at: "2026-12-15T11:50:00Z" }], now).map((x) => x.id), ["a"])
  assert.equal(medianReplyMinutes([{ id: "b", at: "2026-12-15T09:00:00Z", firstReplyAt: "2026-12-15T09:10:00Z" }]), 10)
  assert.equal(qualifyingQuestions("Plumber").length, 3)
  assert.equal(closeRate([{ id: "a", at: "", stage: "won" }]).rate, null)
})
console.log(`\n${n} passed`)

// Share, language and noindex basics (doc 08 §8)
{
  const bad = checkPage(`<html><head><meta name="robots" content="noindex"></head><body><h1>Hi</h1></body></html>`, {})
  const codes = bad.map((i) => i.code)
  assert.ok(codes.includes("no_share_tags") && codes.includes("no_lang") && codes.includes("noindex"))
  const good = checkPage(`<html lang="en"><head><meta property="og:title" content="Acme plumbing"><meta property="og:description" content="Fast local plumbers"><meta property="og:image" content="https://a.com/x.jpg"></head><body><h1>Hi</h1></body></html>`, {})
  const gc = good.map((i) => i.code)
  assert.ok(!gc.includes("no_share_tags") && !gc.includes("no_lang") && !gc.includes("noindex"))
  console.log("ok share/lang/noindex checks")
}

// The shared local checks on a customer's reviews, posts, pages and notes. Offline, no network, no DB.   npx tsx scripts/test-local-os.ts
import assert from "node:assert/strict"
import { ALL_LOCAL_CODES, gateGbpPost, gateReply, gateReviewAsk } from "../src/lib/local-os/local-os-core.mjs"
import { autoReplyAllowed, buildLocalConfig, gateAsk, gateListing, healthPool, sayCode, summarise, verticalOf } from "../src/lib/local-os/client"
import { buildAsk } from "../src/lib/learning/review-ask"

const dash = /[\u2013\u2014]/
// Every code has a plain-words line in the agent's voice: no code names, no dashes, no exclamation marks.
for (const code of ALL_LOCAL_CODES) {
  const t = sayCode(code, { detail: "x" })
  assert.ok(t.length > 20, code); assert.ok(!/ERR_|local-os/i.test(t), code); assert.ok(!dash.test(t), code); assert.ok(!t.includes("!"), code)
}

// Review requests: the ask I really write passes with nothing blocking; a business called "Free Spirit Yoga" is not an offer.
const ask = buildAsk({ businessName: "Free Spirit Yoga", ownerName: "Priya", link: "https://g.page/r/abc" })
for (const [text, ch] of [[ask.emailText, "email"], [ask.sms, "sms"], [ask.cardLine, "print_card"]] as const) {
  const g = gateAsk(text, ch, "https://g.page/r/abc", true, ["Free Spirit Yoga", "Priya"])
  assert.equal(g.block, null, `${ch}: ${g.block}`)
}
// A person must still look at what a pattern cannot prove (reward, script, quota): reported as unchecked, not passed.
const e = gateAsk(ask.emailText, "email", "https://g.page/r/abc", true, ["Free Spirit Yoga", "Priya"])
assert.ok(e.needsPerson); assert.ok(e.unchecked >= 2)
assert.ok(e.report.unchecked.some((u) => u.code === "ERR_LOCAL_MISSING_ASK_CONSENT"), "consent for a text or email is not stored here, so it is unchecked")
// Yelp never appears in an ask, in any wording; the kill switch does not let it through as a pass, only as a warning.
const y = gateAsk("If you enjoyed your visit, a quick note on Yelp would help.", "email", null, true)
assert.ok(y.block); assert.match(y.block!, /Yelp does not allow/); assert.ok(!/ERR_/.test(y.block!))
const yOff = gateAsk("Find us on Yelp", "email", "https://www.yelp.com/biz/x", false)
assert.equal(yOff.block, null); assert.ok(yOff.warnings.some((w) => /Yelp does not allow/.test(w)))
assert.ok(!/yelp/i.test(ask.emailText + ask.sms + ask.cardLine + ask.subject), "the built ask never names Yelp")
assert.ok(gateAsk("Leave a review and get 10 percent off.", "email", null, true).block)

// Replies: 1 to 3 stars never post on their own; 4 and 5 can.
assert.deepEqual([1, 2, 3, 4, 5].map(autoReplyAllowed), [false, false, false, true, true])
for (const stars of [1, 2, 3]) {
  const r = gateReply({ stars, text: "Thank you for telling us. Please call us at 555-0100.", post_mode: "auto" }, {}, {})
  assert.deepEqual(r.blockers.map((b) => b.code), ["ERR_LOCAL_NEGATIVE_AUTOPOST"])
  assert.match(summarise(r, true).block!, /never post replies to bad reviews on my own/)
}
const five = summarise(gateReply({ stars: 5, text: "Thank you, we are glad you came by. Priya", post_mode: "auto", regulated_vertical: "none" }, {}, {}), true)
assert.equal(five.block, null)
// The owner tapping approve on a 2 star reply is fine; the spam or wrong-business check is not recorded here, so it is unchecked.
const two = summarise(gateReply({ stars: 2, text: "Thank you for telling us. Please call us at 555-0100. Priya", post_mode: "manual", approval: "owner", regulated_vertical: "none" }, {}, {}), true)
assert.equal(two.block, null); assert.ok(two.report.unchecked.some((u) => u.code === "ERR_LOCAL_NEGATIVE_AUTOPOST"))
// A reply that gives private detail or argues is held, in plain words.
assert.match(summarise(gateReply({ stars: 4, text: "Thank you. We hope your facial on 3 December was lovely.", post_mode: "manual", approval: "owner", regulated_vertical: "none" }, {}, {}), true).block!, /held this reply/)

// Business kind read from the type I saved: unknown stays unknown (unchecked), never a pass.
assert.equal(verticalOf(null), undefined); assert.equal(verticalOf("Plumber"), "none"); assert.equal(verticalOf("Physiotherapy clinic"), "health")
assert.equal(verticalOf("Family dentist"), "health"); assert.equal(verticalOf("Vape shop"), "age_restricted"); assert.equal(verticalOf("Immigration lawyer"), "legal"); assert.equal(verticalOf("Mortgage broker"), "finance")
const cfg = buildLocalConfig({ user: { businessName: "Summit Physio", businessType: "Physiotherapy clinic", city: "Ottawa", websiteUrl: null }, phone: "555-0100" })
assert.equal(cfg.regulated_vertical, "health"); assert.equal(cfg.health_reply_pool?.length, 3); assert.equal(cfg.business_type, undefined, "business type is not stored, so not invented")
assert.equal(cfg.hidden_address, undefined); assert.equal(cfg.locale, undefined); assert.equal(cfg.consent_records, undefined); assert.equal(cfg.owner_facts_allowlist, undefined)
assert.deepEqual(buildLocalConfig({ user: { businessName: "A", businessType: "Clinic", city: null, websiteUrl: null } }).health_reply_pool, [], "no phone on file: no zero-detail reply can be made")
// Health: only the zero-detail pool posts. Today's AI-written reply is held.
const pool = healthPool("555-0100")
assert.equal(summarise(gateReply({ stars: 5, text: pool[0], post_mode: "manual", approval: "owner", regulated_vertical: "health" }, cfg, {}), true).block, null)
const hb = summarise(gateReply({ stars: 5, text: "Thank you, Dana. We are glad your knee is better. Priya", post_mode: "manual", approval: "owner", regulated_vertical: "health" }, cfg, {}), true)
assert.match(hb.block!, /health business/)
// Owner facts: when the app has facts, a made-up ranking in a post is held; with none stored it is unchecked, not passed.
const withFacts = buildLocalConfig({ user: { businessName: "Harbour Bakery", businessType: "Bakery", city: "Springfield", websiteUrl: null }, facts: [{ label: "Open since", value: "2019" }] })
const made = summarise(gateGbpPost({ text: "Voted best bakery in town. Over 5,000 loaves sold.", human_review: { by: "owner" } }, withFacts, {}), true)
assert.match(made.block!, /claim I cannot find/)
const noFacts = summarise(gateGbpPost({ text: "Fresh bread every morning.", human_review: { by: "owner" } }, buildLocalConfig({ user: { businessName: "H", businessType: "Bakery", city: null, websiteUrl: null } }), {}), true)
assert.equal(noFacts.block, null); assert.ok(noFacts.report.unchecked.some((u) => u.code === "ERR_LOCAL_INVENTED_CLAIM"))

// Google posts: typed contact details are held; a regulated business post needs a person; an automatic one never gets that.
assert.match(summarise(gateGbpPost({ text: "Open late. Call 555-0101 or write hello@x.example.com", human_review: { by: "owner" } }, {}, {}), true).block!, /Call now button/)
const plain = buildLocalConfig({ user: { businessName: "Maple", businessType: "Plumber", city: null, websiteUrl: null } })
assert.equal(summarise(gateGbpPost({ text: "Furnace tune-ups booked this week.", human_review: null }, plain, {}), true).block, null)
const legal = buildLocalConfig({ user: { businessName: "L", businessType: "Immigration lawyer", city: null, websiteUrl: null } })
assert.match(summarise(gateGbpPost({ text: "New hours this month.", human_review: null }, legal, {}), true).block!, /regulated/)
assert.equal(summarise(gateGbpPost({ text: "New hours this month.", human_review: { by: "owner" } }, legal, {}), true).block, null)
// Photos: a stock image and an AI-made team photo are held.
assert.ok(summarise(gateGbpPost({ text: "Hello", image: { source: "stock library", taken_on_site: false } }, plain, {}), true).block)
assert.ok(summarise(gateGbpPost({ text: "Hello", image: { generated_by: "image model", kind: "team photo" } }, plain, {}), true).block)

// Listing edits: not written to Google today; ready when they are.
assert.match(gateListing({ signageName: "Maple Ridge Plumbing", proposedName: "Maple Ridge Plumbing | Best Emergency Plumber" }, true).block!, /extra keywords/)
assert.match(gateListing({ proposedDescription: "Order at www.x.com, 20% off" }, true).block!, /link or a price/)

// Kill switch: blockers become warnings, nothing stops (except the rule that a bad review is never answered on its own, which is in autoReplyAllowed).
const off = summarise(gateReply({ stars: 1, text: "Thanks.", post_mode: "auto" }, {}, {}), false)
assert.equal(off.block, null); assert.ok(off.warnings.some((w) => /never post replies/.test(w)))
console.log("local-os: all checks passed")

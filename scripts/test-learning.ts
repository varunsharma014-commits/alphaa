// Unit tests for "the app learns" (lib/learning): fact capture from [bracket] fills, source
// precedence (owner wins), the prompt block, website fact verification, style-rule distillation
// gating (2+ edits), feedback → planner suppression, the 3-rejections flag, the season picker,
// review quotes/themes and the review request kit (text + QR).
// No database, no AI, nothing sent. Run: npx tsx scripts/test-learning.ts
import assert from "node:assert/strict"
import { EMPTY_STORE, addDate, bracketFills, cleanLabel, editFact, factKey, factsBlock, factsNumbersText, kindOf, removeFact, upsertFact, verifiedSiteFacts, type FactStore } from "../src/lib/learning/facts-rules"
import { decideRule, gateRules, isSuppressed, learnedText, plannerAvoidText, rejectionStreak, sameTopic, signalRules, summarizeEdit, suppressedTopics, type EditRecord, type FeedbackRecord, type LearnedRule } from "../src/lib/learning/rules"
import { easter, longDate, momentDate, upcomingSeasons } from "../src/lib/learning/seasons"
import { firstName, gateThemes, quoteCards, quoteFrom, quotePost, themeFacts } from "../src/lib/learning/reviews-rules"
import { buildAsk, printCardHtml, qrSvg, validReviewLink } from "../src/lib/learning/review-ask"
import { allowedNumbers, numberProblems } from "../src/lib/content-check"
import { hasPlaceholders } from "../src/lib/brackets"

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
  await fn()
  passed++
  console.log(`ok - ${name}`)
}
const D = (s: string) => new Date(`${s}T12:00:00Z`)
const fb = (o: Partial<FeedbackRecord> & { itemId: string }): FeedbackRecord => ({ id: `${o.kind ?? "blog"}:${o.itemId}`, kind: "blog", verdict: "down", at: "2026-11-20T10:00:00.000Z", ...o })

async function main() {
  // ── 1. Facts ──────────────────────────────────────────────────────────────────────────────
  await test("bracket fills: a replaced [placeholder] becomes label + value", () => {
    const before = "Our furnace tune-up costs [your price for a tune-up] and we are open [your opening hours]. Call [phone number] to book."
    const after = "Our furnace tune-up costs $129 and we are open Mon to Fri 8am to 6pm. Call 613 555 0134 to book."
    const f = bracketFills(before, after)
    assert.deepEqual(f.map((x) => [x.label, x.value, x.kind]), [
      ["Price for a tune-up", "$129", "price"],
      ["Opening hours", "Mon to Fri 8am to 6pm", "hours"],
      ["Phone number", "613 555 0134", "phone"],
    ])
    assert.equal(f[0].placeholder, "your price for a tune-up")
  })

  await test("bracket fills: punctuation around the placeholder stays out of the value; markdown survives", () => {
    const f = bracketFills("## Pricing\n\nWe have served Ottawa for [number of years in business].\n\n- Warranty: [your warranty].", "## Pricing\n\nWe have served Ottawa for 15 years.\n\n- Warranty: 2 years on parts.")
    assert.deepEqual(f.map((x) => [x.kind, x.value]), [["years", "15 years"], ["guarantee", "2 years on parts"]])
  })

  await test("bracket fills: nothing is learned from rewrites, links, [check: …] flags, deletions or an untouched placeholder", () => {
    assert.deepEqual(bracketFills("Read [our guide](https://x.com/a) today.", "Read [the guide](https://x.com/a) today."), [])
    assert.deepEqual(bracketFills("We have [check: 25 years] of experience.", "We have 25 years of experience."), [])
    assert.deepEqual(bracketFills("Prices start at [your starting price]. Call us.", "Call us."), [])
    assert.deepEqual(bracketFills("Prices start at [your starting price].", "Prices start at [your starting price]. Call today."), [])
    // The owner rewrote the whole sentence: not a clean fill, so no fact is guessed.
    assert.deepEqual(bracketFills("Our team of [number of technicians] is ready.", "Six licensed people work here and every one of them is ready to help you."), [])
    // A value that is still a placeholder is not a fact.
    assert.deepEqual(bracketFills("Open [your hours].", "Open [hours TBD]."), [])
    assert.deepEqual(bracketFills("No brackets here.", "No brackets there."), [])
  })

  await test("kinds and keys: one-per-business kinds share a key, prices are per item", () => {
    assert.equal(kindOf("your opening hours"), "hours")
    assert.equal(kindOf("booking link"), "booking")
    assert.equal(kindOf("number of years in business"), "years")
    assert.equal(kindOf("price of a cleaning"), "price")
    assert.equal(kindOf("areas you serve"), "area")
    assert.equal(kindOf("owner's name"), "team")
    assert.equal(kindOf("favourite colour"), "other")
    assert.equal(factKey("hours", "Opening hours"), factKey("hours", "Hours you are open"))
    assert.notEqual(factKey("price", "Price of a cleaning"), factKey("price", "Price of whitening"))
    assert.equal(factKey("price", "Your price of a cleaning"), factKey("price", "price of a cleaning"))
    assert.equal(cleanLabel("[insert your service area]"), "Service area")
  })

  await test("source precedence: owner wins over profile and website, in any order", () => {
    let s: FactStore = EMPTY_STORE
    let r = upsertFact(s, { label: "Opening hours", value: "9 to 5", source: "site" })
    assert.equal(r.result, "new"); s = r.store
    r = upsertFact(s, { label: "Opening hours", value: "Mon to Fri 8am to 6pm", source: "owner", answered: "[your opening hours]" })
    assert.equal(r.result, "changed"); s = r.store
    assert.equal(s.facts.length, 1)
    assert.equal(s.facts[0].value, "Mon to Fri 8am to 6pm")
    assert.equal(s.facts[0].answered, "[your opening hours]")
    // The website can't take it back, nor can the profile.
    r = upsertFact(s, { label: "Hours", value: "24/7", source: "site" })
    assert.equal(r.result, "kept"); assert.equal(r.store.facts[0].value, "Mon to Fri 8am to 6pm")
    r = upsertFact(s, { label: "Hours", value: "10 to 4", source: "profile" })
    assert.equal(r.result, "kept")
    // Profile beats website; the owner's newest answer replaces their older one.
    let t = upsertFact(EMPTY_STORE, { label: "Phone", value: "111", source: "site" }).store
    t = upsertFact(t, { label: "Phone", value: "222", source: "profile" }).store
    assert.equal(t.facts[0].value, "222")
    assert.equal(upsertFact(t, { label: "Phone", value: "111", source: "site" }).result, "kept")
    t = upsertFact(t, { label: "Phone", value: "333", source: "owner" }).store
    t = upsertFact(t, { label: "Phone", value: "444", source: "owner" }).store
    assert.equal(t.facts.length, 1); assert.equal(t.facts[0].value, "444")
    // Empty or bracketed values are never saved.
    assert.equal(upsertFact(t, { label: "Guarantee", value: "  ", source: "owner" }).fact, null)
    assert.equal(upsertFact(t, { label: "Guarantee", value: "[add it]", source: "owner" }).fact, null)
  })

  await test("delete: a website fact the owner deleted stays gone until the owner says it again; edits become the owner's", () => {
    let s = upsertFact(EMPTY_STORE, { label: "Years in business", value: "Since 1999", source: "site" }).store
    s = removeFact(s, s.facts[0].id)
    assert.equal(s.facts.length, 0)
    assert.equal(upsertFact(s, { label: "Years in business", value: "Since 1999", source: "site" }).result, "kept")
    s = upsertFact(s, { label: "Years in business", value: "Since 2001", source: "owner" }).store
    assert.equal(s.facts[0].value, "Since 2001")
    let e = upsertFact(EMPTY_STORE, { label: "Service area", value: "Ottawa", source: "site" }).store
    e = editFact(e, e.facts[0].id, { value: "Kanata and Stittsville" })
    assert.equal(e.facts[0].source, "owner"); assert.equal(e.facts[0].value, "Kanata and Stittsville")
  })

  await test("prompt block: owner facts first, key dates listed, and number checks accept owner facts", () => {
    let s = upsertFact(EMPTY_STORE, { label: "Years in business", value: "Since 2009", source: "site" }).store
    s = upsertFact(s, { label: "Price of a furnace tune-up", value: "$129", source: "owner" }).store
    s = addDate(s, { label: "Anniversary sale", month: 6, day: 12 })
    const block = factsBlock(s)
    assert.match(block, /WHAT I KNOW ABOUT THIS BUSINESS/)
    assert.ok(block.indexOf("$129") < block.indexOf("Since 2009"), "owner fact comes first")
    assert.match(block, /Anniversary sale: June 12/)
    assert.equal(factsBlock(EMPTY_STORE), "")
    // A post that states the owner's price passes the number check only when the facts are a source.
    const post = "## What does a furnace tune-up cost?\n\nA tune-up costs $129 and takes about an hour."
    assert.deepEqual(numberProblems(post, allowedNumbers(["Business: Acme"])), ["$129"])
    assert.deepEqual(numberProblems(post, allowedNumbers(["Business: Acme", factsNumbersText(s)])), [])
    assert.equal(hasPlaceholders(block.split("\n").slice(1).join("\n")), false, "the fact lines carry no brackets")
    assert.equal(addDate(s, { label: "Bad", month: 2, day: 30 }), s, "Feb 30 is refused")
  })

  await test("website facts: only facts quoted word for word from the page, with their numbers in the quote", () => {
    const page = "Family owned since 1987. Open Monday to Friday, 8am to 5pm. Furnace tune-ups from $99. Call 613-555-0100."
    const ok = verifiedSiteFacts([
      { kind: "years", label: "Founded", value: "1987", quote: "Family owned since 1987" },
      { kind: "hours", label: "Opening hours", value: "Monday to Friday, 8am to 5pm", quote: "Open Monday to Friday, 8am to 5pm." },
      { kind: "price", label: "Furnace tune-up", value: "$89", quote: "Furnace tune-ups from $99" }, // value's number isn't in the quote
      { kind: "awards", label: "Award", value: "Best of Ottawa 2024", quote: "Voted Best of Ottawa 2024" }, // not on the page
      { kind: "phone", label: "Phone", value: "613-555-0100", quote: "Call 613-555-0100." },
    ], page)
    assert.deepEqual(ok.map((f) => f.label), ["Founded", "Opening hours", "Phone"])
  })

  // ── 2. Learning from edits ────────────────────────────────────────────────────────────────
  const edit = (id: string, before: string, after: string, kind: EditRecord["kind"] = "gbp") => summarizeEdit(kind, id, before, after)!

  await test("edits: a summary keeps what changed; fills alone are not a style edit", () => {
    const e = edit("p1", "Spring is here! Book your tune-up today! We can't wait to see you.", "Spring is here. Book your tune-up today.")
    assert.equal(e.id, "gbp:p1")
    assert.deepEqual(e.signals.bangs, [2, 0])
    assert.ok(e.changes.length >= 1)
    assert.equal(summarizeEdit("blog", "d1", "We open at [your hours].", "We open at 8am."), null, "only a placeholder was filled")
    assert.equal(summarizeEdit("blog", "d1", "Same text.", "Same text."), null)
  })

  await test("rule gating: ONE edit never makes a rule; the same change in 2+ edits does, with its evidence", () => {
    const one = [edit("p1", "Big news! We are open late!", "Big news. We are open late.")]
    assert.deepEqual(signalRules(one, []), [], "one edit is not a pattern")
    const two = [...one, edit("p2", "Thank you, Ottawa! See you soon!", "Thank you, Ottawa. See you soon.", "social")]
    const props = signalRules(two, [])
    assert.equal(props.length, 1)
    assert.match(props[0].noticed, /exclamation marks from 2 drafts/)
    const g = gateRules([], props, { edits: two, feedback: [] })
    assert.equal(g.added.length, 1)
    assert.deepEqual(g.added[0].evidence.sort(), ["gbp:p1", "social:p2"])
    assert.equal(g.added[0].status, "new")
    // A new rule is a suggestion: nothing is written differently until the owner taps Keep.
    assert.equal(learnedText(g.rules), "", "a rule waiting for Keep never reaches a prompt")
    const kept = decideRule(g.rules, g.added[0].id, true)
    assert.equal(kept[0].status, "kept")
    assert.match(learnedText(kept), /Don't use exclamation marks\./)
    assert.equal(learnedText(decideRule(kept, g.added[0].id, false)), "", "Don't do that takes it back out")
  })

  await test("rule gating: a model proposal needs 2 real, distinct ids; invented ids, numbers and repeats are dropped; max 5", () => {
    const edits = [edit("a", "Our affordable plans fit any budget and suit everyone.", "Our fair plans fit any budget and suit everyone."), edit("b", "An affordable way to stay warm this winter season.", "A fair way to stay warm this winter season."), edit("c", "Short text here now.", "Short text here today.")]
    const known = { edits, feedback: [] }
    const p = (rule: string, evidence: string[]) => ({ rule, noticed: `You changed this in ${evidence.length} drafts.`, evidence, by: "model" as const })
    assert.equal(gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a", "gbp:b"])], known).added.length, 1)
    assert.equal(gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a"])], known).added.length, 0, "one edit")
    assert.equal(gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a", "gbp:a"])], known).added.length, 0, "the same edit twice")
    assert.equal(gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a", "gbp:zzz"])], known).added.length, 0, "an id that doesn't exist")
    assert.equal(gateRules([], [p("Always quote 25 years of experience.", ["gbp:a", "gbp:b"])], known).added.length, 0, "a number is a fact, not style")
    assert.equal(gateRules([], [p("Be better.", ["gbp:a", "gbp:b"]), p("x", ["gbp:a", "gbp:b"])], known).added.length, 1, "too short to be a rule is dropped")
    // Dashes never reach owner copy.
    assert.doesNotMatch(gateRules([], [p("Keep it plain — no slang at all.", ["gbp:a", "gbp:b"])], known).added[0].rule, /—/)
    // A rule the owner turned off is never proposed again, in any wording that says the same.
    const off: LearnedRule[] = decideRule(gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a", "gbp:b"])], known).rules, gateRules([], [p("Say 'fair', never 'affordable'.", ["gbp:a", "gbp:b"])], known).rules[0].id, false)
    assert.equal(off[0].status, "off")
    assert.equal(gateRules(off, [p("Never say 'affordable', say 'fair'.", ["gbp:a", "gbp:b"])], known).added.length, 0)
    assert.equal(learnedText(off), "", "a rule that is off never reaches a prompt")
    // At most 5 in use.
    const many = ["Start with the customer's problem.", "End with the phone number.", "Use short sentences only.", "Name the neighbourhood early.", "Skip the greeting line.", "Avoid slang words entirely.", "Mention the guarantee last."].map((r) => p(r, ["gbp:a", "gbp:b"]))
    assert.equal(gateRules([], many, known).rules.filter((r) => r.status !== "off").length, 5)
  })

  await test("rules from signals: shorter drafts + 'too long' feedback count together; price cuts need 2 edits", () => {
    const long = "We offer a full range of services for every home in the city and we are proud of the work that our team does each and every day for our many loyal customers across the whole region, in every season of the year without exception."
    const edits = [edit("s1", long, "We serve every home in the city.", "social")]
    const feedback = [fb({ itemId: "x1", reason: "too_long", verdict: "deleted" })]
    const props = signalRules(edits, feedback)
    assert.equal(props.length, 1)
    assert.match(props[0].rule, /Write shorter/)
    assert.deepEqual(props[0].evidence, ["social:s1", "fb:blog:x1"])
    assert.equal(gateRules([], props, { edits, feedback }).added.length, 1)
    const price = [edit("q1", "Tune-ups from $99 this month only.", "Tune-ups this month only."), edit("q2", "Get 20% off your first visit with us.", "Book your first visit with us.")]
    assert.ok(signalRules(price, []).some((r) => /Never mention prices/.test(r.rule)))
    assert.ok(!signalRules(price.slice(0, 1), []).some((r) => /prices/.test(r.rule)))
  })

  // ── 3. Feedback ───────────────────────────────────────────────────────────────────────────
  await test("planner suppression: 'not relevant' twice on the same topic stops it; once does not", () => {
    const now = D("2026-11-30")
    const f = [
      fb({ itemId: "1", reason: "not_relevant", topic: "Commercial HVAC maintenance contracts" }),
      fb({ itemId: "2", reason: "not_relevant", topic: "HVAC maintenance contracts for commercial buildings", verdict: "deleted" }),
      fb({ itemId: "3", reason: "not_relevant", topic: "Duct cleaning before winter" }),
      fb({ itemId: "4", reason: "too_long", topic: "Heat pump rebates in Ontario" }),
      fb({ itemId: "5", reason: "too_long", topic: "Heat pump rebates explained" }),
      fb({ itemId: "6", verdict: "up", topic: "Commercial HVAC maintenance contracts" }),
    ]
    const sup = suppressedTopics(f, now)
    assert.equal(sup.length, 1)
    assert.ok(isSuppressed("Why commercial HVAC maintenance contracts pay off", sup))
    assert.ok(!isSuppressed("Duct cleaning before winter", sup), "one 'not relevant' is not a pattern")
    assert.ok(!isSuppressed("Heat pump rebates in Ontario", sup), "'too long' is about the writing, not the topic")
    assert.ok(!isSuppressed("How to pick a furnace filter", sup))
    assert.match(plannerAvoidText(sup, f, now), /Never propose them/)
    // Old feedback ages out.
    assert.deepEqual(suppressedTopics(f.map((x) => ({ ...x, at: "2025-01-01T00:00:00.000Z" })), now), [])
    assert.ok(sameTopic("Furnace repair costs in Ottawa", "What furnace repair costs in Ottawa"))
    assert.ok(!sameTopic("Furnace repair costs", "Wedding photography tips"))
  })

  await test("3 rejections in a row flag the account; a thumbs up or an approval in between does not", () => {
    const at = (d: number) => `2026-11-${String(d).padStart(2, "0")}T10:00:00.000Z`
    const three = [fb({ itemId: "1", at: at(1) }), fb({ itemId: "2", at: at(2), verdict: "deleted" }), fb({ itemId: "3", at: at(3) })]
    assert.equal(rejectionStreak(three).flagged, true)
    assert.equal(rejectionStreak(three.slice(0, 2)).flagged, false)
    assert.equal(rejectionStreak([...three.slice(0, 2), fb({ itemId: "9", at: at(3), verdict: "up" })]).flagged, false)
    assert.equal(rejectionStreak([fb({ itemId: "0", at: at(1), verdict: "up" }), ...three.map((x, i) => ({ ...x, at: at(i + 2) }))]).flagged, true, "older praise doesn't cancel a new streak")
    assert.equal(rejectionStreak(three, [at(2)]).flagged, false, "the owner approved something after the first rejection")
    assert.equal(rejectionStreak(three, ["2026-10-01T00:00:00.000Z"]).flagged, true, "an approval before the streak doesn't count")
  })

  // ── 4. Seasons ────────────────────────────────────────────────────────────────────────────
  await test("calendar maths: computed holidays land on the right dates", () => {
    assert.equal(longDate(momentDate("thanksgiving-us", 2026)!), "Thursday, November 26, 2026")
    assert.equal(longDate(momentDate("small-business-saturday", 2026)!), "Saturday, November 28, 2026")
    assert.equal(longDate(momentDate("black-friday", 2026)!), "Friday, November 27, 2026")
    assert.equal(longDate(momentDate("thanksgiving-ca", 2026)!), "Monday, October 12, 2026")
    assert.equal(longDate(momentDate("victoria-day", 2026)!), "Monday, May 18, 2026")
    assert.equal(longDate(momentDate("victoria-day", 2027)!), "Monday, May 24, 2027")
    assert.equal(longDate(momentDate("memorial-day", 2026)!), "Monday, May 25, 2026")
    assert.equal(longDate(momentDate("mothers-day", 2027)!), "Sunday, May 9, 2027")
    assert.equal(longDate(momentDate("labour-day", 2026)!), "Monday, September 7, 2026")
    assert.equal(longDate(easter(2026)), "Sunday, April 5, 2026")
    assert.equal(longDate(easter(2027)), "Sunday, March 28, 2027")
    assert.equal(longDate(momentDate("good-friday", 2026)!), "Friday, April 3, 2026")
  })

  await test("season picker: dated facts 2 to 3 weeks ahead, by country and business type", () => {
    const nov9 = upcomingSeasons({ country: "us", businessType: "Gift shop", now: D("2026-11-09") })
    const sbs = nov9.find((f) => f.key === "season:date:small-business-saturday")
    assert.ok(sbs, "Small Business Saturday is inside the 21 day lead")
    assert.match(sbs!.text, /Small Business Saturday is Saturday, November 28, 2026 \(in 19 days\)/)
    assert.ok(nov9.some((f) => f.key === "season:date:thanksgiving-us"))
    assert.ok(nov9.some((f) => f.key === "season:date:black-friday"), "a shop gets Black Friday")
    assert.ok(nov9.every((f) => f.days <= 21))
    // Too early: nothing about Thanksgiving a month and a half out.
    assert.ok(!upcomingSeasons({ country: "us", businessType: "Gift shop", now: D("2026-10-01") }).some((f) => /thanksgiving-us|black-friday/.test(f.key)))
    // A plumber doesn't get Black Friday; Canada doesn't get US Thanksgiving but gets its own.
    assert.ok(!upcomingSeasons({ country: "us", businessType: "Plumber", now: D("2026-11-09") }).some((f) => f.key === "season:date:black-friday"))
    const ca = upcomingSeasons({ country: "ca", businessType: "Dental clinic", now: D("2026-09-25"), max: 10 })
    assert.ok(ca.some((f) => f.key === "season:date:thanksgiving-ca"))
    assert.ok(!ca.some((f) => f.key === "season:date:thanksgiving-us" || f.key === "season:date:columbus"))
    // A date tomorrow is too late to plan for.
    assert.ok(!upcomingSeasons({ country: "us", businessType: "Gift shop", now: D("2026-11-27") }).some((f) => f.key === "season:date:small-business-saturday"))
  })

  await test("season picker: busy seasons per business type, the owner's own dates first, unknown countries get only those", () => {
    const hvac = upcomingSeasons({ country: "ca", businessType: "HVAC contractor", now: D("2026-05-01"), max: 10 })
    const cool = hvac.find((f) => f.key === "season:busy:hvac-cooling")
    assert.ok(cool); assert.match(cool!.text, /usually starts around May 15 \(in 14 days\)/)
    assert.ok(!hvac.some((f) => f.key === "season:busy:tax-ca"), "an HVAC company has no tax season")
    const under = upcomingSeasons({ country: "us", businessType: "Heating and cooling", now: D("2026-05-25"), max: 10 }).find((f) => f.key === "season:busy:hvac-cooling")
    assert.match(under!.text, /is usually under way now/)
    const tax = upcomingSeasons({ country: "ca", businessType: "Accounting firm", now: D("2026-02-01"), max: 10 })
    assert.ok(tax.some((f) => f.key === "season:busy:tax-ca") && !tax.some((f) => f.key === "season:busy:tax-us"))
    const wrap = upcomingSeasons({ country: "us", businessType: "Gym", now: D("2026-12-10"), max: 10 })
    assert.ok(wrap.some((f) => f.key === "season:busy:gym-new-year"), "a season that wraps over New Year")
    const own = upcomingSeasons({ country: "ca", businessType: "Bakery", now: D("2026-06-01"), ownerDates: [{ id: "d1", label: "Our 10th anniversary", month: 6, day: 12, at: "" }] })
    assert.equal(own[0].key, "season:own:d1")
    assert.match(own[0].text, /Our 10th anniversary is Friday, June 12, 2026 \(in 11 days\)/)
    const uk = upcomingSeasons({ country: "gb", businessType: "Bakery", now: D("2026-06-01"), ownerDates: [{ id: "d1", label: "Our 10th anniversary", month: 6, day: 12, at: "" }] })
    assert.deepEqual(uk.map((f) => f.key), ["season:own:d1"])
    // Every number in a fact is one the planner may repeat: the text itself is the source.
    for (const f of [...hvac, ...own]) assert.ok(!/\[|\]/.test(f.text))
  })

  // ── 5. Reviews as content + review requests ───────────────────────────────────────────────
  await test("review quotes: word for word, first name only, never a bad or unsafe one", () => {
    assert.equal(firstName("Sarah Thompson"), "Sarah")
    assert.equal(firstName("A Google user"), null)
    assert.equal(firstName("J"), null)
    assert.equal(firstName("xX_Dragon_99"), null)
    assert.equal(quoteFrom("Fast, friendly and fair. Would use again."), "Fast, friendly and fair. Would use again.")
    assert.equal(quoteFrom("ok"), null)
    assert.equal(quoteFrom("Call me at 613 555 0100 for details about my experience with them."), null)
    const reviews = [
      { id: "r1", authorName: "Sarah Thompson", rating: 5, comment: "They came the same day and fixed our furnace in an hour.", publishedAt: "2026-11-01" },
      { id: "r2", authorName: "Mike B", rating: 2, comment: "Slow to respond and the price went up twice.", publishedAt: "2026-11-02" },
      { id: "r3", authorName: "A Google user", rating: 5, comment: "Honest advice and a cheap fix for our heat pump.", publishedAt: "2026-11-03" },
      { id: "r4", authorName: "Lee", rating: 4, comment: null, publishedAt: "2026-11-04" },
    ]
    const cards = quoteCards(reviews)
    assert.deepEqual(cards.map((c) => [c.reviewId, c.name]), [["r3", null], ["r1", "Sarah"]])
    assert.deepEqual(quoteCards(reviews, ["cheap"]).map((c) => c.reviewId), ["r1"], "the owner's banned word keeps a quote out")
    const post = quotePost(cards[1], "Acme Heating")
    assert.ok(post.text.includes("“They came the same day and fixed our furnace in an hour.”"))
    assert.match(post.text, /Sarah, in a Google review of Acme Heating/)
    assert.ok(!post.text.includes("Thompson"), "never the surname")
    assert.ok(post.headline.split(/\s+/).length <= 5)
    assert.doesNotMatch(post.text, /[—–]/)
  })

  await test("praise themes: 2+ reviews and a verbatim quote, or the theme is dropped", () => {
    const reviews = [
      { id: "a", authorName: "Sarah T", rating: 5, comment: "They came the same day and were very friendly.", publishedAt: "2026-11-01" },
      { id: "b", authorName: "Omar", rating: 5, comment: "Same day service, great price.", publishedAt: "2026-11-02" },
      { id: "c", authorName: "Li", rating: 4, comment: "Friendly team and clear about the cost.", publishedAt: "2026-11-03" },
    ]
    const t = gateThemes([
      { theme: "same day service", reviews: [0, 1], quote: "They came the same day", quoteFrom: 0 },
      { theme: "friendly staff", reviews: [0, 2, 2], quote: "Friendly team and clear about the cost.", quoteFrom: 2 },
      { theme: "great price", reviews: [1], quote: "great price", quoteFrom: 1 }, // one review
      { theme: "clean work", reviews: [0, 1], quote: "They left the place spotless", quoteFrom: 0 }, // invented quote
      { theme: "5 star work", reviews: [0, 1], quote: "They came the same day", quoteFrom: 0 }, // a number in the theme
      { theme: "fast arrival", reviews: [0, 7], quote: "They came the same day", quoteFrom: 0 }, // a review that doesn't exist
    ], reviews)
    assert.deepEqual(t.map((x) => [x.theme, x.count]), [["same day service", 2], ["friendly staff", 2]])
    const facts = themeFacts({ themes: t, of: 3, at: "" })
    assert.equal(facts[0].key, "review:theme:t1")
    assert.match(facts[0].text, /2 of your last 3 Google reviews with a comment praise your same day service/)
    assert.deepEqual(themeFacts(null), [])
  })

  await test("review request kit: neutral ask, a text that fits, a real QR code and a printable card", () => {
    const link = "https://g.page/r/CabcdefGHIJ/review"
    const a = buildAsk({ businessName: "Acme Heating", ownerName: "Dana", link })
    assert.ok(a.emailText.includes(link) && a.emailText.includes("Acme Heating") && a.emailText.endsWith("Dana"))
    assert.ok(a.sms.length <= 160 && a.sms.includes(link))
    assert.doesNotMatch(`${a.emailText} ${a.sms}`, /happy|5[- ]star|five[- ]star|discount|gift|free|[—–]/i, "no gating, no incentive, no dashes")
    const long = buildAsk({ businessName: "The Very Long Named Heating, Cooling, Plumbing And Electrical Company Of Greater Ottawa", link: `${link}?${"x".repeat(60)}` })
    assert.ok(long.sms.includes("?xxx") && long.sms.startsWith("Would you leave"), "falls back to the shortest ask")
    assert.equal(validReviewLink(link), link)
    assert.equal(validReviewLink("https://search.google.com/local/writereview?placeid=abc"), "https://search.google.com/local/writereview?placeid=abc")
    assert.equal(validReviewLink("https://evil.example.com/google.com"), null)
    assert.equal(validReviewLink("http://g.page/r/x/review"), null)
    assert.equal(validReviewLink("javascript:alert(1)"), null)
    const svg = qrSvg(link)!
    assert.ok(svg.startsWith("<svg") && svg.includes("<path d=\"M"))
    // The three finder patterns: a dark module at each of the three corners' origins (quiet zone 4, cell 8).
    const size = Number(svg.match(/viewBox="0 0 (\d+)/)![1])
    const n = size / 8 - 8
    assert.ok(n >= 21 && (n - 21) % 4 === 0, "a valid QR size")
    for (const [c, r] of [[0, 0], [n - 7, 0], [0, n - 7]]) assert.ok(svg.includes(`M${(c + 4) * 8} ${(r + 4) * 8}h8`), "finder pattern corner")
    const card = printCardHtml({ businessName: "Acme <Heating>", link })!
    assert.ok(card.includes("Acme &lt;Heating&gt;") && card.includes("<svg") && card.includes("window.print()"))
  })

  console.log(`\n${passed} passed`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

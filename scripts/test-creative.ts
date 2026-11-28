// Unit tests for the shared creative quality system (lib/creative): headline + hook checks, the
// rubric maths and bar, hook swaps, the business-type picker, the playbook text, the UI view.
// No database, no AI. Run: npx tsx scripts/test-creative.ts
import assert from "node:assert/strict"
import { adLineProblems, bodyProblems, headlineProblems, hookProblems, numbersFrom, withHook, wordsOf, firstLine } from "../src/lib/creative/checks"
import { businessKind, EXAMPLES, HOOKS, HOOK_KEYS, hookPlaybookText } from "../src/lib/creative/hooks"
import { BAR, passesBar, topChips, weighted, type CreativeReview, type Scores } from "../src/lib/creative/types"
import { creativeView } from "../src/lib/creative/view"
import { reviewPrompt } from "../src/lib/creative/review"
import { runWithRules } from "../src/lib/guardrails"

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
  await fn()
  passed++
  console.log(`ok - ${name}`)
}

const ctx = { allowed: numbersFrom("Business: Rapid Plumbing\nOpen until 8pm. Calls answered in 2 hours. From $89."), brand: "Rapid Plumbing" }
const S = (n: number, o: Partial<Scores> = {}): Scores => ({ scrollStop: n, clarity: n, specificity: n, relevance: n, voice: n, truth: n, platformFit: n, ...o })

async function main() {
  await test("headline: 4-5 words, concrete, passes", () => {
    assert.deepEqual(headlineProblems("Burst pipe? We pick up", ctx), [])
    assert.deepEqual(headlineProblems("Same-day fixes from $89", ctx), [])
    assert.deepEqual(headlineProblems("Missed calls are booked elsewhere", ctx), [])
  })
  await test("headline: Varun's example is a vague yes/no question", () => {
    const p = headlineProblems("Does AI Have Your Hours Wrong?", ctx)
    assert.ok(p.some((x) => x.startsWith("vague yes/no question")), p.join())
    assert.ok(headlineProblems("Are you looking for plumbers?", ctx).some((x) => x.startsWith("vague")))
    // A question that names the pain without a yes/no opener is fine.
    assert.deepEqual(headlineProblems("Still losing calls after 8pm?", ctx), [])
  })
  await test("headline: word count", () => {
    assert.ok(headlineProblems("Fixes", ctx)[0].includes("1 words"))
    assert.ok(headlineProblems("We fix every single leaking pipe in town", ctx).some((x) => x.includes("needs 4 to 5")))
    assert.equal(wordsOf("Same-day fixes — from $89").length, 4)
  })
  await test("headline: claims, numbers, clickbait, hype, labels, punctuation", () => {
    assert.ok(headlineProblems("The best plumbers in town", ctx).some((x) => x.includes("superlative")))
    assert.ok(headlineProblems("Fixed in 30 minutes flat", ctx).some((x) => x.includes("number")))
    assert.ok(headlineProblems("You won't believe this trick", ctx).includes("clickbait"))
    assert.ok(headlineProblems("Unlock your plumbing potential now", ctx).includes("hype word"))
    assert.ok(headlineProblems("Our spring plumbing update", ctx).includes("a topic label, not a hook"))
    assert.ok(headlineProblems("Leaks fixed fast: call now", ctx).includes("two ideas in one headline"))
    assert.ok(headlineProblems("Leaks fixed fast today!", ctx).some((x) => x.includes("!")))
    assert.ok(headlineProblems("LEAKS FIXED FAST TODAY", ctx).some((x) => x.includes("capitals")))
    // The brand's own name doesn't trip the superlative check.
    assert.deepEqual(headlineProblems("Best Buy Plumbing opens late", { allowed: new Set(), brand: "Best Buy Plumbing" }), [])
  })
  await test("headline: the owner's banned words while a writer runs under the rules", async () => {
    const g = { banned: ["cheap"], hashtags: [], platformHashtags: {}, disclaimers: {}, alwaysSay: [] }
    await runWithRules(g, "social", async () => {
      assert.ok(headlineProblems("Cheap fixes for burst pipes", ctx).some((x) => x.includes("never to use")))
    })
    assert.deepEqual(headlineProblems("Cheap fixes for burst pipes", ctx), [])
  })
  await test("hook line: weak openers, length, claims", () => {
    assert.deepEqual(hookProblems("A burst pipe at 2am doesn't wait for Monday.", ctx), [])
    assert.ok(hookProblems("Looking for a plumber you can trust?", ctx).includes("weak opener"))
    assert.ok(hookProblems("Did you know most leaks start small?", ctx).includes("weak opener"))
    assert.ok(hookProblems("We're excited to share our news", ctx).includes("weak opener"))
    assert.ok(hookProblems("x".repeat(150), ctx).some((x) => x.includes("over 140")))
    assert.ok(hookProblems("Guaranteed dry floors by tonight", ctx).some((x) => x.includes("superlative")))
  })
  await test("ad lines + body: claims check, hashtags fine in a body", () => {
    assert.deepEqual(adLineProblems("Plumbers open until 8pm", 30, ctx, true), [])
    assert.ok(adLineProblems("Ottawa's leading plumbers", 30, ctx, true).length)
    assert.ok(adLineProblems("A very long Google headline that runs past thirty", 30, ctx, true).some((x) => x.includes("over 30")))
    assert.deepEqual(bodyProblems("Call us any time before 8pm.\nFrom $89 a visit.\n#ottawa #plumbing", ctx), [])
    assert.ok(bodyProblems("Over 500 happy customers.", ctx)[0].includes("number"))
  })
  await test("rubric: weighted total and the bar", () => {
    assert.equal(weighted(S(8)), 8)
    assert.equal(weighted(S(10, { truth: 0 })), 9)
    assert.ok(passesBar({ total: 7.4, scores: S(8, { scrollStop: 6 }) }))
    assert.equal(passesBar({ total: 8, scores: S(8, { truth: 7 }) }), false, "truth under 8 never passes")
    assert.equal(passesBar({ total: 8, scores: S(8, { clarity: 6 }) }), false, "clarity under 7 never passes")
    assert.equal(passesBar({ total: 6.9, scores: S(9) }), false)
    assert.equal(BAR.total, 7)
    const chips = topChips({ headline: "x", total: 8, scores: S(7, { scrollStop: 9, clarity: 8, truth: 10 }), why: "" })
    assert.deepEqual(chips.map((c) => c.label), ["True to your facts", "Stops the scroll", "Clear in 2 seconds"])
  })
  await test("swap: the first line changes, the rest stays", () => {
    const t = "Old hook here.\n\nBody line one.\nCall us.\n\n#ottawa"
    assert.equal(withHook(t, "New hook."), "New hook.\n\nBody line one.\nCall us.\n\n#ottawa")
    assert.equal(withHook(t, "New hook.", "Old hook here."), "New hook.\n\nBody line one.\nCall us.\n\n#ottawa")
    assert.equal(firstLine(t), "Old hook here.")
  })
  await test("playbook: 8 hook types with good/bad, examples per business type, picker", () => {
    assert.equal(HOOKS.length, 8)
    assert.deepEqual(HOOKS.map((h) => h.key).sort(), [...HOOK_KEYS].sort())
    for (const k of Object.values(EXAMPLES)) assert.ok(k.pairs.length >= 3)
    // Every "good" example passes the code checks (numbers allowed as shapes).
    const shapes = { allowed: numbersFrom(...HOOKS.map((h) => h.good), ...Object.values(EXAMPLES).flatMap((e) => e.pairs.map((p) => p.good))), brand: null }
    for (const h of HOOKS) assert.deepEqual(headlineProblems(h.good, shapes), [], h.good)
    for (const e of Object.values(EXAMPLES)) for (const p of e.pairs) assert.deepEqual(headlineProblems(p.good, shapes), [], p.good)
    assert.ok(headlineProblems("Does AI have your hours wrong?", shapes).length, "the bad example fails")
    assert.equal(businessKind("Dental clinic"), "health_clinic")
    assert.equal(businessKind("AI marketing software"), "b2b_software")
    assert.equal(businessKind("Bakery"), "food_retail")
    assert.equal(businessKind("Plumber"), "local_service")
    assert.equal(businessKind("Plumber", true), "b2b_software")
    const t = hookPlaybookText("health_clinic")
    assert.ok(t.includes("reader_question") && t.includes("CLINIC") && t.includes("4 or 5 words"))
  })
  await test("review prompt names every option and the rubric", () => {
    const p = reviewPrompt({ platform: "social post", platformNote: "4-5 words", business: "Rapid Plumbing", facts: "Open until 8pm", candidates: [{ id: "a1", headline: "Burst pipe? We pick up", hook: "A burst pipe won't wait." }] })
    for (const k of ["scrollStop", "clarity", "specificity", "relevance", "voice", "truth", "platformFit", "[a1]"]) assert.ok(p.includes(k), k)
  })
  await test("UI view: chips, options, improved version, unscored = no chips", () => {
    const c: CreativeReview = { v: 1, at: "", channel: "social", model: "m", picked: { headline: "A", hook: "a", total: 8.2, scores: S(8), why: "Clear." }, reason: "Clear.", options: [{ headline: "B", hook: "b", total: 7.5, scores: S(7.5), why: "ok" }], belowBar: false, regenerated: true, rejected: 3, improved: { text: "t", headline: "C", imageId: "img1", at: "", review: { v: 1, at: "", channel: "social", model: "m", picked: { headline: "C", total: 9, scores: S(9), why: "Sharper." }, reason: "Sharper.", options: [], belowBar: false, regenerated: false, rejected: 0 } } }
    const v = creativeView(c, (id) => `/img/${id}`)!
    assert.equal(v.chips.length, 3)
    assert.equal(v.options[0].headline, "B")
    assert.equal(v.improved?.image, "/img/img1")
    assert.equal(v.improved?.total, 9)
    const u = creativeView({ ...c, picked: { ...c.picked, total: 0 }, improved: null }, (id) => id)!
    assert.equal(u.chips.length, 0)
    assert.equal(creativeView(null, (id) => id), null)
  })
  console.log(`\n${passed} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })

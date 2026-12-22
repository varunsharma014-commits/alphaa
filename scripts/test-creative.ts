// Unit tests for the shared creative quality system (lib/creative): headline + hook checks, the
// rubric maths and bar, hook swaps, the business-type picker, the playbook text, the UI view.
// No database, no AI. Run: npx tsx scripts/test-creative.ts
import assert from "node:assert/strict"
import { artProblems, cardProblems, ctaFitProblems, echoProblems, personalAttributeProblems, formatProblems, ownerTalkProblems, pass0Problems, headlineWords, patternProblems, adLineProblems, bodyProblems, headlineProblems, hookProblems, numbersFrom, withHook, wordsOf, firstLine, isBroetry, platformBodyProblems, scriptProblems, spokenNumbers } from "../src/lib/creative/checks"
import { PATTERN_KEYS, PATTERNS, STOP_SCROLL_RULES, businessKind, EXAMPLES, HOOKS, HOOK_KEYS, hookPlaybookText, triggerKey, triggerName, VIDEO_RULES } from "../src/lib/creative/hooks"
import { BAR, CRITERIA, WEIGHTS, passesBar, topChips, weighted, type CreativeReview, type Scores } from "../src/lib/creative/types"
import { creativeView } from "../src/lib/creative/view"
import { reviewPrompt } from "../src/lib/creative/review"
import { socialPrompt } from "../src/lib/creative/social-writer"
import { distinctTriggers, leastUsed, pickRotated, tally } from "../src/lib/creative/rotation"
import { bodiesText, composeTexts, defaultText, swapTexts } from "../src/lib/creative/texts"
import { runWithRules } from "../src/lib/guardrails"
import { patternContent } from "../src/lib/image-style/pattern"

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
  await fn()
  passed++
  console.log(`ok - ${name}`)
}

const ctx = { allowed: numbersFrom("Business: Rapid Plumbing\nOpen until 8pm. Calls answered in 2 hours. From $89."), brand: "Rapid Plumbing" }
const S = (n: number, o: Partial<Scores> = {}): Scores => ({ scrollStop: n, shareSave: n, clarity: n, payoff: n, specificity: n, relevance: n, voice: n, truth: n, platformFit: n, ...o })

async function main() {
  await test("headline: 4-5 words, concrete, passes", () => {
    assert.deepEqual(headlineProblems("Burst pipe? We pick up", ctx), [])
    assert.ok(headlineProblems("No more blank screen, 11pm", { allowed: new Set(["11", "11pm"]), brand: null }).some((x) => x.includes("broken pieces")))
    assert.ok(!headlineProblems("Blank screen at 11pm?", { allowed: new Set(["11", "11pm"]), brand: null }).some((x) => x.includes("broken pieces")))
    assert.ok(!headlineProblems("Roof leaking? Relax, we’re coming", ctx).some((x) => x.includes("broken pieces")))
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
    assert.ok(hookProblems("x".repeat(150), ctx).some((x) => x.includes("over 120")))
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
    assert.equal(weighted(S(10, { truth: 0 })), 9.4)
    // The two heaviest signals: attention in 2 seconds, then shares/saves. Weights sum to 1.
    const byW = [...CRITERIA].sort((a, b) => WEIGHTS[b] - WEIGHTS[a])
    assert.deepEqual(byW.slice(0, 2), ["scrollStop", "shareSave"])
    assert.equal(Math.round(CRITERIA.reduce((a, k) => a + WEIGHTS[k], 0) * 1000) / 1000, 1)
    // A review stored before v2 (no shareSave/payoff) is re-normalised over what it has.
    const old = { scrollStop: 8, clarity: 8, specificity: 8, relevance: 8, voice: 8, truth: 8, platformFit: 8 } as unknown as Scores
    assert.equal(weighted(old), 8)
    assert.ok(passesBar({ total: 8, scores: old }), "old reviews without payoff still pass")
    // Payoff is a gate: a strong hook with a body that doesn't deliver fails.
    assert.equal(passesBar({ total: 8, scores: S(8, { payoff: 5 }) }), false)
    // Truth stays a hard gate even with a perfect total.
    assert.equal(passesBar({ total: 9.6, scores: S(10, { truth: 7 }) }), false)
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
    assert.equal(businessKind("Lawn care"), "local_service")
    assert.equal(businessKind("Law firm"), "b2b_software")
    assert.equal(businessKind("Family lawyer"), "b2b_software")
    assert.equal(businessKind("Vet clinic"), "health_clinic")
    assert.equal(businessKind("Day spa"), "health_clinic")
    assert.notEqual(businessKind("Coworking space"), "health_clinic")
    assert.equal(businessKind("Online store for candles"), "online_store")
    assert.equal(businessKind("Plumber", true), "b2b_software")
    const t = hookPlaybookText("health_clinic")
    assert.ok(t.includes("identity") && t.includes("CLINIC") && t.includes("4 or 5 words"))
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
  // ── Stop-scroll patterns: what to put on the picture when there is no number (2026-12-22) ──
  await test("patterns: ten, in the playbook, never a long dash", () => {
    assert.equal(PATTERN_KEYS.length, 10)
    const t = hookPlaybookText("local_service", { avoidPattern: "cross_out" })
    for (const p of PATTERNS) assert.ok(t.includes(`- ${p.key} (`), p.key)
    assert.ok(t.includes("Never invent a number"))
    assert.ok(t.includes("The last post used cross_out"))
    assert.ok(!/[—–]/.test([...PATTERNS.flatMap((p) => [p.how, p.good]), ...STOP_SCROLL_RULES].join(" ")), "no long dashes in the rules")
    assert.ok(!hookPlaybookText("local_service", { mode: "line" }).includes("STOP-SCROLL"), "body-line mode has no picture rules")
    assert.ok(socialPrompt("Business: X", "topic", undefined, "local_service").includes("STOP-SCROLL PATTERNS"))
  })
  await test("patterns: extra words are checked like a headline", () => {
    assert.deepEqual(patternProblems("cross_out", { wrong: "More followers" }, "More bookings", ctx), [])
    assert.ok(patternProblems("cross_out", {}, "More bookings", ctx).some((x) => x.includes("needs")))
    assert.ok(patternProblems("cross_out", { wrong: "Save 40% today" }, "Pay what it costs", ctx).some((x) => x.includes("number")), "a made-up number in the crossed-out line")
    assert.ok(patternProblems("before_after_split", { before: "Phone tag all week long forever", after: "Booked by lunch" }, "From chasing to booked", ctx).some((x) => x.includes("at most 4")))
    assert.ok(patternProblems("number", {}, "Stop that leak before morning", ctx).length, "number pattern needs a number")
    assert.deepEqual(patternProblems("number", {}, "Same-day fixes from $89", ctx), [])
    assert.ok(patternProblems("call_out", {}, "We help homeowners fix leaks", ctx).some((x) => x.includes("describes")))
    assert.deepEqual(headlineWords("cross_out"), { min: 2, max: 5 })
    assert.deepEqual(headlineWords("call_out"), { min: 4, max: 5 })
    assert.deepEqual(headlineProblems("More bookings", ctx, headlineWords("cross_out")), [])
  })
  await test("patterns: the writer's parts become picture content", () => {
    assert.deepEqual(patternContent("More bookings", { layout: "split_screen", direction: "", pattern: "cross_out", parts: { wrong: "More followers" } }), { headline: "More bookings", swap: { wrong: "More followers" } })
    assert.deepEqual(patternContent("Your next customer, 6:42pm", { layout: "screen_recording", direction: "", pattern: "familiar_object", parts: { from: "Missed call" } })?.notice, { from: "Missed call" })
    assert.ok(patternContent("From chasing to booked", { layout: "before_after", direction: "", pattern: "before_after_split", parts: { before: "Phone tag", after: "Booked by lunch" } })?.after)
    assert.equal(patternContent("x", { layout: "big_number", direction: "", pattern: "cross_out", parts: {} }), null, "missing words: the usual picture")
    assert.equal(patternContent("x", { layout: "big_number", direction: "" }), null, "old reviews have no pattern")
    assert.equal(patternContent("My best customers found me on ___", { layout: "quote_card", direction: "", pattern: "fill_blank" })!.headline, "My best customers found me on")
  })
  // ── v2: Varun's viral-hooks prompt merged in (2026-11-28) ──────────────────
  await test("triggers: his six + our two, legacy keys map over", () => {
    for (const k of ["curiosity", "loss_aversion", "contrarian", "proof", "identity", "share", "before_after", "local_proof"]) assert.ok((HOOK_KEYS as readonly string[]).includes(k), k)
    assert.equal(triggerKey("pain"), "loss_aversion")
    assert.equal(triggerKey("number"), "proof")
    assert.equal(triggerKey("pattern_interrupt"), "contrarian")
    assert.equal(triggerKey("reader_question"), "identity")
    assert.equal(triggerKey("nonsense"), null)
    assert.equal(triggerName("share"), "Share / DM-send trigger")
    // A "POV:" callout is one idea, not two.
    assert.deepEqual(headlineProblems("POV: furnace quits on Friday", ctx), [])
  })
  await test("banned phrases: Varun's list + AI fluff in headlines, hooks, bodies and ad lines", () => {
    for (const h of ["A real game-changer for leaks", "Elevate your bathroom this week", "Revolutionize how you book plumbers", "Plumbing synergy for busy homes"]) assert.ok(headlineProblems(h, ctx).length, h)
    for (const l of ["Hey guys, quick plumbing tip today", "Are you tired of cold showers?", "In today's fast-paced world, leaks cost more."]) assert.ok(hookProblems(l, ctx).length, l)
    assert.ok(bodyProblems("In today's fast-paced world, a leak can't wait.\nCall us.", ctx).some((p) => p.includes("AI fluff")))
    assert.ok(bodyProblems("We unlock hot water fast.", ctx).some((p) => p.includes("hype")))
    assert.ok(adLineProblems("Look no further for plumbers", 90, ctx, false).some((p) => p.includes("AI fluff")))
    assert.deepEqual(bodyProblems("A burst pipe floods a floor in minutes.\nShut the main valve first, then call us.", ctx), [])
    // A numbered checklist's markers aren't claims; a real number in the line still is.
    assert.deepEqual(bodyProblems("1. Is the power on?\n2. Any water around the tank?", ctx), [])
    assert.ok(bodyProblems("1. Fixed in 30 minutes", ctx).some((p) => p.includes("number")))
  })
  await test("bro-etry: one-word-per-line bodies fail, punchy lines pass", () => {
    assert.ok(isBroetry("Leaks.\nHappen.\nFast.\nCall us now about it."))
    assert.ok(bodyProblems("Leaks.\nHappen.\nFast.", ctx).some((p) => p.includes("bro-etry")))
    assert.equal(isBroetry("Shut the main valve first.\nThen call us any time.\n#ottawa\n#plumbing\n#leaks"), false, "hashtag lines don't count")
  })
  await test("platform bodies: hashtag caps per platform, too-short bodies", () => {
    const ok = "Shut the main valve first, then open a tap to drain the pipes. Then call us, any time before 8pm."
    assert.deepEqual(platformBodyProblems("instagram", `${ok}\n#a #b #c`, ctx), [])
    assert.ok(platformBodyProblems("instagram", `${ok}\n#a #b #c #d`, ctx).some((p) => p.includes("max 3")))
    assert.ok(platformBodyProblems("facebook", `${ok}\n#a #b #c`, ctx).some((p) => p.includes("max 2")))
    assert.ok(platformBodyProblems("linkedin", "Call us.", ctx).some((p) => p.startsWith("linkedin:") && p.includes("too short")))
  })
  await test("video scripts: 40-70 spoken words, zero runway, spoken numbers from the facts", () => {
    assert.deepEqual(spokenNumbers("eighty-nine dollars, two hours, one call"), [89, 2, 1])
    assert.deepEqual(spokenNumbers("five hundred happy customers"), [500])
    const body = "Your water heater just died and the shower is ice cold. Check the pilot light first. Still nothing? A service call is eighty-nine dollars and we answer the phone all day and all night. Most swaps are done the same day. Call Rapid Plumbing now."
    assert.deepEqual(scriptProblems(body, "Your water heater just died", ctx), [])
    assert.ok(scriptProblems(body, "Hey guys, welcome back", ctx).some((p) => p.includes("runway")))
    assert.ok(scriptProblems("Too short to count.", "Too short", ctx).some((p) => p.includes("spoken words")))
    assert.ok(scriptProblems(body.replace("eighty-nine", "ninety-nine"), "Your water heater just died", ctx).some((p) => p.includes("99")))
    assert.equal(VIDEO_RULES.length, 4)
  })
  await test("rotation: least-used triggers, close scores rotate, a big gap doesn't", () => {
    const counts = tally(["loss_aversion", "pain", "proof", null])
    assert.deepEqual(counts, { loss_aversion: 2, proof: 1 })
    assert.deepEqual(leastUsed(counts, 2), ["curiosity", "contrarian"])
    const ranked = [{ pass: true, total: 8.2, hookType: "loss_aversion" }, { pass: true, total: 7.9, hookType: "curiosity" }, { pass: true, total: 7.0, hookType: "share" }]
    assert.equal(pickRotated(ranked, counts), 1, "within 0.5 and used less: curiosity wins")
    assert.equal(pickRotated(ranked, {}), 0, "no history: the best wins")
    assert.equal(pickRotated([{ pass: true, total: 8.6, hookType: "loss_aversion" }, { pass: true, total: 7.9, hookType: "curiosity" }], counts), 0, "0.7 behind: the best still wins")
    assert.equal(pickRotated([{ pass: true, total: 8.2, hookType: "loss_aversion" }, { pass: false, total: 8.0, hookType: "curiosity" }], counts), 0, "never a failing option")
    const d = distinctTriggers([{ t: "proof" }, { t: "proof" }, { t: "share" }, { t: "number" }], (x) => x.t)
    assert.equal(d.kept.length, 2, "proof, share (number = proof, dropped)")
    assert.equal(d.dropped, 2)
  })
  await test("per-platform texts: compose, default, swap keeps each platform's body", () => {
    const t = composeTexts("Burst pipe at 2am?", { instagram: "Save this: valve first.", facebook: "Shut the valve. Call us.", linkedin: "Property managers: the valve comes first." })
    assert.equal(t.instagram, "Burst pipe at 2am?\n\nSave this: valve first.")
    assert.equal(defaultText(t), t.facebook)
    assert.equal(defaultText({ linkedin: "x" }), "x")
    const sw = swapTexts(t, { hook: "Water on the floor?" }, "Burst pipe at 2am?")
    assert.equal(sw.linkedin, "Water on the floor?\n\nProperty managers: the valve comes first.")
    const sw2 = swapTexts(t, { hook: "New one.", texts: { instagram: "New IG body." } }, "Burst pipe at 2am?")
    assert.equal(sw2.instagram, "New one.\n\nNew IG body.", "an option from the rewrite round brings its own body")
    assert.equal(sw2.facebook, "New one.\n\nShut the valve. Call us.")
    assert.ok(bodiesText({ instagram: "a", linkedin: "b" }).includes("[LinkedIn]\nb"))
  })
  await test("prompts: writer asks for 5 triggers, platform bodies and picture ideas; reviewer scores shares + payoff", () => {
    const w = socialPrompt("Business: Rapid Plumbing", "Leaks", undefined, "local_service", ["instagram", "linkedin"], ["share"])
    for (const k of ["DIFFERENT trigger", "Instagram:", "LinkedIn:", "bro-etry", "picture direction", "No clarifying questions", "include share"]) assert.ok(w.includes(k), k)
    assert.ok(!w.includes("Facebook: direct response"), "only the platforms it goes to")
    const r = reviewPrompt({ platform: "social post", platformNote: "x", business: "Rapid Plumbing", facts: "f", body: "[Instagram]\na\n\n[LinkedIn]\nb", candidates: [{ id: "a1", headline: "h" }] })
    for (const k of ["shareSave", "payoff", "DM it", "one per platform"]) assert.ok(r.includes(k), k)
  })
  await test("UI view v2: trigger name, share score, picture idea; old reviews show none", () => {
    const c: CreativeReview = { v: 2, at: "", channel: "social", model: "m", picked: { headline: "A", hook: "a", hookType: "pain", total: 8, scores: S(8, { shareSave: 7 }), why: "w", visual: { layout: "big_number", direction: "The $89 in huge type." } }, reason: "w", options: [{ headline: "B", hook: "b", hookType: "share", total: 7.5, scores: S(7.5), why: "ok" }], belowBar: false, regenerated: false, rejected: 0 }
    const v = creativeView(c, (id) => id)!
    assert.equal(v.trigger, "Loss aversion & warning", "legacy key shown by its v2 name")
    assert.equal(v.share, 7)
    assert.deepEqual(v.visual, { layout: "Big number", direction: "The $89 in huge type." })
    assert.equal(v.options[0].trigger, "Share / DM-send trigger")
    assert.ok(!v.chips.some((x) => x.label === "Worth saving or sending"), "share has its own chip, not twice")
    const oldScores = { scrollStop: 8, clarity: 8, specificity: 8, relevance: 8, voice: 8, truth: 9, platformFit: 8 } as unknown as Scores
    const o = creativeView({ ...c, picked: { headline: "A", total: 8, scores: oldScores, why: "" } }, (id) => id)!
    assert.equal(o.share, null)
    assert.equal(o.trigger, null)
    assert.equal(o.visual, null)
    assert.equal(o.chips.length, 3)
  })
  await test("Pass 0: orphan pronouns and bare verbs fail, a full line passes", () => {
    for (const bad of ["It got done.", "One meeting changes it", "Done.", "Got it done", "This changes everything", "We fixed that"]) assert.ok(pass0Problems(bad).length, bad)
    for (const ok of ["Approve it from your phone", "Fixed the first time", "Dry by breakfast", "One meeting, one clear plan", "Is it a leak or a burst pipe?"]) assert.deepEqual(pass0Problems(ok), [], ok)
    const ctx = { allowed: new Set<string>(), brand: "Hartwell & Reed", businessType: "Law firm" }
    assert.ok(patternProblems("before_after_split", { before: "Phone tag all week", after: "It got done" }, "One meeting, one clear plan", ctx).some((x) => x.includes("orphan pronoun")))
    assert.ok(!patternProblems("their_words", {}, "I'll get to it next month", ctx).some((x) => x.includes("pronoun")), "a quote is someone's own words")
  })
  await test("role lock: a dentist talks to patients, not to business owners", () => {
    assert.ok(ownerTalkProblems("More followers. More bookings", "Hair salon").length)
    assert.ok(ownerTalkProblems("Your next customer, 6:42pm", "Dental clinic").length)
    assert.deepEqual(ownerTalkProblems("Your cleaning is 6 months overdue", "Dental clinic"), [])
    assert.deepEqual(ownerTalkProblems("More leads from every post", "Marketing agency"), [], "owner talk is the trade of a business that sells to owners")
    assert.deepEqual(ownerTalkProblems("More bookings", null), [], "no type, no lock")
    assert.ok(patternProblems("cross_out", { wrong: "More followers" }, "More bookings", { allowed: new Set<string>(), businessType: "Hair salon" }).some((x) => x.includes("business owner")))
    const w = socialPrompt("Business: Maple Smile Dental", "Cleanings", undefined, "health_clinic", ["instagram"])
    assert.ok(w.includes("ITS customers"), "the writer is told who reads")
  })
  await test("format flag: open loops only on slide 1 or an engagement post; ads and promos need a CTA", () => {
    assert.ok(formatProblems("standalone_ad", { headline: "I skip the gym when", pattern: "fill_blank", cta: "Join today" }).some((x) => x.includes("open loop")))
    assert.ok(formatProblems("organic_promo", { headline: "The one thing nobody tells you...", cta: "Book now" }).length)
    assert.deepEqual(formatProblems("carousel_slide_1", { headline: "I skip the gym when", pattern: "fill_blank" }), [])
    assert.deepEqual(formatProblems("organic_engagement", { headline: "My dentist always says ___" }), [])
    assert.ok(formatProblems("standalone_ad", { headline: "Fixed the first time" }).some((x) => x.includes("CTA")))
    assert.deepEqual(formatProblems("educational", { headline: "Shut the valve first" }), [])
  })
  await test("one image rule book: echo, personal attribute, button fit and picture guard (same as growth-ops render/creative_check.py)", () => {
    assert.ok(echoProblems({ headline: "Posts that post themselves" }).some((p) => p.includes("twice")))
    assert.ok(echoProblems({ headline: "Clean teeth this week", card: "A cleaning takes 30 minutes" }).some((p) => p.includes("card repeats")))
    assert.ok(echoProblems({ headline: "Leak fixed today", wrong: "Leak tomorrow", sub: "One leak, one visit" }).some((p) => p.includes("3 lines")))
    assert.ok(echoProblems({ headline: "Fixed the first time", sub: "See our prices", cta: "See prices" }).some((p) => p.includes("both start")))
    assert.deepEqual(echoProblems({ headline: "Harbour Dental opens Saturdays", sub: "Harbour Dental, Main Street" }, "Harbour Dental"), [], "the brand's own name is not an echo")
    assert.deepEqual(echoProblems({ headline: "From chasing to booked", before: "Phone tag", after: "Booked online" }), [])
    assert.ok(personalAttributeProblems("Your cleaning is 6 months overdue").length)
    assert.ok(personalAttributeProblems("You're behind on your skin care.").length)
    assert.deepEqual(personalAttributeProblems("6 months since your last cleaning?"), [])
    assert.deepEqual(personalAttributeProblems("Your table is ready by 7pm"), [])
    assert.ok(ctaFitProblems("See sample posts", ["A month of content, written for you"]).length)
    assert.deepEqual(ctaFitProblems("Book a cleaning", ["6 months since your last cleaning?"]), [])
    assert.deepEqual(ctaFitProblems(null, ["anything"]), [])
    assert.ok(artProblems("An empty hallway with green light").length)
    assert.ok(artProblems("Product cutout on a white background").length >= 2)
    assert.deepEqual(artProblems("A bright dental room, morning light, full frame"), [])
    const ctx = { allowed: new Set<string>(), brand: "Harbour Dental", businessType: "Dental clinic" }
    assert.ok(cardProblems({ headline: "Your teeth are overdue" }, ctx).length)
    assert.deepEqual(cardProblems({ headline: "My skin cleared in weeks", pattern: "their_words" }, ctx), [], "a customer's own words may name their own skin")
    assert.ok(cardProblems({ headline: "Saturday appointments now open", direction: "A foggy corridor" }, ctx).length)
    assert.deepEqual(cardProblems({ headline: "Saturday appointments now open", direction: "A bright front desk, morning light" }, ctx), [])
  })
  console.log(`\n${passed} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })

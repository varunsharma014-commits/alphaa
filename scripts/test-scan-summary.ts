// The counts and sentences on /start come from ONE summary (src/lib/scan-summary.ts). This checks
// them against the growthturbine.com run of 2026-11-28, where the page said "no AI named Growth
// Turbine" (all 4 did), "only 1 of 4" (it was 3 of 4), and "skipped you in 5 of 8" right before
// "You were named every time". No database, no network, no AI.
// Run: npx tsx scripts/test-scan-summary.ts
import assert from "node:assert/strict"
import {
  checkCounts, checkScore, firstQuestionLine, ideaWhy, namedInstead, overallLine, postingTargets, shortDate, socialLine, summarizeScan,
} from "../src/lib/scan-summary"

const ev = (appeared: boolean, mentioned: string[] = [], query = "") => ({ query, response: "An answer long enough to count as one.", appeared, mentioned })

// ── growthturbine.com: all 4 AIs named it for the first question; the two broader questions
//    were asked too, and 5 of those 8 answers left it out.
const Q1 = "best marketing agency for Reg CF and Reg A+ capital raises"
const Q2 = "how do I market an equity crowdfunding campaign"
const Q3 = "who can help me find investors for my startup raise"
const first = { chatgpt: ev(true, ["Arora Project"], Q1), gemini: ev(true, [], Q1), claude: ev(true, ["DNA"], Q1), perplexity: ev(true, [], Q1) }
const og = {
  questions: [
    { kind: "specific", query: Q1, answers: first },
    { kind: "broad", query: Q2, answers: { chatgpt: ev(true), gemini: ev(true), claude: ev(true), perplexity: ev(false, ["Arora Project", "DNA"]) } },
    { kind: "problem", query: Q3, answers: { chatgpt: ev(false, ["Arora Project"]), gemini: ev(false, ["Arora Project", "Crowdcreate"]), claude: ev(false, ["Growth Turbine Inc", "DNA"]), perplexity: ev(false, []) } },
  ],
}
const s = summarizeScan(first, og)

assert.equal(s.questions.length, 3)
assert.deepEqual([s.first?.named, s.first?.checked, s.first?.skipped], [4, 4, 0], "first question: all 4 named it")
assert.deepEqual(s.extra.map((q) => [q.named, q.checked, q.skipped]), [[3, 4, 1], [0, 4, 4]])
assert.deepEqual([s.named, s.checked, s.skipped], [7, 12, 5], "overall: 7 of 12 named, 5 skipped")
assert.equal(s.allNamed, false)
assert.equal(s.noneNamed, false)

// One consistent story: the first line stays neutral, the overall line is the conclusion.
assert.equal(firstQuestionLine(s), "All 4 named you for that one.")
const overall = overallLine(s)
assert.match(overall, /named in 7 of 12 answers/)
assert.match(overall, /The 5 that skipped you are/)
assert.doesNotMatch(overall, /every/i, "never 'named every time' when 5 answers skipped it")
assert.doesNotMatch(firstQuestionLine(s), /rare|staying there/, "no victory line before the broader questions")

// "Pages I'd write next": the reason comes from that question's own counts.
const why1 = ideaWhy(s.questions[0])
assert.equal(why1, `All 4 AIs named you for “${Q1}”. This page keeps you there.`)
assert.doesNotMatch(why1, /no AI|none|didn’t/i, "never 'no AI named X' when all 4 did")
const why2 = ideaWhy(s.questions[1])
assert.equal(why2, `3 of 4 AIs named you for “${Q2}”. This page is for the 1 that didn’t.`)
assert.doesNotMatch(why2, /only 1 of 4/, "never 'only 1 of 4' when it is 3 of 4")
assert.equal(ideaWhy(s.questions[2]), `None of the 4 AIs named you for “${Q3}”. This page answers it directly.`)

// "Named instead of you": only from the 5 answers that left it out, never its own name.
const inst = namedInstead(s, "Growth Turbine")
assert.equal(inst.missed, 5)
assert.deepEqual(inst.questions, [Q2, Q3])
assert.deepEqual(inst.rivals.map((r) => [r.name, r.answers]), [["Arora Project", 3], ["DNA", 2], ["Crowdcreate", 1]])
assert.ok(!inst.rivals.some((r) => /growth turbine/i.test(r.name)), "the business is never its own rival")
assert.ok(inst.rivals.every((r) => r.answers <= inst.missed))

// ── every answer named it: there is no "instead", and the lines agree.
const allYes = summarizeScan(first, { questions: [og.questions[0], { kind: "broad", query: Q2, answers: { chatgpt: ev(true, ["DNA"]), gemini: ev(true), claude: ev(true), perplexity: ev(true) } }] })
assert.equal(allYes.allNamed, true)
assert.deepEqual(namedInstead(allYes, "Growth Turbine").rivals, [], "no 'named instead' card when every AI named it")
assert.match(overallLine(allYes), /named in every answer, all 8/)

// ── one question only, 3 of 4, one AI with no answer on record.
const three = summarizeScan({ chatgpt: ev(true, [], Q1), gemini: ev(false, ["DNA"], Q1), claude: ev(true, [], Q1), perplexity: ev(true, [], Q1) }, {})
assert.deepEqual([three.named, three.checked, three.skipped], [3, 4, 1])
assert.equal(three.questions[0].query, Q1, "the question comes from the answers when ogData has none")
assert.equal(firstQuestionLine(three), "3 of 4 named you. Strong. The one that didn’t is where I start.")
const partial = summarizeScan({ chatgpt: ev(true), gemini: "old plain string row", claude: ev(false, ["DNA"]) }, {})
assert.deepEqual([partial.named, partial.checked, partial.skipped], [1, 2, 1], "no answer on record = unknown, not a miss")
assert.equal(partial.first?.states.gemini, "unknown")
assert.equal(partial.first?.states.perplexity, "unknown")
const none = summarizeScan({ chatgpt: ev(false, ["DNA"]), gemini: ev(false), claude: ev(false), perplexity: ev(false) }, {})
assert.equal(none.noneNamed, true)
assert.equal(firstQuestionLine(none), "None of them named you.")
const empty = summarizeScan(null, null)
assert.deepEqual([empty.checked, empty.allNamed, empty.noneNamed, empty.first], [0, false, false, null])
assert.equal(overallLine(empty), "")

// ── site checks: "Couldn't check" (Bing) is unknown, never a miss.
const checks = [...Array(9).fill({ ok: true }), { ok: null }]
assert.deepEqual(checkCounts(checks), { passed: 9, failed: 0, unknown: 1, known: 9 })
assert.equal(checkScore(checks), "9 of 9 · 1 couldn’t check", "not '9 of 10'")
assert.equal(checkScore([{ ok: true }, { ok: false }]), "1 of 2")
const site = [...Array(21).fill({ ok: true }), { ok: null }]
assert.equal(checkCounts(site).known, 21, "pass 21 of 21 known, not 21 of 22")

// ── dates and posting targets.
const now = new Date("2026-11-29T12:00:00Z")
assert.equal(shortDate("2026-11-28", now), "Nov 28")
assert.equal(shortDate("2026-11-28T09:30:00.000Z", now), "Nov 28")
assert.equal(shortDate("2025-03-04", now), "Mar 4, 2025")
assert.equal(shortDate("2026-07", now), "Jul")
assert.equal(shortDate("yesterday", now), null)
assert.equal(shortDate(null, now), null)
assert.deepEqual(postingTargets(["Facebook", "Instagram", "LinkedIn", "X", "TikTok", "YouTube"]), ["Facebook", "Instagram", "LinkedIn"])
const social = socialLine(["Facebook", "Instagram", "LinkedIn", "X", "TikTok"])
assert.equal(social, "Your homepage links to Facebook, Instagram and LinkedIn. On Pro I write and post there, and to your Google listing.")
for (const line of [social, socialLine([]), socialLine(["X", "TikTok"])]) assert.doesNotMatch(line, /TikTok|\bX\b|Twitter/, "TikTok and X are never posting targets")

// ── no em or en dashes in any sentence this file writes.
for (const line of [firstQuestionLine(s), overall, why1, why2, overallLine(allYes), firstQuestionLine(three), firstQuestionLine(none), social, checkScore(checks)]) {
  assert.doesNotMatch(line, /[—–]/, `dash in: ${line}`)
}

console.log("scan-summary: all checks passed")

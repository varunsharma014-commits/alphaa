// Proof of value: the pure rules (lib/proof), plus a dry render of the two emails.
//   npx tsx scripts/test-proof.ts
// No database, no network, nothing sent. Covers: the baseline diff ("Not measured at the start"),
// the monthly recap numbers and wording (up / flat / down / quiet), the hours math, every milestone
// trigger, the recap catch-up window, and the guarantee threshold edge cases.
import assert from "node:assert/strict"
import React from "react"
import { render } from "@react-email/render"
import {
  addMonths, baseNote, cleanRate, diffEngines, diffSince, emptyParts, gateHours, guaranteeRule, guaranteeWindow, hoursOf, HOURS_FLOOR, JOB_MINUTES, VALUE_MIN_AGE_DAYS, lastMonth, median, mergeParts, metricLine,
  milestonesDue, NOT_MEASURED, pickStrip, listingRatingOf, ratingAsOf, recapDue, recapText, rivalDropped, sumTallies,
  type Baseline, type Had, type MilestoneState, type Parts,
} from "../src/lib/proof/rules"
import { composeRecap, keepRecapLine, nextLines, recapMetrics } from "../src/lib/proof/recap-rules"
import { day90Subject, guaranteeText, type Day90 } from "../src/lib/proof/day90-rules"
import { GUARANTEE_LINE } from "../src/lib/offer-copy"

;(globalThis as { React?: typeof React }).React = React

let n = 0
const test = (name: string, fn: () => void | Promise<void>) => Promise.resolve(fn()).then(() => { n++; console.log(`ok  ${name}`) })
const DAY = 86_400_000
const START = "2026-09-01T15:00:00.000Z"
const at = (d: number) => new Date(Date.parse(START) + d * DAY).toISOString()
// React puts <!-- --> between text and values: take them out before looking for a sentence.
const html = async (el: React.ReactElement) => (await render(el)).replace(/<!-- -->/g, "").replace(/&#x27;|&#39;/g, "’")
const noDash = (s: string) => assert.ok(!/[—–]/.test(s), `dash in owner copy: ${s}`)

const ai = (named: number, asked: number, per = named / 4) => ({ named, asked, from: "questions" as const, engines: { chatgpt: { named: Math.ceil(per), asked: asked / 4 }, gemini: { named: Math.floor(per), asked: asked / 4 }, claude: { named: Math.floor(per), asked: asked / 4 }, perplexity: { named: Math.floor(per), asked: asked / 4 } } })

function baseline(parts: Partial<Parts>): Baseline {
  return { v: 1, startedAt: START, source: "activation", takenAt: START, parts: { ...emptyParts(), ...parts } }
}

async function main() {
  // ── Baseline diff ─────────────────────────────────────────────────────────
  await test("baseline diff: before and now, with honest gaps", () => {
    const base = baseline({
      ai: { v: ai(0, 40), at: at(0) },
      rating: { v: { avg: 4.5, count: 32 }, at: at(0) },
      calls: { v: 7, at: at(0) },
      gsc: { v: { clicks: 120, impressions: 9000, position: 18.2, page1: 3 }, at: at(20) }, // connected late
      posts: { v: 0, at: at(0) },
    })
    const now: Parts = {
      ...emptyParts(),
      ai: { v: ai(11, 40), at: at(60) },
      rating: { v: { avg: 4.62, count: 41 }, at: at(60) },
      calls: { v: 12, at: at(57) },
      leads: { v: 25, at: at(60) }, // tracking was turned on after the start
      gsc: { v: { clicks: 180, impressions: 12000, position: 14.1, page1: 3 }, at: at(60) },
      posts: { v: 23, at: at(60) },
    }
    const rows = diffSince(base, now)
    const by = (k: string) => rows.find((r) => r.key === k)!
    assert.deepEqual([by("ai").before, by("ai").now, by("ai").change, by("ai").beforeNote], ["0 of 40", "11 of 40", "better", "Day 1"])
    assert.deepEqual([by("calls").before, by("calls").now, by("calls").change], ["7", "12", "better"])
    // Not measured at the start: said so, and never compared.
    assert.deepEqual([by("leads").before, by("leads").beforeNote, by("leads").now, by("leads").change], [null, NOT_MEASURED, "25", null])
    assert.deepEqual([by("rating").before, by("rating").now, by("rating").change], ["4.5 ★", "4.6 ★", "better"])
    assert.deepEqual([by("reviews").before, by("reviews").now], ["32", "41"])
    // Measured 20 days in: named with its own date, not "Day 1".
    assert.equal(by("clicks").beforeNote, "First measured Sep 21")
    assert.equal(by("page1").change, "same")
    // Nothing measured on either side = no row at all (visits, site check).
    assert.equal(rows.some((r) => r.key === "visits" || r.key === "site"), false)
    for (const r of rows) noDash(`${r.label} ${r.before} ${r.now} ${r.beforeNote}`)

    const strip = pickStrip(rows)
    assert.equal(strip.length, 4)
    assert.ok(strip.every((r) => r.before != null && r.now != null), "the strip only shows rows with both numbers")
    assert.equal(strip.some((r) => r.key === "leads"), false)
    assert.deepEqual(strip.map((r) => r.key), ["ai", "calls", "reviews", "rating"])
  })

  await test("baseline diff: a number that went down is 'worse', never hidden", () => {
    const rows = diffSince(baseline({ calls: { v: 20, at: at(0) }, ai: { v: ai(8, 40), at: at(0) } }), { ...emptyParts(), calls: { v: 14, at: at(40) }, ai: { v: ai(4, 20, 1), at: at(40) } })
    assert.equal(rows.find((r) => r.key === "calls")!.change, "worse")
    // AI is compared as a share: 8 of 40 (20%) and 4 of 20 (20%) are the same.
    assert.equal(rows.find((r) => r.key === "ai")!.change, "same")
  })

  await test("baseline: nothing measured = no strip, no invented rows", () => {
    assert.deepEqual(diffSince(baseline({}), emptyParts()), [])
    assert.deepEqual(pickStrip(diffSince(baseline({ calls: { v: 3, at: at(0) } }), { ...emptyParts(), calls: { v: 4, at: at(30) } })), [], "one row is not a strip")
    assert.equal(baseNote(START, null), NOT_MEASURED)
    assert.equal(baseNote(START, at(14)), "Day 1")
    assert.equal(baseNote(START, at(15)), "First measured Sep 16")
  })

  await test("baseline: filling in later never overwrites a measured part", () => {
    const have = { ...emptyParts(), calls: { v: 7, at: at(0) } }
    const { parts, filled } = mergeParts(have, { calls: { v: 99, at: at(5) }, ai: { v: ai(2, 40), at: at(1) } })
    assert.equal(parts.calls!.v, 7)
    assert.equal(parts.ai!.v.named, 2)
    assert.deepEqual(filled, ["ai"])
  })

  await test("per-AI before and now", () => {
    const rows = diffEngines(baseline({ ai: { v: ai(0, 40), at: at(0) } }), { ...emptyParts(), ai: { v: ai(11, 40), at: at(60) } })
    assert.equal(rows.length, 4)
    assert.deepEqual(rows[0], { engine: "chatgpt", name: "ChatGPT", before: "0 of 10", now: "3 of 10" })
  })

  // Owner, 2026-12-01: "1 of 4 AIs name you", "35% answers" and "14 of 40 AI answers" read as three results.
  await test("one primary AI number, worded the same on every surface", async () => {
    const m = await import("../src/lib/ai-measure")
    const { readFileSync } = await import("node:fs")
    assert.equal(m.AI_ANSWERS_LABEL, "AI answers that name you")
    assert.equal(m.answersValue({ named: 14, asked: 40 }), "14 of 40")
    assert.equal(m.answersLine({ named: 14, asked: 40 }), "AI answers that name you: 14 of 40")
    assert.equal(m.answersPercent({ named: 14, asked: 40 }), 35)
    // Reports ("Since you joined") and the recap use the same words.
    for (const f of ["src/lib/proof/rules.ts", "src/lib/proof/recap-rules.ts"]) assert.ok(readFileSync(f, "utf8").includes(`"${m.AI_ANSWERS_LABEL}"`), f)
    // Briefing, AI search, Where AI gets its answers and the chat read the constant, and none keeps an old label.
    for (const f of ["src/lib/workspace/briefing.ts", "src/components/workspace/VisibilityView.tsx", "src/components/workspace/CitationsView.tsx", "src/lib/chat/deps.ts"]) {
      const t = readFileSync(f, "utf8")
      assert.ok(t.includes("AI_ANSWERS_LABEL"), f)
      assert.ok(!/"(AI answers naming you|Answers that name you|AIs naming you)"/.test(t), `${f}: an old label is left`)
    }
    // The same reader behind the Briefing tile, AI search and the chat.
    for (const f of ["src/lib/workspace/briefing.ts", "src/lib/workspace/visibility.ts", "src/lib/chat/deps.ts"]) assert.ok(readFileSync(f, "utf8").includes("aiAnswersNow("), f)
  })

  // ── Hours ─────────────────────────────────────────────────────────────────
  await test("hours: minutes per job x counts, rounded down, with a stated rate", () => {
    assert.deepEqual(JOB_MINUTES, { blog: 90, social: 20, review: 5, google: 15, fix: 30, ai_check: 45, report: 30, email: 45 })
    const h = hoursOf({ blog: 4, social: 12, review: 9, google: 8, fix: 3, ai_check: 4, report: 4 })
    // 360 + 240 + 45 + 120 + 90 + 180 + 120 = 1,155 minutes = 19.25h, shown as 19 (never rounded up)
    assert.equal(h.minutes, 1155)
    assert.equal(h.hours, 19)
    assert.equal(h.line, "About 19 hours of work this month")
    assert.equal(h.valueLine, null, "no plan price and age given = hours only")
    assert.equal(h.jobs.find((j) => j.key === "review")!.label, "9 review replies written")
    assert.equal(hoursOf({ blog: 3 }, { period: "in October" }).line, "About 4.5 hours of work in October")
    assert.equal(hoursOf({ blog: 2 }).line, "About 3 hours of work this month", "exactly the floor shows")
  })

  // Owner, 2026-12-01: "About 5 hours… At $40 an hour that's about $200" on a $499 plan undersells the product.
  await test("hours: no dollar value under the plan price, on a young account, or for a tiny number of hours", () => {
    const big = { blog: 4, social: 12, review: 9, google: 8, fix: 3, ai_check: 4, report: 4 } // 19h = $760 at $40
    assert.equal(hoursOf(big, { planPrice: 499, ageDays: 60 }).valueLine, "At $40 an hour that’s about $760.", "above the plan price on a 45+ day account: shown")
    assert.equal(hoursOf(big, { planPrice: 799, ageDays: 60 }).valueLine, null, "$760 is under a $799 plan: hours only")
    assert.equal(hoursOf(big, { planPrice: 499, ageDays: 44 }).valueLine, null, "under 45 days old: hours only")
    assert.equal(hoursOf(big, { planPrice: 499, ageDays: 45 }).valueLine, "At $40 an hour that’s about $760.")
    assert.equal(hoursOf(big, { planPrice: null, ageDays: 400 }).valueLine, null, "unknown plan price: never a dollar line")
    assert.equal(hoursOf(big, { planPrice: 760, ageDays: 60 }).valueLine, "At $40 an hour that’s about $760.", "equal to the plan price is allowed")
    // The walk-through case: 5 hours, Pro, joined Nov 12.
    const walk = hoursOf({ blog: 2, ai_check: 2, report: 1 }, { period: "in the last 30 days", planPrice: 499, ageDays: 19 }) // 300 min = 5h
    assert.deepEqual([walk.hours, walk.line, walk.valueLine], [5, "About 5 hours of work in the last 30 days", null])
    assert.equal(hoursOf({ blog: 2, ai_check: 2, report: 1 }, { planPrice: 499, ageDays: 300 }).valueLine, null, "$200 on a $499 plan is never shown, whatever the age")
    // Tiny: under 3 hours says nothing at all (jobs are still listed by the caller).
    for (const c of [{ social: 3 }, { blog: 1 }, { blog: 1, report: 2 }] as const) {
      const t = hoursOf(c, { planPrice: 99, ageDays: 400, rate: 500 })
      assert.deepEqual([t.line, t.valueLine], [null, null])
      assert.ok(t.jobs.length > 0)
    }
    assert.equal(HOURS_FLOOR, 3)
    assert.equal(VALUE_MIN_AGE_DAYS, 45)
    // A recap row stored before the rule is judged again when it is read.
    const old = { minutes: 300, hours: 5, line: "About 5 hours of work in November", valueLine: "At $40 an hour that’s about $200.", rate: 40, jobs: [] }
    assert.equal(gateHours(old, { planPrice: 499, ageDays: 19 }).valueLine, null)
    assert.equal(gateHours(old, { planPrice: 499, ageDays: 19 }).line, "About 5 hours of work in November")
    assert.equal(gateHours({ ...old, hours: 2, line: "About 2 hours of work in November" }, {}).line, null)
    assert.equal(hoursOf(big, { rate: 55, planPrice: 499, ageDays: 90 }).valueLine, "At $55 an hour that’s about $1,040.") // 1,045 rounded down to the ten
  })

  await test("hours: nothing done = no line, and the rate is clamped", () => {
    const h = hoursOf({})
    assert.deepEqual([h.minutes, h.line, h.valueLine, h.jobs.length], [0, null, null, 0])
    assert.equal(hoursOf({ review: 5 }).line, null, "25 minutes: no claim")
    assert.equal(hoursOf({ blog: -3, social: 1.9 }).minutes, 20, "negative and fractional counts never add time")
    assert.deepEqual([cleanRate(undefined), cleanRate(5), cleanRate(9999), cleanRate(NaN), cleanRate(62.4)], [40, 10, 500, 40, 62])
  })

  // ── Monthly recap ─────────────────────────────────────────────────────────
  const nov = lastMonth(new Date("2026-12-01T18:00:00Z"))
  await test("recap: last month and the catch-up window", () => {
    assert.deepEqual([nov.start.toISOString(), nov.end.toISOString()], ["2026-11-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z"])
    assert.equal(lastMonth(new Date("2027-01-02T00:00:00Z")).start.toISOString(), "2026-12-01T00:00:00.000Z")
    const due = (iso: string) => recapDue(new Date(iso))
    assert.equal(due("2026-12-01T17:59:00Z"), false)
    assert.equal(due("2026-12-01T18:00:00Z"), true)
    assert.equal(due("2026-12-01T23:00:00Z"), true) // a deploy at 18:05 is caught an hour later
    assert.equal(due("2026-12-02T03:00:00Z"), true)
    assert.equal(due("2026-12-03T23:00:00Z"), true)
    assert.equal(due("2026-12-04T00:00:00Z"), false)
    assert.equal(due("2026-12-15T18:00:00Z"), false)
  })

  await test("recap: up, flat and down against last month and day 1", () => {
    assert.deepEqual(metricLine({ key: "calls", label: "Calls from Google", now: 14, prev: 11, base: 5, baseNote: "Day 1" }, "October"), { key: "calls", label: "Calls from Google", value: "14", vsPrev: "Up 3 from October", vsBase: "Up 9 since day 1", dir: "up" })
    const down = metricLine({ key: "calls", label: "Calls from Google", now: 12, prev: 14, base: 12, baseNote: "Day 1" }, "October")!
    assert.deepEqual([down.vsPrev, down.vsBase, down.dir], ["Down 2 from October", "Same as day 1", "down"])
    const flat = metricLine({ key: "rating", label: "Google rating", decimals: 1, now: 4.62, prev: 4.58, base: 4.5, baseNote: "Day 1" }, "October")!
    assert.deepEqual([flat.value, flat.vsPrev, flat.vsBase, flat.dir], ["4.6", "Same as October", "Up 0.1 since day 1", "flat"])
    // Not measured at the start, and no month before: said so, nothing invented.
    const first = metricLine({ key: "leads", label: "Leads I counted", now: 25, prev: null, base: null }, "October")!
    assert.deepEqual([first.vsPrev, first.vsBase, first.dir], [null, NOT_MEASURED, null])
    // Measured late: "since Sep 21", not "since day 1".
    assert.equal(metricLine({ key: "clicks", label: "Clicks from Google", now: 180, prev: 150, base: 120, baseNote: "First measured Sep 21" }, "October")!.vsBase, "Up 60 since Sep 21")
    // Not measured this month = no row.
    assert.equal(metricLine({ key: "calls", label: "Calls from Google", now: null, prev: 4, base: 2 }, "October"), null)
    // AI answers show the real "X of Y" on every side.
    const a = metricLine({ key: "ai", label: "AI answers that name you", now: 27.5, prev: 20, base: 0, baseNote: "Day 1", show: { now: "11 of 40", prev: "8 of 40", base: "0 of 40" } }, "October")!
    assert.deepEqual([a.value, a.vsPrev, a.vsBase, a.dir], ["11 of 40", "October: 8 of 40", "Day 1: 0 of 40", "up"])
  })

  const curParts: Parts = { ...emptyParts(), calls: { v: 12, at: at(90) }, leads: { v: 25, at: at(90) }, rating: { v: { avg: 4.6, count: 41 }, at: at(90) }, ai: { v: ai(11, 40), at: at(88) }, gsc: { v: { clicks: 180, impressions: 1, position: 14, page1: 5 }, at: at(90) } }
  const prevParts: Parts = { ...emptyParts(), calls: { v: 14, at: at(60) }, leads: { v: 19, at: at(60) }, rating: { v: { avg: 4.6, count: 38 }, at: at(60) }, ai: { v: ai(8, 40), at: at(58) }, gsc: { v: { clicks: 150, impressions: 1, position: 16, page1: 4 }, at: at(60) } }
  const base = baseline({ calls: { v: 7, at: at(0) }, rating: { v: { avg: 4.5, count: 32 }, at: at(0) }, ai: { v: ai(0, 40), at: at(0) } })

  await test("recap: the numbers come straight from the measured parts", () => {
    const metrics = recapMetrics({ cur: curParts, prev: prevParts, base, replies: { now: 9, prev: 5 }, posts: { now: 6, prev: 6 } })
    const recap = composeRecap({ start: nov.start, metrics, counts: { blog: 4, social: 12, review: 9, ai_check: 4 }, next: nextLines({ scheduled: 3, waiting: 2, nextCheckDay: "Wednesday" }), milestones: ["10 review replies posted"] })
    assert.deepEqual([recap.key, recap.month, recap.prevMonth], ["2026-11", "November", "October"])
    const by = (k: string) => recap.lines.find((l) => l.key === k)!
    assert.deepEqual([by("calls").value, by("calls").vsPrev, by("calls").vsBase], ["12", "Down 2 from October", "Up 5 since day 1"])
    assert.deepEqual([by("leads").value, by("leads").vsPrev, by("leads").vsBase], ["25", "Up 6 from October", NOT_MEASURED])
    assert.deepEqual([by("replies").value, by("replies").vsPrev, by("replies").vsBase], ["9", "Up 4 from October", null])
    assert.deepEqual([by("posts").value, by("posts").vsPrev], ["6", "Same as October"])
    assert.deepEqual([by("reviews").value, by("reviews").vsPrev, by("reviews").vsBase], ["41", "Up 3 from October", "Up 9 since day 1"])
    assert.deepEqual([by("ai").value, by("ai").vsPrev, by("ai").vsBase], ["11 of 40", "October: 8 of 40", "Day 1: 0 of 40"])
    assert.deepEqual([by("page1").value, by("page1").vsBase], ["5", NOT_MEASURED])
    // Outcome first: the subject is results, not "jobs done".
    assert.equal(recap.subject, "Your November: 37 calls and leads, named in 11 of 40 AI answers")
    assert.ok(!/jobs/i.test(recap.subject))
    // Honest when down: it says so and points at what changes.
    assert.equal(recap.changing, true)
    assert.equal(recap.summary, "Calls from Google: 12, down 2 from October. Here’s what I’m changing.")
    assert.equal(recap.quiet, false)
    assert.equal(recap.jobs, 29)
    assert.equal(recap.hours.line, "About 13.5 hours of work in November")
    assert.deepEqual(recap.next, ["3 posts are scheduled to go out.", "2 drafts are waiting for your OK. Approving them is the fastest way to move these numbers.", "I ask the four AIs your customers’ questions again on Wednesday."])
    for (const s of [recap.subject, recap.summary, ...recap.next, ...recap.lines.flatMap((l) => [l.label, l.value, l.vsPrev ?? "", l.vsBase ?? ""])]) noDash(s)
  })

  await test("recap: a quiet month still gets a (short) recap", () => {
    const quietParts: Parts = { ...emptyParts(), rating: { v: { avg: 4.6, count: 38 }, at: at(90) }, ai: { v: ai(0, 40), at: at(88) } }
    const before: Parts = { ...emptyParts(), rating: { v: { avg: 4.6, count: 38 }, at: at(60) }, ai: { v: ai(0, 40), at: at(58) } }
    const recap = composeRecap({ start: nov.start, metrics: recapMetrics({ cur: quietParts, prev: before, base: null, replies: { now: 0, prev: 0 }, posts: { now: 0, prev: 0 } }), counts: {}, next: nextLines({ scheduled: 0, waiting: 0, nextCheckDay: "Wednesday" }) })
    assert.equal(recap.quiet, true)
    assert.equal(recap.subject, "Your November: a quiet month, and what I do next")
    assert.ok(recap.summary.startsWith("Nothing new went out"))
    assert.equal(recap.hours.line, null)
    assert.equal(recap.next[0], "Nothing is scheduled yet. Ask me to run your marketing for the week and I’ll plan it.")
    assert.equal(recap.lines.find((l) => l.key === "ai")!.value, "0 of 40", "a real zero is shown as zero")
  })

  await test("recap: first month (no month before) invents no comparison", () => {
    const recap = composeRecap({ start: nov.start, metrics: recapMetrics({ cur: curParts, prev: null, base, replies: { now: 0, prev: null }, posts: { now: 6, prev: null } }), counts: { social: 6 }, next: [] })
    assert.ok(recap.lines.every((l) => l.vsPrev == null))
    assert.equal(recap.lines.some((l) => l.key === "replies"), false, "zero replies with nothing to compare is left out")
    assert.equal(recap.changing, false)
    assert.equal(recapText({ month: "November", lines: [], jobs: 3 }).subject, "Your November with Agent Winnie")
  })

  // ── Milestones ────────────────────────────────────────────────────────────
  const state = (o: Partial<MilestoneState>): MilestoneState => ({ business: "CoolAir Pro", startedAt: START, now: Date.parse(at(20)), leads: 0, namedBy: [], replies: 0, posts: 0, rating: null, reach: null, rival: null, pageOne: null, ...o })
  const keys = (s: MilestoneState, had: Had[] = []) => milestonesDue(s, had).map((m) => m.key)

  await test("milestones: nothing reached = nothing", () => assert.deepEqual(keys(state({})), []))

  await test("milestones: first lead, all four AIs, rating up", () => {
    assert.deepEqual(keys(state({ leads: 1 })), ["first_lead"])
    assert.deepEqual(keys(state({ leads: 5 }), [{ key: "first_lead", at: 1 }]), [])
    assert.deepEqual(keys(state({ namedBy: ["chatgpt", "gemini", "claude"] })), [])
    assert.deepEqual(keys(state({ namedBy: ["chatgpt", "gemini", "claude", "perplexity"] })), ["all_four"])
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.5, count: 40 } })), [])
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.4, count: 40 } })), [], "a drop is never a milestone")
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.6, count: 41 } })), ["rating_up:4.6"])
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.6, count: 41 } }), [{ key: "rating_up:4.6", at: 1 }]), [])
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.7, count: 44 } }), [{ key: "rating_up:4.6", at: 1 }]), ["rating_up:4.7"])
    assert.deepEqual(keys(state({ rating: { base: 4.5, now: 4.6, count: 44 } }), [{ key: "rating_up:4.7", at: 1 }]), [], "back down to 4.6 is not news")
  })

  await test("milestones: ladders fire once, highest step only", () => {
    assert.deepEqual(keys(state({ replies: 9 })), [])
    assert.deepEqual(keys(state({ replies: 10 })), ["replies:10"])
    assert.deepEqual(keys(state({ replies: 12 }), [{ key: "replies:10", at: 1 }]), [])
    assert.deepEqual(keys(state({ replies: 50 }), [{ key: "replies:10", at: 1 }]), ["replies:50"])
    assert.deepEqual(keys(state({ replies: 130 })), ["replies:100"], "a long-time customer gets one card, not three")
    assert.deepEqual(keys(state({ replies: 130 }), [{ key: "replies:100", at: 1 }]), [])
    assert.deepEqual(keys(state({ posts: 10 })), ["posts:10"])
    assert.deepEqual(keys(state({ posts: 26 }), [{ key: "posts:10", at: 1 }]), ["posts:25"])
    assert.deepEqual(keys(state({ posts: 60 }), [{ key: "posts:25", at: 1 }]), ["posts:50"])
    assert.equal(milestonesDue(state({ posts: 26 }), [])[0].title, "25 posts published")
  })

  await test("milestones: a post at 3x the usual reach", () => {
    const r = (reach: number, usual: number, others = 6) => state({ reach: { postId: "p1", reach, usual, others } })
    assert.deepEqual(keys(r(1200, 400)), ["reach:p1"])
    assert.equal(milestonesDue(r(1300, 400), [])[0].title, "A post reached 3 times the usual")
    assert.deepEqual(keys(r(1199, 400)), [], "2.99x is not 3x")
    assert.deepEqual(keys(r(1200, 400, 3)), [], "too few other posts to know what is usual")
    assert.deepEqual(keys(r(90, 20)), [], "tiny numbers are not a milestone")
    assert.deepEqual(keys(r(1200, 0)), [])
    assert.deepEqual(keys(r(1200, 400), [{ key: "reach:p1", at: 1 }]), [])
    // Another post a week later: held by the 30-day cooldown; fine after it.
    assert.deepEqual(keys(state({ reach: { postId: "p2", reach: 5000, usual: 400, others: 7 } }), [{ key: "reach:p1", at: Date.parse(at(13)) }]), [])
    assert.deepEqual(keys(state({ now: Date.parse(at(50)), reach: { postId: "p2", reach: 5000, usual: 400, others: 7 } }), [{ key: "reach:p1", at: Date.parse(at(13)) }]), ["reach:p2"])
    assert.equal(median([400, 100, 900, 300]), 350)
    assert.equal(median([]), 0)
  })

  await test("milestones: a competitor dropped from an answer (share card never names them)", () => {
    const q = (named: string[], status = "not_appearing") => ({ status, named })
    const prev = { rivals: [{ name: "Frosty Air", count: 3 }, { name: "OneOff HVAC", count: 1 }], questions: [{ q: "best ac repair in austin", engines: { chatgpt: q(["Frosty Air", "OneOff HVAC"]), gemini: q(["Frosty Air"]) } }] }
    const gone = { questions: [{ q: "best ac repair in austin", engines: { chatgpt: q(["Blue Star"]), gemini: q(["Blue Star"]) } }] }
    assert.deepEqual(rivalDropped(prev, gone), { name: "Frosty Air", engine: "chatgpt", question: "best ac repair in austin" })
    // Still named by another AI this week = not dropped.
    assert.equal(rivalDropped(prev, { questions: [{ q: "best ac repair in austin", engines: { chatgpt: q(["Blue Star"]), gemini: q(["Frosty Air"]) } }] }), null)
    // The AI did not answer this week = unknown, not a drop.
    assert.equal(rivalDropped(prev, { questions: [{ q: "best ac repair in austin", engines: { chatgpt: q([], "error"), gemini: q([], "error") } }] }), null)
    // A one-off mention last week is noise.
    assert.equal(rivalDropped({ ...prev, rivals: [{ name: "Frosty Air", count: 1 }] }, gone), null)
    const ms = milestonesDue(state({ rival: { name: "Frosty Air", engine: "chatgpt", question: "best ac repair in austin", scanAt: at(18) } }), [])
    assert.equal(ms[0].title, "One fewer competitor in ChatGPT’s answer")
    assert.ok(!ms[0].title.includes("Frosty"), "the public card shows only the business's own data")
    assert.ok(ms[0].description.includes("Frosty Air"))
    assert.deepEqual(keys(state({ rival: { name: "X", engine: "gemini", question: "q", scanAt: at(18) } }), [{ key: `rival:${at(11)}`, at: Date.parse(at(11)) }]), [], "30-day cooldown")
  })

  await test("milestones: first page 1 ranking only when there was none at the start", () => {
    assert.deepEqual(keys(state({ pageOne: { query: "ac repair austin", position: 7.4, hadAtStart: false } })), ["page_one"])
    assert.deepEqual(keys(state({ pageOne: { query: "ac repair austin", position: 7.4, hadAtStart: true } })), [])
    assert.deepEqual(keys(state({ pageOne: { query: "ac repair austin", position: 7.4, hadAtStart: null } })), [], "unknown start = no 'first' claim")
    assert.deepEqual(keys(state({ pageOne: { query: "ac repair austin", position: 3, hadAtStart: false } }), [{ key: "page_one", at: 1 }]), [])
  })

  await test("milestones: 1 / 3 / 6 / 12 months together, on time only", () => {
    const on = (iso: string, had: Had[] = []) => keys(state({ now: Date.parse(iso) }), had)
    assert.deepEqual(on("2026-09-30T15:00:00Z"), [])
    assert.deepEqual(on("2026-10-01T15:00:00Z"), ["months:1"])
    assert.deepEqual(on("2026-10-05T15:00:00Z", [{ key: "months:1", at: 1 }]), [])
    assert.deepEqual(on("2026-12-02T00:00:00Z", [{ key: "months:1", at: 1 }]), ["months:3"])
    assert.deepEqual(on("2027-03-01T15:00:00Z", [{ key: "months:3", at: 1 }]), ["months:6"])
    assert.deepEqual(on("2027-09-01T15:00:00Z", [{ key: "months:6", at: 1 }]), ["months:12"])
    assert.equal(milestonesDue(state({ now: Date.parse("2027-09-02T00:00:00Z") }), [])[0].title, "1 year together")
    // An account already 5 months old the first time this runs: no late "3 months" card.
    assert.deepEqual(on("2027-02-10T00:00:00Z"), [])
    // Jan 31 + 1 month = the last day of February.
    assert.equal(new Date(addMonths("2026-01-31T10:00:00Z", 1)).toISOString(), "2026-02-28T10:00:00.000Z")
    for (const m of milestonesDue(state({ leads: 1, replies: 10, posts: 10, namedBy: ["chatgpt", "gemini", "claude", "perplexity"], now: Date.parse("2026-10-01T15:00:00Z") }), [])) noDash(`${m.title} ${m.description}`)
  })

  // ── Guarantee ─────────────────────────────────────────────────────────────
  await test("guarantee: fewer than 1 in 10 of the tracked answers", () => {
    assert.equal(GUARANTEE_LINE, "If AI names you in fewer than 1 in 10 answers after 90 days, your next month is free.")
    noDash(GUARANTEE_LINE)
    const applies = (named: number, asked: number) => guaranteeRule({ named, asked }).applies
    assert.equal(applies(0, 480), true)
    assert.equal(applies(47, 480), true) // 9.8%
    assert.equal(applies(48, 480), false, "exactly 1 in 10 does not qualify")
    assert.equal(applies(49, 480), false)
    assert.equal(applies(1, 10), false)
    assert.equal(applies(0, 1), true)
    assert.equal(applies(1, 9), false) // 11%
    assert.equal(applies(1, 11), true) // 9.09%
    assert.equal(applies(1, 40), true, "the old rule (named even once = void) is gone")
    assert.equal(applies(0, 0), true, "no answers recorded = I owed the checks")
    assert.equal(guaranteeRule({ named: 62, asked: 480 }).line, "AI named you in 62 of the 480 answers I checked in your first 90 days.")
    assert.equal(guaranteeRule({ named: 47, asked: 480 }).percent, 9.8)
    assert.deepEqual(sumTallies([{ named: 3, asked: 40 }, { named: 0, asked: 4 }, { named: 5, asked: 40 }]), { named: 8, asked: 84 })
  })

  await test("guarantee: the 90-day window", () => {
    const now = Date.parse("2026-12-01T00:00:00Z")
    const ago = (d: number) => new Date(now - d * DAY)
    assert.equal(guaranteeWindow(ago(89.9), now), "early")
    assert.equal(guaranteeWindow(ago(90), now), "due")
    assert.equal(guaranteeWindow(ago(150), now), "due")
    assert.equal(guaranteeWindow(ago(150.1), now), "late")
  })

  await test("day 90: the wording either way", () => {
    const yes = guaranteeText({ applies: true, credited: "99", via: "stripe" })
    assert.ok(yes.includes("fewer than 1 in 10") && yes.includes("$99 credit") && yes.includes("next month is free"))
    assert.ok(guaranteeText({ applies: true, credited: "99", via: "shopify" }).includes("Shopify billing"))
    const no = guaranteeText({ applies: false, credited: null, via: null })
    assert.ok(no.includes("does not apply"))
    for (const s of [yes, no]) noDash(s)
  })

  // ── Emails: render only, nothing sent ─────────────────────────────────────
  await test("emails render (dry run): monthly recap, quiet recap, day 90 both ways", async () => {
    const { default: MonthlyRecapEmail } = await import("../src/emails/MonthlyRecapEmail")
    const { default: Day90Email } = await import("../src/emails/Day90Email")
    const footer = { address: "18355355 Canada INC, Kanata, ON", unsubscribeUrl: "https://alphaa.app/unsubscribe?s=u_x&t=t" }
    const recap = composeRecap({ start: nov.start, metrics: recapMetrics({ cur: curParts, prev: prevParts, base, replies: { now: 9, prev: 5 }, posts: { now: 6, prev: 6 } }), counts: { blog: 4, social: 12, review: 9, ai_check: 4 }, next: nextLines({ scheduled: 3, waiting: 2, nextCheckDay: "Wednesday" }) })
    const rhtml = await html(React.createElement(MonthlyRecapEmail, { firstName: "Maria", brand: "CoolAir Pro", recap, dashboardUrl: "https://alphaa.app/dashboard/reports", footer }))
    for (const want of ["Your November", "Down 2 from October", "Up 5 since day 1", "Not measured at the start", "About 13.5 hours of work in November", "What I’m changing", "Unsubscribe", "Kanata"]) assert.ok(rhtml.includes(want), `recap email is missing: ${want}`)
    assert.ok(!/revenue you|earned you|made you \$/i.test(rhtml), "never a revenue claim")

    const quiet = composeRecap({ start: nov.start, metrics: [], counts: {}, next: nextLines({ scheduled: 0, waiting: 0, nextCheckDay: "Wednesday" }) })
    const qhtml = await html(React.createElement(MonthlyRecapEmail, { firstName: null, brand: "CoolAir Pro", recap: quiet, dashboardUrl: "https://alphaa.app/dashboard/reports", footer }))
    assert.ok(qhtml.includes("A quiet month") && qhtml.includes("Nothing is scheduled yet") && !qhtml.includes("What I did in"))

    const rows = diffSince(base, curParts)
    const report: Day90 = { at: at(90), startedAt: START, rows, engines: [], named: 62, asked: 480, line: guaranteeRule({ named: 62, asked: 480 }).line, guarantee: { applies: false, credited: null, via: null, text: guaranteeText({ applies: false, credited: null, via: null }) }, next: ["3 posts are scheduled to go out."], emailed: false }
    const d = await html(React.createElement(Day90Email, { firstName: "Maria", brand: "CoolAir Pro", report, reportUrl: "https://alphaa.app/dashboard/reports#day90", footer }))
    for (const want of ["Your first 90 days", "62 of the 480 answers", "does not apply", "Not measured at the start", "Unsubscribe"]) assert.ok(d.includes(want), `day-90 email is missing: ${want}`)
    assert.equal(day90Subject(report), "Your first 90 days: where you started and where you are")

    const credited: Day90 = { ...report, named: 9, line: guaranteeRule({ named: 9, asked: 480 }).line, guarantee: { applies: true, credited: "99", via: "stripe", text: guaranteeText({ applies: true, credited: "99", via: "stripe" }) } }
    const c = await html(React.createElement(Day90Email, { firstName: "Maria", brand: "CoolAir Pro", report: credited, reportUrl: "https://alphaa.app/dashboard/reports#day90", footer }))
    assert.ok(c.includes("Your next month is free") && c.includes("$99 credit"))
    assert.equal(day90Subject(credited), "Your first 90 days, and your next month is free")
  })

  await test("Google's own rating: the listing's average and total, never the newest 50 averaged", () => {
    // What Google's reviews.list answer says about the whole listing.
    assert.deepEqual(listingRatingOf({ averageRating: 4.6666665, totalReviewCount: 312, reviews: new Array(50) }), { averageRating: 4.6666665, totalReviewCount: 312 })
    assert.deepEqual(listingRatingOf({}), { averageRating: null, totalReviewCount: 0 }, "an empty answer is a listing with no reviews: a real 0")
    assert.deepEqual(listingRatingOf({ reviews: new Array(3) }), { averageRating: null, totalReviewCount: null }, "reviews but no totals: Google sent nothing to store")
    assert.deepEqual(listingRatingOf(null), { averageRating: null, totalReviewCount: null })
    assert.equal(listingRatingOf({ averageRating: 0, totalReviewCount: 0 }).averageRating, null, "no reviews = no rating, never 0.0")

    const now = new Date(at(60)), start = new Date(at(0))
    const busy = { google: { avg: 4.7, count: 312, at: at(60) }, synced: { count: 50, sum: 215, oldest: at(-40) }, firstReadFull: true }
    // Today: exactly what Google says, even though I only hold 50 reviews averaging 4.3.
    assert.deepEqual(ratingAsOf({ ...busy, after: { count: 0, sum: 0 } }, now), { avg: 4.7, count: 312 })
    // The start: Google's totals minus the 12 reviews (all five stars) that came since.
    const then = ratingAsOf({ ...busy, after: { count: 12, sum: 60 } }, start)!
    assert.equal(then.count, 300)
    assert.ok(Math.abs(then.avg! - (4.7 * 312 - 60) / 300) < 1e-9)
    assert.equal(then.avg!.toFixed(1), "4.7")
    // A date older than every review I hold on a busy listing: I can't know, so "not measured".
    assert.equal(ratingAsOf({ ...busy, synced: { count: 50, sum: 215, oldest: at(10) }, after: { count: 50, sum: 215 } }, start), null)
    // ...unless I hold every review Google counts.
    assert.deepEqual(ratingAsOf({ google: { avg: 4.5, count: 4, at: at(60) }, synced: { count: 4, sum: 18, oldest: at(10) }, after: { count: 4, sum: 18 }, firstReadFull: false }, start), { avg: null, count: 0 })
    // A listing with no reviews: a count of 0 and no rating.
    assert.deepEqual(ratingAsOf({ google: { avg: null, count: 0, at: at(60) }, synced: { count: 0, sum: 0, oldest: null }, after: { count: 0, sum: 0 }, firstReadFull: false }, now), { avg: null, count: 0 })
    // Before the first sync that stores Google's numbers: my own reviews, unless the first read was full.
    assert.deepEqual(ratingAsOf({ google: null, synced: { count: 8, sum: 36, oldest: at(-90) }, after: { count: 2, sum: 10 }, firstReadFull: false }, start), { avg: 26 / 6, count: 6 })
    assert.equal(ratingAsOf({ google: null, synced: { count: 50, sum: 215, oldest: at(-40) }, after: { count: 0, sum: 0 }, firstReadFull: true }, now), null)
    assert.equal(ratingAsOf({ google: null, synced: { count: 0, sum: 0, oldest: null }, after: { count: 0, sum: 0 }, firstReadFull: false }, now), null, "Google returned nothing: not measured")
    // The derived start never leaves the 1 to 5 scale.
    assert.equal(ratingAsOf({ google: { avg: 4.9, count: 10, at: at(60) }, synced: { count: 10, sum: 49, oldest: at(-5) }, after: { count: 9, sum: 9 } , firstReadFull: false }, start)!.avg, 5)
  })

  console.log(`\n${n} tests passed`)
}

main().catch((e) => { console.error(e); process.exit(1) })

// 2026-12-02: a zero work count that matches last month is left out (stored rows too).
assert.equal(keepRecapLine({ key: "replies", value: "0", dir: "flat" }), false)
assert.equal(keepRecapLine({ key: "posts", value: "0", dir: "down" }), true)
assert.equal(keepRecapLine({ key: "ai", value: "0 of 40", dir: "flat" }), true)
console.log("keepRecapLine OK")

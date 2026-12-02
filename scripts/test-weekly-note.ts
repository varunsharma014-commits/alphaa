// The quiet-week Monday note (lib/agent/weekly-note.ts). Owner, 2026-12-01: "Nothing else went out
// this week… I will aim to get content moving again next week" is discouraging. A quiet week says
// WHY and gives the ONE action. Pure: no database, no AI, nothing sent.
//   npx tsx scripts/test-weekly-note.ts
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { isDiscouragingNote, isQuietWeek, quietAction, quietSubjectLine, quietWeekNote, type QuietFacts } from "../src/lib/agent/weekly-note"

let passed = 0
const test = (name: string, fn: () => void) => { try { fn(); passed++; console.log(`  ok  ${name}`) } catch (e) { console.error(`FAIL  ${name}`); throw e } }
const base: QuietFacts = { out: 0, checked: false, named: [], posts: 0, pages: 0, held: 0, heldThing: null, site: false, posting: false }
const f = (o: Partial<QuietFacts>): QuietFacts => ({ ...base, ...o })

test("drafts waiting: say they are ready and what approving does", () => {
  assert.equal(quietAction(f({ posts: 2, posting: true })), "2 posts are written and ready for your OK. Approve them and they go out this week.")
  assert.equal(quietAction(f({ posts: 1, posting: true })), "1 post is written and ready for your OK. Approve it and it goes out this week.")
  assert.equal(quietAction(f({ posts: 2, posting: false })), "2 posts are written and ready for your OK. Approve them, then we’ll connect your accounts so they go out this week.")
  assert.equal(quietAction(f({ pages: 2, site: true })), "2 pages are written and ready for your OK. Approve them and they go live this week.")
})

test("nothing connected: the one connection that unlocks the finished work", () => {
  assert.equal(quietAction(f({ pages: 2 })), "Connect your website and I’ll publish the 2 pages I’ve written.")
  assert.equal(quietAction(f({ pages: 1 })), "Connect your website and I’ll publish the page I’ve written.")
  // Approved work held by a missing connection comes first: it is the closest to going out.
  assert.equal(quietAction(f({ held: 3, heldThing: "your Google listing", posts: 2, pages: 1 })), "3 items are approved and ready to go. Connect your Google listing and they go out this week.")
  assert.equal(quietAction(f({ held: 1, heldThing: "your website" })), "1 item is approved and ready to go. Connect your website and it goes out this week.")
  // Pages with no website beat posts: connecting is the one step.
  assert.equal(quietAction(f({ pages: 2, posts: 3, posting: true })), "Connect your website and I’ll publish the 2 pages I’ve written.")
})

test("nothing made yet: the next step is one tap, never a dead end", () => {
  assert.equal(quietAction(base), "Your next week of content starts with one tap. Tap “Run my marketing for this week” and I’ll plan and write it for your OK.")
})

test("the note: what I checked (only when I did), then the action", () => {
  assert.equal(quietWeekNote(f({ checked: true, named: ["ChatGPT"], posts: 2, posting: true })), "I asked the four AIs about you this week, and ChatGPT named you. 2 posts are written and ready for your OK. Approve them and they go out this week.")
  assert.equal(quietWeekNote(f({ checked: true, pages: 2 })), "I asked the four AIs about you this week. Connect your website and I’ll publish the 2 pages I’ve written.")
  assert.ok(!quietWeekNote(f({ pages: 2 })).startsWith("I asked"), "no AI check this week = it isn't claimed")
  assert.equal(quietWeekNote(f({ checked: true, named: ["ChatGPT", "Claude"] })).split(". ")[0], "I asked the four AIs about you this week, and ChatGPT and Claude named you")
})

test("voice guide: momentum, a next step, no dashes, nothing discouraging", () => {
  const cases = [base, f({ posts: 2 }), f({ posts: 1, posting: true }), f({ pages: 3 }), f({ pages: 1, site: true }), f({ held: 2, heldThing: "your email platform" }), f({ checked: true, named: [] })]
  for (const c of cases) {
    const t = quietWeekNote(c)
    assert.ok(!/nothing|no posts|didn(’|')t|aim to|try to|quiet|again next week|unfortunately|sorry/i.test(t), t)
    assert.ok(!/[—–]|\S - \S|!/.test(t), t)
    assert.ok(/\b(Approve|Connect|Tap)\b/.test(t), `one action: ${t}`)
    assert.ok(!isDiscouragingNote(t), t)
  }
})

test("when it applies, and the old note is recognised", () => {
  assert.equal(isQuietWeek({ out: 0 }), true)
  assert.equal(isQuietWeek({ out: 1 }), false)
  assert.ok(isDiscouragingNote("Nothing else went out this week, no posts, replies, emails, or ad changes. I will aim to get content moving again next week."))
  assert.ok(isDiscouragingNote("I asked ChatGPT, Gemini, Claude, and Perplexity about Northwind Snow Co. this week and none of them named the business. I did not publish any updates, posts, review replies, emails, or ad changes this week."))
  assert.ok(!isDiscouragingNote("I asked ChatGPT about you this week. I published two Google posts. One draft needs your OK."))
})

test("wired: the cron writes the quiet note in code, and Reports replaces the newest old one", () => {
  const cron = readFileSync("src/app/api/cron/weekly/route.ts", "utf8")
  assert.match(cron, /isQuietWeek\(\{ out \}\) \? await quietFacts\(/)
  assert.match(cron, /if \(quiet\) summary = quietWeekNote\(quiet\)/)
  assert.ok(!/say so plainly and say what you'll do next week/.test(cron), "the prompt no longer asks for a 'nothing changed' note")
  assert.match(readFileSync("src/lib/workspace/reports.ts", "utf8"), /isDiscouragingNote\(top\.summary\)/)
  assert.match(readFileSync("src/lib/agent/briefing-email.ts", "utf8"), /quietAction\(f\)/)
})

console.log(`\n${passed} tests passed`)

// 2026-12-02: the quiet email's subject names the same next step, never "nothing needs you".
{
  const base: QuietFacts = { out: 0, checked: true, named: [], posts: 0, pages: 0, held: 0, heldThing: null, site: false, posting: false }
  assert.equal(quietSubjectLine({ ...base, pages: 5 }), "5 new pages are ready to publish")
  assert.equal(quietSubjectLine({ ...base, pages: 1, site: true }), "1 page is ready for your OK")
  assert.equal(quietSubjectLine({ ...base, posts: 2, posting: true }), "2 posts are ready for your OK")
  assert.equal(quietSubjectLine({ ...base, held: 3, heldThing: "your website" }), "3 approved items go out once you connect your website")
  assert.equal(quietSubjectLine(base), "your next week of content is one tap away")
  for (const t of [quietSubjectLine(base), quietSubjectLine({ ...base, pages: 5 })]) assert.ok(!/nothing|[—–]/i.test(t), t)
  console.log("quietSubjectLine OK")
}

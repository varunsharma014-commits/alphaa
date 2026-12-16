// Social listening, creator briefs, community tasks, reel checks, answer sorting. Pure, offline.
//   npx tsx scripts/test-social-gaps.ts
import assert from "node:assert/strict"
import { mentionQueries, sortMentions, mentionLine } from "../src/lib/social/listen"
import { creatorBrief, disclosureProblems } from "../src/lib/creators/brief"
import { communityTasks, weeklyCommunity, communityLine, answerShell } from "../src/lib/social/community"
import { reelProblems, reelText, REEL_RULES, type ReelScript } from "../src/lib/creative/reel"
import { sortAnswers, answerLine } from "../src/lib/social/inbox"

let n = 0
function t(name: string, fn: () => void) { fn(); n++; console.log("ok", name) }

t("mention queries quote the name and add rivals", () => {
  const q = mentionQueries("Acme Heating", ["Rival Co"])
  assert.ok(q[0].q.includes('"Acme Heating"')); assert.equal(q[0].about, "you")
  assert.ok(q.some((x) => x.about === "rival" && x.q.includes("Rival Co")))
})
t("sortMentions drops own site and social, keeps a real mention", () => {
  const items = [
    { title: "Acme Heating", url: "https://acme.com/", description: "our site" },
    { title: "Acme Heating on Facebook", url: "https://facebook.com/acme", description: "Acme Heating" },
    { title: "Best furnace repair in town", url: "https://localblog.com/best", description: "We used Acme Heating and they were great, quick and fair." },
    { title: "Unrelated page", url: "https://other.com/x", description: "nothing here" },
  ] as any
  const m = sortMentions([{ about: "you", who: "Acme Heating", items }], { business: "Acme Heating", ownHost: "acme.com" })
  assert.equal(m.length, 1); assert.equal(m[0].host.replace("www.", ""), "localblog.com")
  assert.ok(mentionLine(m)); assert.equal(mentionLine([]), null)
})
t("creator brief has disclosure and flags missing facts", () => {
  const b = creatorBrief({ business: "Acme Heating" }, { creator: "@jo", platform: "instagram", deal: "paid", message: "Same-day furnace repair" } as any)
  assert.ok(/#ad|paid partnership/i.test(b.body)); assert.ok(b.body.includes("Acme Heating")); assert.ok(!/alphaa/i.test(b.body))
})
t("disclosure checker", () => {
  assert.ok(disclosureProblems("Love my new furnace!").some((p) => p.level === "fix"))
  assert.ok(!disclosureProblems("#ad Love my new furnace from Acme Heating!", { business: "Acme Heating" }).some((p) => p.level === "fix"))
  assert.ok(disclosureProblems("Great stuff #sp").some((p) => p.level === "fix"))
})
t("community tasks: owner joins, weekly 3, answer shell", () => {
  const f = { business: "Acme Heating", type: "hvac", city: "Ottawa", state: "ON" }
  assert.ok(communityTasks(f).length >= 5)
  const w = weeklyCommunity(f, new Date("2026-12-16")); assert.equal(w.length, 3)
  assert.ok(communityLine(w)); assert.notEqual(JSON.stringify(w), JSON.stringify(weeklyCommunity(f, new Date("2026-12-23"))))
  const a = answerShell("Who fixes furnaces in Ottawa?", f); assert.ok(a.draft.length > 20)
})
const good: ReelScript = {
  hook: "Your furnace is lying to you", headline: "Furnace warning signs you miss",
  scenes: [{ seconds: 5, onScreen: "Furnace warning signs", voiceover: "x", shot: "close up" }, { seconds: 6, onScreen: "Weak heat", voiceover: "y", shot: "wide" }, { seconds: 4, onScreen: "Loud noise", voiceover: "z", shot: "cut" }],
  cta: "Book a free check today", onScreenCta: "Book a free check", endCardLine: "acme.com",
}
t("reel checker", () => {
  assert.deepEqual(reelProblems(good), [])
  assert.ok(reelProblems({ ...good, headline: "Too short" }).length)
  assert.ok(reelProblems({ ...good, onScreenCta: "" }).length)
  assert.ok(reelProblems({ ...good, endCardLine: "" }).length)
  assert.ok(reelText(good, "cap").includes("End card")); assert.ok(REEL_RULES.length >= 5)
})
t("answer sorting: complaint first, spam gone, draft present", () => {
  const now = new Date("2026-12-16T12:00:00Z")
  const a = sortAnswers([
    { id: "1", source: "Google review", who: "Ann", text: "Great work, thanks!", at: "2026-12-15T12:00:00Z", stars: 5 },
    { id: "2", source: "Google review", who: "Bob", text: "Terrible, the tech was late and rude. I want a refund.", at: "2026-12-14T12:00:00Z", stars: 1 },
    { id: "3", source: "x", who: "bot", text: "Buy cheap followers http://spam.biz", at: "2026-12-15T12:00:00Z" },
  ], { business: "Acme Heating" }, now)
  assert.equal(a[0].id, "2"); assert.ok(a[0].urgent); assert.ok(!a.some((x) => x.id === "3"))
  assert.ok(answerLine(a)?.title.includes("answer")); assert.equal(answerLine([]), null)
})
console.log(`\n${n} passed`)

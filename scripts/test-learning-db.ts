// DB tests for "the app learns" (lib/learning) end to end, no AI, nothing published or sent.
// Needs a throwaway LOCAL Postgres with the schema pushed; refuses any other host.
//   initdb + pg_ctl on a spare port, createdb alphaa_learn, DATABASE_URL=… npx prisma db push
//   TEST_DATABASE_URL=postgresql://u@localhost:5461/alphaa_learn RESEND_API_KEY=re_test npx tsx scripts/test-learning-db.ts
import assert from "node:assert/strict"

const url = process.env.TEST_DATABASE_URL ?? ""
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) { console.error("Set TEST_DATABASE_URL to a local throwaway database."); process.exit(1) }
process.env.DATABASE_URL = url
// lib/auth.ts wraps Clerk's auth() in React's cache(), which only exists inside Next's server
// build. Nothing here signs in, so a pass-through stands in for it.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const react = require("react") as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f

async function main() {
  const { db } = await import("../src/lib/db")
  const versions = await import("../src/lib/draft-versions")
  const facts = await import("../src/lib/learning/facts")
  const store = await import("../src/lib/learning/store")
  const { distillRules } = await import("../src/lib/learning/distill")
  const { plannerExtras } = await import("../src/lib/learning/planner")
  const { voiceFor, voiceText } = await import("../src/lib/voice")
  const { saveAgentSettings, getAgentSettings } = await import("../src/lib/agent/settings")

  const stamp = Date.now()
  const user = await db.user.create({ data: { clerkId: `learn_${stamp}`, email: `learn${stamp}@example.com`, businessName: "Acme Heating", businessType: "HVAC contractor", city: "Ottawa", state: "ON", plan: "pro" } })
  let passed = 0
  const ok = (name: string) => { passed++; console.log(`ok  ${name}`) }
  try {
    // 1. A [bracket] filled in the saved editor becomes a fact, and every writer's facts carry it.
    const orig = "## What does a furnace tune-up cost?\n\nA tune-up costs [your price for a tune-up] and we are open [your opening hours].\n\nBook today! We can't wait to see you!"
    const draft = await db.mockActivity.create({ data: { userId: user.id, type: "post_draft", title: "Drafted a post", metadata: { title: "Tune-up cost", markdown: orig, status: "ready", topic: "cost" } } })
    const edited = "## What does a furnace tune-up cost?\n\nA tune-up costs $129 and we are open Mon to Fri 8am to 6pm.\n\nBook today. We look forward to seeing you."
    const autosave = await versions.saveDraftText(user.id, draft.id, { markdown: edited, by: "owner", baseRev: 0 })
    assert.ok(autosave.ok)
    assert.equal((await facts.getFactStore(user.id)).facts.length, 0, "an autosave alone teaches nothing (the owner may still be typing)")
    const saved = await versions.saveDraftText(user.id, draft.id, { markdown: edited, by: "owner", checkpoint: "save" })
    assert.ok(saved.ok)
    const st = await facts.getFactStore(user.id)
    assert.deepEqual(st.facts.map((f) => [f.label, f.value, f.source, f.answered]).sort(), [["Opening hours", "Mon to Fri 8am to 6pm", "owner", "[your opening hours]"], ["Price for a tune-up", "$129", "owner", "[your price for a tune-up]"]])
    ok("bracket fills in a saved version become owner facts, with what they answered")

    // factsOf() (lib/content.ts) appends exactly this cached block unless the voice text already carries it.
    const block = facts.factsCached(user.id)
    assert.match(block, /WHAT I KNOW ABOUT THIS BUSINESS/)
    assert.match(block, /Price for a tune-up: \$129/)
    const v = await voiceFor(user.id)
    assert.ok(v?.includes("Opening hours: Mon to Fri 8am to 6pm"), "voiceFor carries the facts to writers that only ask for the voice")
    assert.equal(v!.split("WHAT I KNOW ABOUT THIS BUSINESS").length - 1, 1)
    ok("the cached block (factsOf) and voiceFor() give the facts to every writer")

    const told = await facts.takeUntold(user.id)
    assert.equal(told.length, 2)
    assert.equal((await facts.takeUntold(user.id)).length, 0)
    ok("“Saved for next time” is told once")

    // A website read can't overwrite what the owner said.
    await facts.learnFacts(user.id, [{ label: "Opening hours", value: "24/7", source: "site" }, { label: "Years in business", value: "Since 2009", source: "site" }])
    const after = await facts.getFactStore(user.id)
    assert.equal(after.facts.find((f) => f.kind === "hours")?.value, "Mon to Fri 8am to 6pm")
    assert.equal(after.facts.find((f) => f.kind === "years")?.source, "site")
    ok("owner facts win over website facts in the store")

    // A fact confirmed in the chat (settings `facts`, lib/chat/memory.ts) shows in the same list and reaches writers.
    await saveAgentSettings(user.id, { facts: [{ id: "c1", text: "We offer free parking behind the shop.", at: new Date().toISOString(), source: "chat" }] })
    let merged = await facts.getFactStore(user.id)
    assert.ok(merged.facts.some((f) => f.id === "chat:c1" && f.source === "owner"))
    await facts.saveFactStore(user.id, merged)
    assert.ok(!(await getAgentSettings(user.id)).known!.facts.some((f) => f.id.startsWith("chat:")), "chat facts are never copied into my store")
    assert.ok((await voiceFor(user.id))!.includes("- We offer free parking behind the shop. (the owner told me)"))
    assert.equal(await facts.changeChatFact(user.id, "chat:c1", "Free parking is behind the shop, off Main Street."), true)
    assert.equal((await getAgentSettings(user.id)).facts![0].text, "Free parking is behind the shop, off Main Street.")
    assert.equal(await facts.changeChatFact(user.id, "chat:c1", null), true)
    merged = await facts.getFactStore(user.id)
    assert.ok(!merged.facts.some((f) => f.id.startsWith("chat:")))
    assert.equal(await facts.changeChatFact(user.id, "chat:nope", null), false)
    ok("facts confirmed in the chat join the same list, reach writers, and are edited where they live")

    // 2. Edits → rules, gated at 2 edits, stored on the voice with their evidence.
    let log = await store.getLog(user.id)
    assert.deepEqual(log.edits.map((e) => e.id), [`blog:${draft.id}`])
    assert.deepEqual(log.edits[0].signals.bangs, [2, 0])
    assert.equal((await distillRules(user.id, { force: true, noAi: true })).skipped, "no_voice")
    await saveAgentSettings(user.id, { voice: { analyzedAt: new Date().toISOString(), read: [], detected: { language: "English", formality: "balanced", emoji: "none", person: "we" }, phrases: [], avoid: [], options: [{ id: "a", name: "Plain", summary: "", guide: "Plain and direct.", sample: "" }], chosen: "a", style: { language: "English", formality: "balanced", emoji: "none", length: "normal", person: "we" } } })
    let d = await distillRules(user.id, { force: true, noAi: true })
    assert.equal(d.added.length, 0, "one edit is never a rule")
    await store.recordEdit(user.id, "gbp", "post1", "Winter is coming! Book your furnace check now!", "Winter is coming. Book your furnace check now.")
    d = await distillRules(user.id, { force: true, noAi: true })
    assert.equal(d.added.length, 1)
    assert.deepEqual(d.added[0].evidence.sort(), [`blog:${draft.id}`, "gbp:post1"].sort())
    const voice = (await getAgentSettings(user.id)).voice!
    assert.match(voiceText(voice), /Learned from the owner's own edits and feedback[\s\S]*Don't use exclamation marks\./)
    ok("the same change in 2 edits becomes a rule on the voice, with its evidence; 1 edit does not")

    const rules = await store.decideLearnedRule(user.id, d.added[0].id, false)
    assert.equal(rules[0].status, "off")
    assert.doesNotMatch(voiceText((await getAgentSettings(user.id)).voice!), /exclamation/)
    assert.equal((await distillRules(user.id, { force: true, noAi: true })).added.length, 0, "a rule the owner turned off is not proposed again")
    ok("“Don’t do that” removes the rule from every prompt and it never comes back")

    // 3. Feedback → planner suppression, and the 3-in-a-row flag.
    await store.recordFeedback(user.id, { kind: "blog", itemId: "a1", verdict: "down", reason: "not_relevant", topic: "Commercial boiler maintenance contracts" })
    let extras = await plannerExtras(user.id)
    assert.equal(extras.skip("Commercial boiler maintenance contracts explained"), false, "once is not a pattern")
    const second = await store.recordFeedback(user.id, { kind: "social", itemId: "a2", verdict: "deleted", topic: "Boiler maintenance contracts for commercial buildings" })
    assert.equal(second.flagged, false)
    // The reason arrives a moment after the delete (the "why" sheet): same record, now with a reason.
    await store.recordFeedback(user.id, { kind: "social", itemId: "a2", verdict: "deleted", reason: "not_relevant" })
    log = await store.getLog(user.id)
    assert.equal(log.feedback.length, 2)
    assert.equal(log.feedback[1].topic, "Boiler maintenance contracts for commercial buildings", "the topic survives the reason update")
    const third = await store.recordFeedback(user.id, { kind: "gbp", itemId: "a3", verdict: "down", reason: "too_long" })
    assert.equal(third.flagged, true)
    const flags = await db.mockActivity.findMany({ where: { userId: user.id, type: store.HEALTH_FLAG } })
    assert.equal(flags.length, 1)
    assert.equal((flags[0].metadata as { reason: string; items: unknown[] }).reason, "rejections")
    await store.recordFeedback(user.id, { kind: "gbp", itemId: "a4", verdict: "down" })
    assert.equal(await db.mockActivity.count({ where: { userId: user.id, type: store.HEALTH_FLAG } }), 1, "one flag per 14 days")
    ok("3 rejections in a row write ONE health flag for the founder digest")

    // plannerExtras is memoised a minute: read the suppression straight from the store.
    const learned = await store.plannerLearning(user.id)
    assert.equal(learned.skip("Why commercial boiler maintenance contracts matter"), true)
    assert.equal(learned.skip("How to pick a furnace filter"), false)
    assert.match(learned.avoidText, /not relevant/)
    ok("a topic called “not relevant” twice is suppressed for the planner")

    // 4. The planner gets dated seasonal facts for this business and country (+ the owner's own date).
    const { addDate } = await import("../src/lib/learning/facts-rules")
    const soon = new Date(Date.now() + 10 * 86_400_000)
    await facts.saveFactStore(user.id, addDate(await facts.getFactStore(user.id), { label: "Our customer appreciation day", month: soon.getUTCMonth() + 1, day: soon.getUTCDate() }))
    const { upcomingSeasons } = await import("../src/lib/learning/seasons")
    const s = upcomingSeasons({ country: "ca", businessType: user.businessType, ownerDates: (await facts.getFactStore(user.id)).dates })
    assert.equal(s[0].kind, "owner")
    assert.match(s[0].text, /Our customer appreciation day is .* \(in 10 days\)/)
    extras = await plannerExtras(user.id)
    assert.ok(Array.isArray(extras.facts))
    ok("the owner's key date reaches the planner as a dated fact")

    // 5. One log row per brand, updated in place (it must not flood the activity lists).
    assert.equal(await db.mockActivity.count({ where: { userId: user.id, type: store.LEARNING_LOG } }), 1)
    ok("one learning_log row per brand")
    console.log(`\n${passed} passed`)
  } finally {
    await db.user.delete({ where: { id: user.id } }).catch(() => null)
    await db.$disconnect()
  }
}

main().catch((err) => { console.error(err); process.exit(1) })

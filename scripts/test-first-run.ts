// Carry the free check over + start work at payment (lib/free-check*.ts, lib/first-run*.ts).
//   npx tsx scripts/test-first-run.ts --pure                         (mapping, checks, state machine; no database)
//   npx tsx --env-file=.env.local scripts/test-first-run.ts          (+ import, idempotency, plan gates, runner, resume)
// The database part needs the LOCAL dev database (refuses anything else), seeds its own ScanLead and
// brands, calls no AI (the reviewer and the step bodies are stand-ins), publishes and emails nothing,
// and deletes what it made.
import assert from "node:assert/strict"
import * as React from "react"

const react = ((React as unknown as { default?: object }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f
process.env.CRON_SECRET ||= "test-secret-test-secret-123456"
const PURE = process.argv.includes("--pure")
if (PURE) process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"

let passed = 0
const t = async (name: string, fn: () => unknown) => { await fn(); passed++; console.log(`ok - ${name}`) }

const FAQ = `<section>
  <h2>Frequently asked questions</h2>
  <h3>How much does a tap repair cost?</h3>
  <p>A tap repair is $95, parts included. We quote before we start &amp; never add fees.</p>
  <h3>Do you work on Saturdays?</h3>
  <p>Yes. We answer calls on Saturdays from [add your opening hours].</p>
  <h3>Which areas do you cover?</h3>
  <p>We cover <strong>Kanata</strong> and Stittsville. See <a href="https://fakeplumbing.test/areas">our areas</a>.</p>
</section>`
const TEASER = "A dripping tap wastes more water than most people think.\n\nAt Fake Plumbing we fix taps the same day you call, in Kanata and Stittsville. A repair is $95 with parts included.\n\nCall us before the drip becomes a stain."
const SECOND = "Most leaks start small and stay hidden for weeks.\n\nA quick look under the sink once a month catches them early. If you see a damp patch, turn the valve off and call Fake Plumbing."
const GOOGLE = "Need a tap fixed in Kanata? Fake Plumbing repairs taps the same day you call, for $95 with parts included. Call us today."
const lead = (over: Record<string, unknown> = {}) => ({
  id: "lead0000000001",
  businessName: "Fake Plumbing",
  businessUrl: "https://fakeplumbing.test",
  city: "Kanata",
  engineResponses: {
    chatgpt: { query: "who fixes taps in Kanata", appeared: false, mentioned: ["Rival Pipes"] },
    claude: { query: "who fixes taps in Kanata", appeared: true, mentioned: ["Fake Plumbing"] },
    gemini: { query: "who fixes taps in Kanata", appeared: false, mentioned: [] },
    perplexity: { query: "who fixes taps in Kanata", appeared: false, mentioned: [] },
  },
  ogData: {
    title: "Fake Plumbing | Tap repairs in Kanata", description: "Same day tap repairs for $95, parts included.",
    insights: { industry: "plumber", query: "who fixes taps in Kanata" },
    quickFix: { faqHtml: FAQ, jsonLd: "<script type=\"application/ld+json\">{}</script>", targetQuestion: "How much does a tap repair cost?" },
    demoTeaser: { v: 1, title: "Answering “who fixes taps in Kanata”", why: "3 of the 4 AIs I asked didn’t name you.", text: TEASER, headline: "Fix the drip today", image: false, at: "2026-11-28T00:00:00.000Z" },
    demoWeek: { v: 1, status: "done", startedAt: "2026-11-28T00:00:00.000Z", ip: "x", email: "x", steps: [], trends: [], items: [
      { kind: "google", day: "Tuesday", title: "Tap repairs in Kanata", why: "Customers ask AI this.", text: GOOGLE },
      { kind: "social", day: "Wednesday", title: "Answering “who fixes taps in Kanata”", why: "3 of the 4 AIs I asked didn’t name you.", text: TEASER, teaser: true, image: 0 },
      { kind: "social", day: "Friday", title: "Catch leaks early", why: "Keeps you in front of customers this week.", text: SECOND, image: 1 },
      { kind: "social", day: "Sunday", title: "Broken", why: "x", failed: true },
    ] },
    demoWeekImages: ["AAAA", "BBBB"],
    snapshot: { v: 1, at: "2026-11-28T00:00:00.000Z",
      brand: { logo: null, colors: ["#0a66c2", "#f59e0b", "nope"], font: "Inter", tone: "Plain and direct.", observation: null },
      content: { blog: null, social: [], ideas: [{ title: "What does a tap repair cost in Kanata?", why: "No AI named you for “who fixes taps in Kanata”." }, { title: "The best plumber guide", why: "x" }] },
      competitors: [{ name: "Rival Pipes", domain: "rivalpipes.test", aiMentions: 1, checked: 4, googleRank: null, score: null, has: [] }, { name: "No Site Co", domain: null, aiMentions: 1, checked: 4, googleRank: null, score: null, has: [] }, { name: "Yelp", domain: "yelp.com", aiMentions: 1, checked: 4, googleRank: null, score: null, has: [] }],
    },
    ...over,
  },
})

async function pure() {
  const R = await import("../src/lib/free-check-rules")
  const F = await import("../src/lib/first-run-rules")

  await t("FAQ block → page draft: answer-first markdown, placeholder answers left out, links and entities kept", () => {
    const pairs = R.faqPairs(FAQ)
    assert.equal(pairs.length, 3)
    const p = R.pageFromQuickFix("L1", "Fake Plumbing", lead().ogData.quickFix)!
    assert.ok(p)
    assert.equal(p.dropped, 1)
    assert.ok(!/\[add/.test(p.markdown))
    assert.ok(p.markdown.startsWith("## How much does a tap repair cost?"))
    assert.ok(p.markdown.includes("& never add fees"))
    assert.ok(p.markdown.includes("[our areas](https://fakeplumbing.test/areas)"))
    assert.ok(p.markdown.includes("**Kanata**"))
    assert.equal(p.jsonLd, null) // the JSON-LD still has the dropped question
    assert.equal(p.topic, "How much does a tap repair cost?")
    assert.equal(R.pageFromQuickFix("L1", "X", { faqHtml: "<h3>Q?</h3><p>[add this]</p>", jsonLd: "x", targetQuestion: "Q?" }), null)
  })
  await t("collect: page, 1 Google update, 2 social posts (teaser once, failed item out), brand, ideas, rivals with a website", () => {
    const b = R.collect([lead()])
    assert.deepEqual(b.scanIds, ["lead0000000001"])
    assert.equal(b.posts.filter((p) => p.kind === "google").length, 1)
    const social = b.posts.filter((p) => p.kind === "social")
    assert.equal(social.length, 2)
    assert.equal(social.find((p) => p.text === TEASER)!.headline, "Fix the drip today")
    assert.deepEqual(b.brand, { logo: null, colors: ["#0a66c2", "#f59e0b"], font: "Inter", tone: "Plain and direct." })
    assert.equal(b.ideas.length, 2)
    // The free check's own sentence was wrong ("No AI named you"): the count is worked out again.
    assert.equal(b.ideas[0].why, "From your free check: 3 of 4 AIs answered “who fixes taps in Kanata” without naming you.")
    assert.deepEqual(b.rivals.map((r) => r.host), ["rivalpipes.test", "yelp.com"])
  })
  await t("collect: teaser alone (no week) is one social post; newest scan wins per kind", () => {
    const old = lead()
    const fresh = { ...lead({ demoWeek: undefined, quickFix: undefined, snapshot: undefined }), id: "lead0000000002" }
    const b = R.collect([fresh, old])
    assert.equal(b.posts.length, 1)
    assert.equal(b.posts[0].scanId, "lead0000000002")
    assert.equal(b.page!.scanId, "lead0000000001")
    assert.deepEqual(b.scanIds.sort(), ["lead0000000001", "lead0000000002"])
    assert.equal(R.collect([]).scanIds.length, 0)
  })
  await t("post checks: placeholder, banned word, invented number, hype all stay out; real posts pass", () => {
    const b = R.collect([lead()])
    const rules = { banned: ["cheap"], brand: "Fake Plumbing" }
    for (const p of b.posts) assert.deepEqual(R.postProblems(p, b.facts, rules), [], p.text.slice(0, 30))
    const base = b.posts.find((p) => p.kind === "social")!
    assert.ok(R.postProblems({ ...base, text: `${TEASER}\nCall [your phone number].` }, b.facts, rules).some((x) => x.includes("placeholder")))
    assert.ok(R.postProblems({ ...base, text: `${TEASER}\nCheap and quick.` }, b.facts, rules).some((x) => x.includes("never-use")))
    assert.ok(R.postProblems({ ...base, text: `${TEASER}\nWe have fixed 4,000 taps.` }, b.facts, rules).length > 0)
    assert.ok(R.postProblems({ ...base, text: `Unlock the secret to dry floors with us today.\n\n${SECOND}` }, b.facts, rules).length > 0)
    assert.ok(R.proseProblems("The best plumber guide").length > 0)
    assert.deepEqual(R.proseProblems("What does a tap repair cost in Kanata?"), [])
  })
  await t("plan gates: Starter holds social + Google, Pro imports them; an upgrade reveals held posts; nothing twice", () => {
    const b = R.collect([lead()])
    const starter = R.plan(b, R.emptyRecord(), false)
    assert.equal(starter.todo.posts.length, 0)
    assert.equal(starter.hold.length, 3)
    assert.ok(starter.todo.page && starter.todo.ideas.length === 2 && starter.todo.rivals.length === 2)
    assert.ok(R.needsPro("social") && R.needsPro("google") && !R.needsPro("page"))
    let rec = R.emptyRecord()
    const at = new Date().toISOString()
    for (const p of starter.hold) rec = R.settle(rec, { key: p.key, kind: p.kind, status: "held", title: p.title, scanId: p.scanId, held: p, at })
    rec = R.settle(rec, { key: b.page!.key, kind: "page", status: "imported", title: "t", scanId: "x", id: "d1", at })
    const again = R.plan(b, rec, false)
    assert.equal(again.hold.length, 0)
    assert.equal(again.todo.page, null)
    const pro = R.plan(b, rec, true)
    assert.equal(pro.todo.posts.length, 3)
    // The scan is gone (deleted lead): held posts still come back from the record.
    assert.equal(R.plan(R.collect([]), rec, true).todo.posts.length, 3)
    for (const p of pro.todo.posts) rec = R.settle(rec, { key: p.key, kind: p.kind, status: "imported", title: p.title, scanId: p.scanId, id: "s", at })
    assert.equal(R.plan(b, rec, true).todo.posts.length, 0)
    assert.equal(rec.items.length, 4)
  })

  const T0 = new Date("2026-11-30T10:00:00Z")
  const at = (min: number) => new Date(T0.getTime() + min * 60_000)
  await t("state machine: import first, then the checks, then the topic plan, the week last", () => {
    let s = F.newState("checkout", T0)
    assert.deepEqual(F.runnable(s, T0), ["import"])
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done", detail: "x" }, T0)
    assert.deepEqual(F.runnable(s, T0).sort(), ["ai_scan", "brand", "competitors", "site_check"])
    for (const k of ["ai_scan", "site_check", "brand"] as const) s = F.finish(F.begin(s, k, T0), k, { status: "done" }, T0)
    assert.deepEqual(F.runnable(s, T0), ["competitors"])
    s = F.finish(F.begin(s, "competitors", T0), "competitors", { status: "skipped", detail: "none yet" }, T0)
    assert.deepEqual(F.runnable(s, T0), ["keywords"])
    s = F.finish(F.begin(s, "keywords", T0), "keywords", { status: "failed", note: "boom" }, T0)
    assert.equal(F.stepOf(s, "keywords").status, "waiting") // a failure is tried again
    assert.deepEqual(F.runnable(s, T0), []) // ...but not before its retry time
    assert.deepEqual(F.runnable(s, at(6)), ["keywords"])
    s = F.finish(F.begin(s, "keywords", at(6)), "keywords", { status: "done" }, at(6))
    assert.deepEqual(F.runnable(s, at(6)), ["week"])
    assert.equal(s.finishedAt, null)
    s = F.finish(F.begin(s, "week", at(6)), "week", { status: "done", detail: "1 page", ref: "w1" }, at(7))
    assert.equal(s.finishedAt, at(7).toISOString())
    assert.deepEqual(F.runnable(s, at(8)), [])
    assert.equal(F.stepOf(s, "week").ref, "w1")
  })
  await t("locked store, nothing to read: a step sent to wait for tomorrow no longer holds up the topic plan or the first week", () => {
    let s = F.newState("shopify", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "skipped", detail: "x" }, T0)
    for (const k of ["site_check", "brand"] as const) s = F.finish(F.begin(s, k, T0), k, { status: "done" }, T0)
    s = F.finish(F.begin(s, "competitors", T0), "competitors", { status: "skipped", detail: F.ASK_TYPE_DETAIL }, T0)
    s = F.finish(F.begin(s, "ai_scan", T0), "ai_scan", { status: "retry", note: "no questions", afterMs: F.msToTomorrow(T0) }, T0)
    assert.equal(F.stepOf(s, "ai_scan").status, "waiting")
    assert.deepEqual(F.runnable(s, at(1)), ["keywords"]) // used to be [] until tomorrow
    s = F.finish(F.begin(s, "keywords", at(1)), "keywords", { status: "skipped", detail: F.ASK_TYPE_DETAIL }, at(1))
    assert.deepEqual(F.runnable(s, at(2)), ["week"])
    // a short wait (a failure's 5 minutes) still holds the next step back
    let u = F.newState("shopify", T0)
    u = F.finish(F.begin(u, "import", T0), "import", { status: "done" }, T0)
    u = F.finish(F.begin(u, "ai_scan", T0), "ai_scan", { status: "failed", note: "boom" }, T0)
    assert.ok(!F.runnable(u, at(1)).includes("keywords"))
  })
  await t("what do you sell: the answer reopens the steps that asked, and only those", () => {
    let s = F.newState("shopify", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done" }, T0)
    for (const k of ["ai_scan", "competitors", "keywords"] as const) s = F.finish(F.begin(s, k, T0), k, { status: "skipped", detail: F.ASK_TYPE_DETAIL }, T0)
    s = F.finish(F.begin(s, "site_check", T0), "site_check", { status: "done" }, T0)
    s = F.finish(F.begin(s, "brand", T0), "brand", { status: "done", detail: "kept" }, T0)
    s = F.finish(F.begin(s, "week", T0), "week", { status: "done", detail: "1 page" }, T0)
    assert.ok(s.finishedAt)
    assert.equal(F.asksForType(s), true)
    const r = F.reopenForType(s)
    assert.equal(r.finishedAt, null)
    assert.equal(F.asksForType(r), false)
    assert.deepEqual(F.runnable(r, at(1)), ["ai_scan", "competitors"])
    assert.equal(F.stepOf(r, "brand").detail, "kept")
    assert.equal(F.stepOf(r, "week").status, "done")
    assert.equal(F.reopenForType(F.newState("checkout", T0)).finishedAt, null) // nothing asked: unchanged
  })
  await t("the question line is first person, no dashes, no exclamation marks", () => {
    assert.ok(!/[—–!]|\b(engine|system|platform|tool)\b/i.test(F.ASK_TYPE_DETAIL))
  })
  await t("retries: a quota waits for tomorrow, 3 tries then skipped with the weekly-check line; failed 3 times = failed", () => {
    let s = F.newState("checkout", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done" }, T0)
    const wait = F.msToTomorrow(T0)
    assert.equal(new Date(T0.getTime() + wait).toISOString(), "2026-12-01T00:05:00.000Z")
    s = F.finish(F.begin(s, "ai_scan", T0), "ai_scan", { status: "retry", note: "quota", afterMs: wait }, T0)
    assert.equal(F.stepOf(s, "ai_scan").status, "waiting")
    assert.ok(!F.runnable(s, at(60)).includes("ai_scan"))
    assert.equal(F.nextWake(s)!.toISOString(), "2026-12-01T00:05:00.000Z")
    const tomorrow = new Date("2026-12-01T00:06:00Z")
    assert.ok(F.runnable(s, tomorrow).includes("ai_scan"))
    s = F.finish(F.begin(s, "ai_scan", tomorrow), "ai_scan", { status: "retry", note: "quota" }, tomorrow)
    s = F.finish(F.begin(s, "ai_scan", at(3000)), "ai_scan", { status: "retry", note: "quota" }, at(3000))
    assert.equal(F.stepOf(s, "ai_scan").status, "skipped")
    assert.equal(F.stepOf(s, "ai_scan").detail, F.LATER)
    for (let i = 0; i < 3; i++) s = F.finish(F.begin(s, "site_check", at(4000 + i * 10)), "site_check", { status: "failed", note: "x" }, at(4000 + i * 10))
    assert.equal(F.stepOf(s, "site_check").status, "failed")
  })
  await t("resume: a run cut off by a deploy goes back to waiting; a live run elsewhere is left alone; 72h = wrapped up", () => {
    let s = F.newState("checkout", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done" }, T0)
    s = F.begin(F.begin(s, "ai_scan", T0), "site_check", T0)
    s = { ...s, runner: "old", beat: at(1).toISOString() }
    assert.ok(F.heldElsewhere(s, "new", at(2)))
    assert.equal(F.recover(s, at(2)), s) // heartbeat fresh: untouched
    assert.ok(!F.heldElsewhere(s, "new", at(6)))
    const r = F.recover(s, at(6))
    assert.equal(F.stepOf(r, "ai_scan").status, "waiting")
    assert.equal(F.stepOf(r, "ai_scan").tries, 1)
    assert.ok(F.runnable(r, at(6)).includes("ai_scan") && F.runnable(r, at(6)).includes("site_check"))
    assert.equal(F.stepOf(F.recover(s, at(2), true), "ai_scan").status, "waiting") // this process knows it isn't running them
    const late = F.recover(s, at(73 * 60))
    assert.ok(late.finishedAt)
    assert.ok(late.steps.every((x) => F.ended(x.status)))
    assert.equal(F.stepOf(late, "week").detail, F.LATER)
  })
  await t("contract: 7 steps in the agreed order, first-person labels with no dashes, href only when done", () => {
    let s = F.newState("checkout", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done", detail: "I brought over the page I drafted." }, T0)
    const steps = F.publicSteps(s)
    assert.deepEqual(steps.map((x) => x.key), ["import", "ai_scan", "site_check", "competitors", "brand", "week", "keywords"])
    for (const x of steps) { assert.ok(x.label.length > 8 && !/[—–]| - /.test(x.label)); assert.deepEqual(Object.keys(x).filter((k) => !["key", "label", "status", "detail", "href"].includes(k)), []) }
    assert.equal(steps[0].href, "/dashboard")
    assert.equal(steps[1].href, undefined)
    assert.deepEqual(Object.keys(F.NO_FIRST_RUN).sort(), ["active", "dismissedAt", "finishedAt", "made", "startedAt", "steps"])
  })
  await t("screen: what the server hands the page (getFirstRun) reads as the same first run, so there is no Briefing flash", async () => {
    const V = await import("../src/lib/workspace/first-run-view")
    let s = F.newState("checkout", T0)
    s = F.finish(F.begin(s, "import", T0), "import", { status: "done", detail: "I brought over the page I drafted." }, T0)
    // The page serialises it (Dates → strings) before the client reads it.
    const wire = JSON.parse(JSON.stringify({ active: true, startedAt: s.startedAt, finishedAt: s.finishedAt, steps: F.publicSteps(s), made: [{ kind: "idea", id: "i1", title: "A page idea", href: "/dashboard/research?tab=ideas", fromFreeCheck: true }], dismissedAt: null }))
    const fr = V.readFirstRun(wire)!
    assert.equal(fr.active, true)
    assert.equal(fr.steps.length, 7)
    assert.equal(V.isWorking(fr), true)
    assert.equal(fr.made[0].href, "/dashboard/research?tab=ideas")
    // No first run = a real answer too (active false), never "unknown": the Briefing shows at once.
    const none = V.readFirstRun(JSON.parse(JSON.stringify(F.NO_FIRST_RUN)))!
    assert.equal(none.active, false)
    assert.equal(none.startedAt, "")
    assert.equal(V.isWorking(none), false)
    assert.equal(V.readFirstRun({ error: "Unauthorized" }), null)
  })
  await t("Research → Ideas: the free check’s page ideas are listed after this week’s, once each", async () => {
    const { mergeFreeCheckIdeas } = await import("../src/lib/workspace/research-ideas")
    const mine = [{ kind: "Blog post", text: "What does a tap repair cost in Kanata?", why: "w", src: null, url: null }]
    const out = mergeFreeCheckIdeas(mine, [
      { title: "what does a TAP repair cost in kanata", why: "same idea, other case" },
      { title: "How to stop a running toilet", why: "No AI named you for “running toilet fix”." },
      { title: "How to stop a running toilet", why: "twice" },
      { title: "  ", why: "empty" },
    ])
    assert.deepEqual(out.map((i) => i.text), ["What does a tap repair cost in Kanata?", "How to stop a running toilet"])
    const carried = out[1]
    assert.equal(carried.proof, "From your free check")
    assert.equal(carried.why, "No AI named you for “running toilet fix”.")
    assert.deepEqual(carried.chip, { label: "Write it", action: { type: "draft", topic: "How to stop a running toilet", mode: "post" } })
    assert.deepEqual(mergeFreeCheckIdeas(mine, []), mine)
  })
}

async function withDb() {
  const url = process.env.DATABASE_URL ?? ""
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) throw new Error("This test only runs against the LOCAL database (DATABASE_URL must be localhost).")
  const { db } = await import("../src/lib/db")
  const { importFreeCheck, importRecord, madeFromRecord, pendingRivals } = await import("../src/lib/free-check")
  const { getAgentSettings } = await import("../src/lib/agent/settings")
  const { flush } = await import("../src/lib/usage")
  const FR = await import("../src/lib/first-run")
  const F = await import("../src/lib/first-run-rules")
  const tag = `frt${Date.now().toString(36)}`
  const mk = async (plan: string, n: number) => db.user.create({ data: { clerkId: `test_${tag}_${n}`, email: `${tag}-${n}@firstrun.test`, businessName: "Fake Plumbing", businessType: "plumber", city: "Kanata", websiteUrl: "fakeplumbing.test", onboardingCompleted: true, plan, subscriptionStatus: "active", stripeSubscriptionId: `sub_test_${tag}_${n}` } })
  const users: string[] = []
  const leads: string[] = []
  const seed = async (userId: string) => {
    const l = lead()
    const row = await db.scanLead.create({ data: { email: "", businessName: l.businessName, businessUrl: l.businessUrl, city: l.city, visibilityScore: 40, ogData: l.ogData as object, engineResponses: l.engineResponses as object, userId, converted: true } })
    leads.push(row.id)
    return row.id
  }
  let images = 0
  const deps = {
    image: async (userId: string, i: { headline: string }) => { images++; const r = await db.mockActivity.create({ data: { userId, type: "post_image", title: i.headline, metadata: { test: true } } }); return { id: r.id, url: `https://x.test/${r.id}.jpg` } },
    cover: async () => null,
    verdicts: async () => ({ "rivalpipes.test": { ok: true } }),
    review: async (_u: unknown, _f: string, posts: { key: string }[]) => new Map(posts.map((p) => [p.key, { total: 7.6, scores: { scrollStop: 7, shareSave: 7, clarity: 8, payoff: 7, specificity: 8, relevance: 8, voice: 8, truth: 9, platformFit: 8 }, why: "Names the cost of the drip." }])),
  }
  const count = (userId: string, type: string) => db.mockActivity.count({ where: { userId, type } })
  try {
    const pro = await mk("pro", 1); users.push(pro.id)
    const starter = await mk("starter", 2); users.push(starter.id)
    await seed(pro.id); await seed(starter.id)

    await t("Pro import: page draft, 2 social drafts with fresh pictures, 1 Google draft, ideas, brand; all marked free_check", async () => {
      const r = await importFreeCheck(pro.id, deps)
      assert.ok(r.found)
      assert.equal(r.held, 0)
      const drafts = await db.mockActivity.findMany({ where: { userId: pro.id, type: "post_draft" } })
      assert.equal(drafts.length, 1)
      const m = drafts[0].metadata as Record<string, unknown>
      assert.equal(m.status, "ready"); assert.equal(m.source, "free_check"); assert.ok(!/\[add/.test(String(m.markdown)))
      const posts = await db.mockActivity.findMany({ where: { userId: pro.id, type: "social_post" } })
      assert.equal(posts.length, 2)
      for (const p of posts) { const pm = p.metadata as Record<string, unknown>; assert.equal(pm.status, "draft"); assert.equal(pm.source, "free_check"); assert.ok(pm.imageId); assert.equal(pm.scheduledFor, null); assert.ok(pm.creative) }
      assert.equal(images, 2) // drawn again for the account, the demo images are not reused
      const g = await db.gbpPost.findMany({ where: { userId: pro.id } })
      assert.equal(g.length, 1); assert.equal(g[0].status, "draft"); assert.equal(g[0].scheduledFor, null)
      assert.equal(await count(pro.id, "free_check_idea"), 1) // "The best plumber guide" stays out
      const s = await getAgentSettings(pro.id)
      assert.deepEqual(s.brand?.colors, ["#0a66c2", "#f59e0b"]); assert.equal(s.brand?.source, "site")
      assert.deepEqual((await pendingRivals(pro.id)).map((x) => x.host), ["rivalpipes.test"]) // yelp.com is not a competitor
      const made = madeFromRecord((await importRecord(pro.id))!.record)
      assert.deepEqual(made.map((x) => x.kind).sort(), ["google", "idea", "page", "social", "social"])
      assert.ok(made.every((x) => x.fromFreeCheck && x.id && x.href.startsWith("/dashboard")))
    })
    await t("idempotent: a second and a parallel import add nothing", async () => {
      await Promise.all([importFreeCheck(pro.id, deps), importFreeCheck(pro.id, deps)])
      await importFreeCheck(pro.id, deps)
      assert.equal(await count(pro.id, "post_draft"), 1)
      assert.equal(await count(pro.id, "social_post"), 2)
      assert.equal(await db.gbpPost.count({ where: { userId: pro.id } }), 1)
      assert.equal(await count(pro.id, "free_check_idea"), 1)
      assert.equal(await count(pro.id, "free_check_import"), 1)
      assert.equal(images, 2)
    })
    await t("imports use no monthly content quota", async () => {
      await flush().catch(() => undefined)
      const rows = await db.mockActivity.findMany({ where: { userId: pro.id, type: "usage_day" }, select: { metadata: true } })
      for (const r of rows) for (const k of Object.keys((r.metadata as { counts?: Record<string, number> }).counts ?? {})) assert.ok(!k.startsWith("content_piece") && !k.startsWith("publish"), k)
    })
    await t("Starter: the page and ideas come in, social + Google are kept; the upgrade reveals them once", async () => {
      const r = await importFreeCheck(starter.id, deps)
      assert.equal(r.held, 3)
      assert.equal(await count(starter.id, "post_draft"), 1)
      assert.equal(await count(starter.id, "social_post"), 0)
      assert.equal(await db.gbpPost.count({ where: { userId: starter.id } }), 0)
      assert.ok(madeFromRecord((await importRecord(starter.id))!.record).every((x) => x.kind === "page" || x.kind === "idea"))
      await db.user.update({ where: { id: starter.id }, data: { plan: "pro" } })
      await FR.revealHeldImports(starter.id) // default deps: real picture renderer is not wanted here, so pre-import with stand-ins
    }).catch(async (e) => { throw e })
    await t("after the upgrade: 2 social drafts + 1 Google draft exist, none twice", async () => {
      await importFreeCheck(starter.id, deps)
      assert.equal(await count(starter.id, "social_post"), 2)
      assert.equal(await db.gbpPost.count({ where: { userId: starter.id } }), 1)
      assert.equal(await count(starter.id, "post_draft"), 1)
      assert.equal((await importRecord(starter.id))!.record.items.filter((i) => i.status === "held").length, 0)
    })
    await t("a failing creative review (truth) keeps the post out; a review that can't run doesn't", async () => {
      const u = await mk("pro", 3); users.push(u.id); await seed(u.id)
      await importFreeCheck(u.id, { ...deps, review: async (_u, _f, posts) => new Map(posts.map((p, n) => [p.key, { total: 6, scores: { scrollStop: 6, shareSave: 6, clarity: 7, payoff: 6, specificity: 6, relevance: 6, voice: 6, truth: n === 0 ? 3 : 9, platformFit: 6 }, why: "x" }])) })
      assert.equal(await count(u.id, "social_post"), 1)
      assert.equal((await importRecord(u.id))!.record.items.filter((i) => i.status === "rejected" && i.kind === "social").length, 1)
      const u2 = await mk("pro", 4); users.push(u2.id); await seed(u2.id)
      await importFreeCheck(u2.id, { ...deps, review: async () => { throw new Error("no key") } })
      assert.equal(await count(u2.id, "social_post"), 2)
    })
    await t("no free check = nothing imported, no record", async () => {
      const u = await mk("starter", 5); users.push(u.id)
      const r = await importFreeCheck(u.id, deps)
      assert.equal(r.found, false)
      assert.equal(await count(u.id, "free_check_import"), 0)
    })

    // ── The runner, with stand-in step bodies (no AI, no network) ──
    const order: string[] = []
    const ok = (key: string, detail: string) => async () => { order.push(key); await new Promise((r) => setTimeout(r, 20)); return { status: "done" as const, detail } }
    const steps = (over: Partial<Record<string, () => Promise<unknown>>> = {}) => ({
      import: ok("import", "I brought over the page I drafted."), brand: ok("brand", "I read 2 colours."), ai_scan: ok("ai_scan", "The AIs named you in 3 of 40 answers."),
      site_check: ok("site_check", "I read 12 pages."), competitors: ok("competitors", "I’m watching 2 competitors."), keywords: ok("keywords", "Your topic plan has 3 topics."), week: ok("week", "Your first week is written."), ...over,
    }) as never
    const runner = await mk("starter", 6); users.push(runner.id)
    await t("startFirstRun is once per brand; getFirstRun matches the contract before, during and after", async () => {
      assert.deepEqual(await FR.getFirstRun(runner.id), F.NO_FIRST_RUN)
      await db.mockActivity.create({ data: { userId: runner.id, type: FR.FIRST_RUN, title: "Started work on your account", metadata: F.newState("checkout") as object } })
      const before = await FR.getFirstRun(runner.id)
      assert.equal(before.active, true); assert.equal(before.finishedAt, null); assert.equal(before.steps.length, 7); assert.ok(before.steps.every((s) => s.status === "waiting"))
      assert.ok(await FR.weekHeld(runner.id))
      const s = await FR.runFirstRun(runner.id, steps())
      assert.ok(s?.finishedAt)
      assert.equal(order[0], "import"); assert.equal(order[order.length - 1], "week"); assert.ok(order.indexOf("keywords") > order.indexOf("ai_scan"))
      assert.equal(await count(runner.id, FR.FIRST_RUN), 1)
      const after = await FR.getFirstRun(runner.id)
      assert.ok(after.finishedAt && after.active && after.steps.every((x) => x.status === "done" && x.detail && x.href))
      assert.equal(after.steps[1].detail, "The AIs named you in 3 of 40 answers.")
      assert.ok(!(await FR.weekHeld(runner.id)))
      const n = order.length
      await FR.runFirstRun(runner.id, steps())
      assert.equal(order.length, n) // finished: nothing runs again
      const at1 = await FR.dismissFirstRun(runner.id)
      assert.equal(await FR.dismissFirstRun(runner.id), at1)
      const gone = await FR.getFirstRun(runner.id)
      assert.equal(gone.active, false); assert.equal(gone.dismissedAt, at1)
    })
    await t("resume after a restart: steps left running by a dead process run again, finished ones don't; a quota waits", async () => {
      const u = await mk("starter", 7); users.push(u.id)
      let s = F.newState("checkout", new Date(Date.now() - 20 * 60_000))
      s = F.finish(F.begin(s, "import"), "import", { status: "done", detail: "kept" })
      s = F.begin(F.begin(s, "ai_scan"), "site_check")
      s = { ...s, runner: "dead-process", beat: new Date(Date.now() - 10 * 60_000).toISOString() }
      await db.mockActivity.create({ data: { userId: u.id, type: FR.FIRST_RUN, title: "x", metadata: s as object } })
      order.length = 0
      const quota = Object.assign(new Error("You’ve used today’s AI checks."), { quota: true })
      const out = await FR.runFirstRun(u.id, steps({ competitors: async () => { order.push("competitors"); throw quota } }))
      assert.ok(!order.includes("import"))
      assert.ok(order.includes("ai_scan") && order.includes("site_check") && order.includes("brand"))
      assert.equal(F.stepOf(out!, "ai_scan").tries, 2)
      assert.equal(F.stepOf(out!, "competitors").status, "waiting")
      assert.ok(Date.parse(F.stepOf(out!, "competitors").notBefore!) > Date.now())
      assert.equal(out!.finishedAt, null); assert.equal(out!.runner, null)
      assert.ok(!order.includes("week") && !order.includes("keywords")) // they wait for competitors
      const stored = (await db.mockActivity.findFirst({ where: { userId: u.id, type: FR.FIRST_RUN } }))!.metadata as unknown as typeof s
      assert.equal(F.stepOf(stored, "import").detail, "kept")
      assert.equal(F.stepOf(stored, "competitors").status, "waiting")
      const pub = await FR.getFirstRun(u.id)
      assert.equal(pub.steps.find((x) => x.key === "competitors")!.status, "waiting")
      assert.equal(pub.steps.find((x) => x.key === "week")!.status, "waiting")
    })
    await t("a run with a fresh heartbeat in another process is left alone", async () => {
      const u = await mk("starter", 8); users.push(u.id)
      const s = { ...F.begin(F.newState("checkout"), "import"), runner: "other", beat: new Date().toISOString() }
      await db.mockActivity.create({ data: { userId: u.id, type: FR.FIRST_RUN, title: "x", metadata: s as object } })
      order.length = 0
      await FR.runFirstRun(u.id, steps())
      assert.equal(order.length, 0)
    })
  } finally {
    await db.scanLead.deleteMany({ where: { id: { in: leads } } })
    await db.user.deleteMany({ where: { id: { in: users } } })
  }
}

async function main() {
  await pure()
  if (!PURE) await withDb()
  console.log(`\n${passed} passed`)
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })

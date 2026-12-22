// Pure tests for the AEO / SEO / content tree modules. No database, no network.
//   npx tsx scripts/test-tree-a.ts
import { aiBlocksIn } from "../src/lib/ai-bots"
import { missingSchemaTypes } from "../src/lib/schema/rules"
import assert from "node:assert/strict"
import { AI_BOTS, ANSWER_BOTS, robotsAllowSnippet } from "../src/lib/ai-bots"
import { generateLlmsTxt } from "../src/lib/llms-txt"
import { checkBrand } from "../src/lib/brand-sentence"
import { detectPageType, pageTypeRules } from "../src/lib/page-types"
import { ctaCheck } from "../src/lib/content-grade"
import { intentOf, missingIntents, rankByBuyerValue } from "../src/lib/prompt-intents"
import { cannibalised, keywordMap } from "../src/lib/keywords/map"
import { slugFor, slugProblems } from "../src/lib/seo/slug"
import { clickDepths, deepPages, orphanPages } from "../src/lib/seo/link-graph"
import { recheckTopic } from "../src/lib/seo/topic-recheck"
import { seoNoteLines } from "../src/lib/agent/seo-notes"
import { entityTodos } from "../src/lib/agent/entity-todos"

let n = 0
const test = (name: string, fn: () => void) => { try { fn(); n++; console.log(`ok  ${name}`) } catch (e) { console.error(`FAIL ${name}`); throw e } }
const user = { name: "Rivera Plumbing", businessName: "Rivera Plumbing", websiteUrl: "https://rivera.example", industry: "plumber", city: "Ottawa" } as never

test("bots: answer bots listed, snippet allows them", () => {
  assert.ok(AI_BOTS.length >= 15 && ANSWER_BOTS.includes("OAI-SearchBot"))
  for (const b of ["meta-webindexer", "Amzn-SearchBot"]) assert.ok(ANSWER_BOTS.includes(b), b)
  for (const b of ["OAI-AdsBot", "meta-externalads", "Amazonbot", "GPTBot"]) assert.ok(AI_BOTS.some((x) => x.agent === b) && !ANSWER_BOTS.includes(b), b)
  // Blocking a training crawler is a choice, not a site hidden from AI answers.
  assert.deepEqual(aiBlocksIn("User-agent: GPTBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /"), [])
  assert.deepEqual(aiBlocksIn("User-agent: OAI-SearchBot\nDisallow: /"), [{ engine: "ChatGPT", agents: ["OAI-SearchBot"] }])
  assert.deepEqual(missingSchemaTypes(new Set(["Dentist", "WebSite", "BreadcrumbList", "FAQPage", "BlogPosting"])), [])
  assert.ok(missingSchemaTypes(new Set(["WebSite"])).includes("LocalBusiness"))
  const s = robotsAllowSnippet(["OAI-SearchBot", "PerplexityBot"])
  assert.match(s, /User-agent: OAI-SearchBot\nAllow: \//)
})

test("llms.txt lists published pages as links", () => {
  const t = generateLlmsTxt(user, [{ url: "https://rivera.example/blog/drain-cost", title: "What a drain clean costs", summary: "Typical ranges." }] as never)
  assert.match(t, /\[What a drain clean costs\]\(https:\/\/rivera\.example\/blog\/drain-cost\)/)
})

test("brand check flags a missing name", () => {
  const r = checkBrand("We fix pipes quickly.", user)
  assert.equal(r.hasSentence, false)
})

test("page types", () => {
  assert.equal(detectPageType("Rivera vs ABC Plumbing"), "comparison")
  assert.equal(detectPageType("How to unclog a drain"), "how_to")
  assert.match(pageTypeRules("pricing"), /./)
})

test("cta check: one near top, repeat near end", () => {
  const body = "## A\n" + "word ".repeat(200) + "\n\nCall us today to book a free quote.\n\n" + "word ".repeat(300) + "\n\n## FAQ\n\nCall us today to book a free quote."
  const c = ctaCheck(body); assert.equal(c.main, true); assert.equal(c.repeat, true); assert.equal(c.fix, null); assert.equal(ctaCheck("## A\n\nJust words here.").main, false)
})

test("prompt intents: price ranks above problem, gaps found", () => {
  assert.equal(intentOf("how much does a plumber cost in Ottawa"), "price")
  const ranked = rankByBuyerValue(["why is my sink slow", "how much does a plumber cost"])
  assert.equal(ranked[0], "how much does a plumber cost")
  assert.ok(missingIntents(["why is my sink slow"], { city: "Ottawa" }).includes("price"))
})

test("keyword map and cannibalisation", () => {
  const rows = [
    { query: "drain cost", page: "https://x.com/a/", clicks: 10, impressions: 100, position: 4 },
    { query: "drain cost", page: "https://x.com/b", clicks: 2, impressions: 80, position: 9 },
    { query: "solo", page: "https://x.com/a", clicks: 1, impressions: 50, position: 3 },
  ]
  assert.equal(keywordMap(rows).find((e) => e.query === "drain cost")?.page, "https://x.com/a")
  const c = cannibalised(rows)
  assert.equal(c.length, 1)
  assert.equal(c[0].owner, "https://x.com/a")
  assert.equal(c[0].others[0].page, "https://x.com/b")
})

test("slugs", () => {
  assert.equal(slugFor("How Much Does a Drain Cleaning Cost in Ottawa?"), "much-drain-cleaning-cost-ottawa")
  assert.deepEqual(slugProblems("https://x.com/blog/best-drain-tips"), [])
  assert.ok(slugProblems("https://x.com/Blog/My_Post_2019").length >= 2)
})

test("link graph depth and orphans", () => {
  const pages = [
    { url: "https://x.com/", internalLinks: ["https://x.com/a"] },
    { url: "https://x.com/a", internalLinks: ["https://x.com/b"] },
    { url: "https://x.com/b", internalLinks: ["https://x.com/c"] },
    { url: "https://x.com/c", internalLinks: ["https://x.com/d"] },
    { url: "https://x.com/d", internalLinks: [] },
  ]
  assert.equal(clickDepths("https://x.com/", pages).get("https://x.com/c"), 3)
  assert.deepEqual(deepPages("https://x.com/", pages).map((p) => p.url), ["https://x.com/d"])
  assert.deepEqual(orphanPages("https://x.com/", ["https://x.com/a", "https://x.com/lost"], pages), ["https://x.com/lost"])
})

test("topic recheck", () => {
  const written = new Date("2026-10-01")
  const scan = (named: boolean) => ({ questions: [{ q: "best plumber ottawa", engines: { chatgpt: { appeared: named, status: "ok", named: [] }, claude: { appeared: false, status: "ok", named: [] } } }] }) as never
  const r = recheckTopic("best plumber ottawa", written, [
    { at: new Date("2026-09-28"), scan: scan(false) },
    { at: new Date("2026-10-15"), scan: scan(true) },
  ], new Date("2026-10-16"))
  assert.equal(r.checkpoints[0].change, "up")
  assert.match(r.line ?? "", /1 of 2/)
})

test("entity todos fit the business", () => {
  const t = entityTodos({ local: true, hasGbp: false, hasReviews: true })
  assert.ok(t.some((x) => x.id === "gbp"))
  assert.ok(!entityTodos({ local: false, hasGbp: false, hasReviews: false }).some((x) => x.id === "gbp"))
})

test("seo note lines: at most 3, first person, no dashes", () => {
  const lines = seoNoteLines({
    rechecks: [{ topic: "t", writtenAt: new Date(), before: null, checkpoints: [], line: "“t”: 2 weeks after the page, 1 of 2 AIs name you (was 0 of 2).", next: "repeat" }],
    cannibal: [{ query: "drain cost", impressions: 100, owner: "https://x.com/a", others: [{ page: "https://x.com/b", clicks: 1, impressions: 40, position: 8 }], fix: "" }],
    todos: [{ title: "Claim your Google Business Profile", how: "Search your name on Maps." }],
  })
  assert.equal(lines.length, 3)
  assert.match(lines[1], /Link \/b to \/a/)
  assert.ok(lines.every((l) => !/ [—–-] /.test(l)))
  assert.deepEqual(seoNoteLines({ rechecks: [], cannibal: [], todos: [] }), [])
})

console.log(`${n} passed`)

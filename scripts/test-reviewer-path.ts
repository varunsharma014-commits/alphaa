// The reviewer path on a locked store: no [brackets] in the draft, the first-run steps that wait for
// tomorrow, and the Shopify blog publish call (mocked, no network). No database.
//   CONNECTOR_SECRET=test-only-key npx tsx scripts/test-reviewer-path.ts
import assert from "node:assert/strict"
import { hasPlaceholders, postWithoutPlaceholders } from "../src/lib/brackets"
import { NO_BRACKETS_RULE, TYPE_UNKNOWN_FACT } from "../src/lib/locked-storefront"
import { newState, begin, finish, publicSteps, msToTomorrow, PARKED_DETAIL } from "../src/lib/first-run-rules"
import { isOpen, isWorking, weekReady } from "../src/lib/workspace/first-run-view"
import { fetchWithin } from "../src/components/workspace/fetch-within"
import { encryptSecret } from "../src/lib/checks/bing-webmaster"
import { shopify } from "../src/lib/connector/shopify"

let n = 0
async function main() {
const t = async (name: string, fn: () => unknown) => { await fn(); n++; console.log(`ok - ${name}`) }

await t("a written post with brackets comes out with none, links and headings kept", () => {
  const post = {
    title: "Buying from Winnie [your shop name]: What to Check First",
    excerpt: "What to check before you order [add your return window].",
    markdown: [
      "Check the return policy before you pay. Ours is [number] days. Read the shipping page too.",
      "## What to look for",
      "- A clear return policy",
      "- Delivery in [add delivery time]",
      "See the [shipping guide](https://example.com/shipping) for more.",
      "## Frequently asked questions",
      "### How do I know a shop is real?",
      "Look for an address and a way to reach them.",
    ].join("\n"),
  }
  assert.equal(hasPlaceholders(`${post.title}\n${post.excerpt}\n${post.markdown}`), true)
  const out = postWithoutPlaceholders(post)
  assert.equal(hasPlaceholders(`${out.title}\n${out.excerpt}\n${out.markdown}`), false)
  assert.ok(out.markdown.includes("[shipping guide](https://example.com/shipping)"))
  assert.ok(out.markdown.includes("## What to look for") && out.markdown.includes("- A clear return policy"))
  assert.ok(!out.markdown.includes("Delivery in"))
  assert.ok(out.markdown.includes("Read the shipping page too."))
  assert.equal(out.title, "Buying from Winnie: What to Check First")
})
await t("a clean post is returned unchanged", () => {
  const p = { title: "A", excerpt: "B", markdown: "Fine text. [a link](https://x.test)" }
  assert.equal(postWithoutPlaceholders(p), p)
})
await t("writer lines: no dashes, no exclamation marks, no invented product words", () => {
  for (const s of [NO_BRACKETS_RULE, TYPE_UNKNOWN_FACT]) assert.ok(!/[—–!]/.test(s), s)
  assert.ok(/Never write \[bracketed placeholders\]/.test(NO_BRACKETS_RULE))
})

await t("a step waiting for tomorrow is shown as tomorrow and no longer counts as work in progress", () => {
  const T0 = new Date("2026-12-24T21:00:00Z")
  let s = newState("shopify", T0)
  s = finish(begin(s, "import", T0), "import", { status: "skipped", detail: "x" }, T0)
  s = finish(begin(s, "ai_scan", T0), "ai_scan", { status: "retry", note: "q", afterMs: msToTomorrow(T0) }, T0)
  const steps = publicSteps(s, T0)
  const ai = steps.find((x) => x.key === "ai_scan")!
  assert.equal(ai.status, "waiting"); assert.equal(ai.parked, true); assert.equal(ai.detail, PARKED_DETAIL)
  assert.equal(isOpen(ai), false)
  // week and everything else ended, only the parked step left: the screen says it is done working
  const fr = { active: true, startedAt: T0.toISOString(), finishedAt: null, made: [], dismissedAt: null,
    steps: steps.map((x) => (x.key === "ai_scan" ? x : { ...x, status: "done" as const })) }
  assert.equal(isWorking(fr as never), false)
  assert.equal(weekReady(fr as never), true)
  // a short wait (a failure's retry) still counts as working
  const short = publicSteps(finish(begin(newState("shopify", T0), "import", T0), "import", { status: "failed", note: "x" }, T0), T0).find((x) => x.key === "import")!
  assert.equal(short.parked, undefined); assert.equal(isOpen(short), true)
})

await t("fetchWithin gives up and says so instead of waiting without end", async () => {
  const real = globalThis.fetch
  globalThis.fetch = ((_u: unknown, init?: RequestInit) => new Promise((_res, rej) => { init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))) })) as typeof fetch
  const t0 = Date.now()
  const r = await fetchWithin("/slow", {}, 50)
  globalThis.fetch = real
  assert.equal(r.timedOut, true); assert.equal(r.res, null); assert.ok(Date.now() - t0 < 1000)
})

await t("Shopify blog publish: one articleCreate with the title, body, summary and cover, returns the live URL", async () => {
  process.env.CONNECTOR_SECRET ||= "test-only-key"
  const calls: { query: string; variables: Record<string, unknown> }[] = []
  const real = globalThis.fetch
  globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
    const b = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> }
    calls.push(b)
    if (/blogs\(first/.test(b.query)) return new Response(JSON.stringify({ data: { blogs: { nodes: [{ id: "gid://shopify/Blog/1", handle: "news" }] } } }), { status: 200 })
    return new Response(JSON.stringify({ data: { articleCreate: { article: { id: "gid://shopify/Article/9", handle: "buying-from-winnie", blog: { handle: "news" } }, userErrors: [] } } }), { status: 200 })
  }) as typeof fetch
  const conn = { platform: "shopify", siteUrl: "https://winnie-review-test.myshopify.com", label: "winnie-review-test.myshopify.com", tokenEnc: encryptSecret(JSON.stringify({ accessToken: "shpat_test" })), config: { shop: "winnie-review-test.myshopify.com", blogId: "gid://shopify/Blog/1" }, connectedAt: new Date().toISOString() } as never
  const r = await shopify.publish(conn, { kind: "post", title: "Buying from Winnie: What to Check First", html: "<p>Check the return policy.</p>", excerpt: "What to check.", slug: "buying-from-winnie", image: { url: "https://agentwinnie.ai/i/1.jpg", alt: "cover" } })
  globalThis.fetch = real
  const create = calls.find((c) => /articleCreate/.test(c.query))!
  const a = create.variables.article as Record<string, unknown>
  assert.equal(a.blogId, "gid://shopify/Blog/1"); assert.equal(a.isPublished, true)
  assert.equal(a.title, "Buying from Winnie: What to Check First"); assert.equal(a.body, "<p>Check the return policy.</p>"); assert.equal(a.summary, "What to check.")
  assert.deepEqual(a.image, { url: "https://agentwinnie.ai/i/1.jpg", altText: "cover" })
  assert.equal(r.url, "https://winnie-review-test.myshopify.com/blogs/news/buying-from-winnie")
  assert.equal(r.id, "article:gid://shopify/Article/9")
})

console.log(`\n${n} passed`)
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })

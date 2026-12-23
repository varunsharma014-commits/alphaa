// The shared search and technical checks on a customer's site and drafts. Offline, no network, no DB.   npx tsx scripts/test-site-os.ts
import assert from "node:assert/strict"
import { ALL_SEARCH_CODES, ALL_TECH_CODES, probeSite } from "../src/lib/site-os/site-os-core.mjs"
import { checkClientTech, draftSearchFixes, gateClientPages, gateClientSite } from "../src/lib/site-os/client"
import { pageBlocks, techBlocks } from "../src/lib/agent/site-narration"
import { gradeContent } from "../src/lib/content-grade"

const W = (n: number) => Array.from({ length: n }, (_, i) => `word${i % 7}`).join(" ")
const HEAD = { "strict-transport-security": "max-age=31536000", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", "content-security-policy": "default-src 'self'; frame-ancestors 'none'" }
const page = (path: string, extra = "") => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acme Garage ${path}</title><meta name="description" content="Acme Garage fixes cars in Ottawa."><link rel="canonical" href="https://acme.test${path}"><script type="application/ld+json">{"@type":"LocalBusiness","name":"Acme Garage"}</script></head><body><main><h1>Acme Garage</h1><h2>What we fix</h2><p>${W(120)}</p>${extra}</main></body></html>`
const routes: Record<string, { status: number; body: string; headers?: Record<string, string> }> = {
  "/": { status: 200, body: page("/"), headers: HEAD }, "/robots.txt": { status: 200, body: "User-agent: *\nAllow: /\nSitemap: https://acme.test/sitemap.xml" },
  "/llms.txt": { status: 200, body: "# Acme\n- [Home](https://acme.test/): cars" }, "/.well-known/security.txt": { status: 200, body: "Contact: mailto:a@acme.test\nExpires: 2099-01-01T00:00:00Z" },
  "/sitemap.xml": { status: 200, body: "<urlset></urlset>" },
}
const asked: string[] = []
const fake = (over: typeof routes = {}) => async (url: string) => { const u = new URL(url); asked.push(u.pathname); if (u.protocol === "http:") return new Response("", { status: 301, headers: { location: "https://acme.test/" } }); const r = { ...routes, ...over }[u.pathname]; return new Response(r?.body ?? "Not found", { status: r?.status ?? 404, headers: r?.headers }) }

;(async () => {
  assert.equal(ALL_SEARCH_CODES.length, 24); assert.equal(ALL_TECH_CODES.length, 26)
  // A healthy site: nothing to report, and speed (no real-visitor data here) is left out, not passed.
  const good = await checkClientTech("acme.test", fake())
  assert.ok(good); assert.deepEqual(good.findings, [], JSON.stringify(good.findings)); assert.ok(good.total < 26 && good.total >= 12)
  assert.ok(!asked.some((p) => /\.env|\.git|phpinfo|server-status/.test(p)), "never probes private paths on a customer's site")
  assert.match(JSON.stringify(techBlocks(good)), /all \d+ checks pass/)
  // A site with problems: found, in owner words, worst first, no code names on screen.
  const bad = await checkClientTech("https://acme.test", fake({ "/": { status: 200, body: page("/", `<h4>Deep</h4><script>k="sk_live_${"a".repeat(24)}"</script>`), headers: {} }, "/.well-known/security.txt": { status: 404, body: "" }, "/no-such-page-xxxxxx-check": { status: 200, body: "Oops" } }))
  assert.ok(bad); const codes = bad.findings.map((f) => f.code)
  for (const c of ["ERR_TECH_SECRET_OR_STAGING_LEAK", "ERR_TECH_SOFT_404", "ERR_TECH_MISSING_SECURITY_HEADER", "ERR_TECH_HEADING_COUNT_OR_SKIP", "ERR_TECH_SECURITY_TXT_MISSING_OR_EXPIRED"]) assert.ok(codes.includes(c), c)
  assert.equal(bad.findings[0].level, 0); assert.ok(bad.findings.every((f, i, a) => !i || a[i - 1].level <= f.level))
  const shown = JSON.stringify(techBlocks(bad)); assert.ok(!/ERR_|P0_|P1_/.test(shown)); assert.match(shown, /Fix first/)
  // Checks the site check already makes are not said twice.
  const dup = gateClientSite({ ...(await probeSite("https://acme.test", { fetch: fake({ "/llms.txt": { status: 404, body: "" } }) })) })
  assert.ok(!dup.findings.some((f) => /LLMS/.test(f.code)))
  // A site that will not answer: no result, no crash.
  assert.equal((await checkClientTech("acme.test", async () => { throw new Error("down") }))?.findings[0]?.code, "ERR_TECH_NON_200_MONEY_PAGE")
  assert.deepEqual(techBlocks(undefined), [])

  // Drafts: advice only on what the text can be judged on.
  const lead = "A brake check takes about thirty minutes at Acme Garage and costs nothing when you book a tune-up the same day. We measure pad depth, look at the rotors and test the fluid, then show you the numbers before any work starts so you can decide calmly."
  const goodMd = `# How long does a brake check take?\n\n${lead}\n\n## What does Acme Garage check?\n\nAcme Garage checks pad depth, rotor wear and brake fluid on every visit, and writes each reading down for you.\n\n1. Pads\n2. Rotors\n3. Fluid\n\nSee [Transport Canada](https://tc.canada.ca/en/road-transportation) for the safety standard.\n\n${W(320)}`
  assert.deepEqual(draftSearchFixes(goodMd), [], JSON.stringify(draftSearchFixes(goodMd)))
  const badMd = `# Brakes\n\nIn today's world brakes matter.\n\n## What we check\n\nIt is all about the pads and the rotors and the fluid in the car you drive.\n\n${W(320)}`
  assert.equal(draftSearchFixes(badMd).length, 4)
  assert.ok(gradeContent(badMd).fixes.some((f) => /Open with the answer/.test(f.text)))
  assert.deepEqual(draftSearchFixes("Just a short social post."), [])

  // Live pages: each page on its own and against the others; owner words, grouped by problem, no code names.
  const ld = (d: string) => `<script type="application/ld+json">${JSON.stringify({ "@type": "BlogPosting", datePublished: d, author: { "@type": "Person", name: "Sam Rivera" } })}</script>`
  const art = (o: { title?: string; lead?: string; date?: string; body?: string } = {}) => `<html lang="en"><head><title>${o.title ?? "How Long Does a Brake Check Take? | Acme Garage"}</title><meta name="description" content="A brake check at Acme Garage takes about thirty minutes. Here is what we measure, what it costs and when to book one before winter."></head><body>${ld(o.date ?? "2026-11-01")}<main><h1>How long does a brake check take?</h1><p>${o.lead ?? lead}</p><a href="/services">our services</a> <a href="/prices">price list</a> <a href="/book">book a visit</a> <a href="https://tc.canada.ca/en">Transport Canada</a><ol><li>Pads</li></ol><h2>What does Acme Garage check?</h2><p>Acme Garage checks pad depth, rotor wear and brake fluid on every visit, and writes each reading down for you.</p>${o.body ?? `<p>${W(200)}</p>`}</main></body></html>`
  const now = new Date("2026-12-23T12:00:00Z")
  const fine = gateClientPages([{ url: "https://acme.test/blog/brake-check-time", html: art() }, { url: "https://acme.test/", html: page("/") }], now)
  assert.deepEqual(fine.findings.filter((f) => f.pages.includes("/blog/brake-check-time")), [], JSON.stringify(fine.findings))
  assert.ok(fine.checks >= 15, `only ${fine.checks} checks judged`)
  const poor = gateClientPages([
    { url: "https://acme.test/blog/brake-check-time", html: art() },
    { url: "https://acme.test/blog/Brake_Check_Copy", html: art({ lead: "In today's world brakes matter.", date: "2031-01-01" }) },
  ], now)
  const pc = poor.findings.map((f) => f.code)
  for (const c of ["ERR_SEO_DUPLICATE_INTENT_CANNIBAL", "ERR_SEO_MISSING_DIRECT_ANSWER_LEAD", "ERR_GEO_STALE_DATE_OR_FAKE_MODIFIED", "ERR_SEO_URL_SLUG_NONCOMPLIANT", "ERR_SEO_DOORWAY_PAGE_PATTERN"]) assert.ok(pc.includes(c), c)
  assert.equal(poor.findings.find((f) => f.code === "ERR_SEO_DUPLICATE_INTENT_CANNIBAL")?.count, 2)
  const shownPages = JSON.stringify(pageBlocks(poor)); assert.ok(!/ERR_/.test(shownPages)); assert.match(shownPages, /Brake_Check_Copy/)
  assert.deepEqual(pageBlocks(undefined), []); assert.match(JSON.stringify(pageBlocks({ pages: 3, clean: 3, checks: 18, findings: [] })), /nothing to fix/)
  console.log("site-os: all checks passed")
})()

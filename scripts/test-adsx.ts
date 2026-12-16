// Meta audiences made on approve + the LinkedIn targeting words-to-ids step. Mocked fetch only:
// nothing here calls Meta or LinkedIn. Run: npx tsx scripts/test-adsx.ts
import assert from "node:assert/strict"
import { AUDIENCE_NAMES, audienceForAdSet, ensureAudiences, isTosError } from "../src/lib/metaads/audiences"
import { hashList } from "../src/lib/metaads/audience-ops"
import { hashEmail } from "../src/lib/ad-strategy/audiences"
import { hasTargeting, resolveLiTargeting } from "../src/lib/linkedin-ads/resolve"
import { liPromoRequests } from "../src/lib/linkedin-ads/api"
import { ProviderError } from "../src/lib/social/errors"

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) { await fn(); passed++; console.log(`ok - ${name}`) }

type Call = { url: string; method: string; params: URLSearchParams }
function mockFetch(answer: (c: Call) => unknown) {
  const calls: Call[] = []
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? "GET"
    const params = method === "GET" ? new URL(url).searchParams : new URLSearchParams(String(init?.body ?? ""))
    const c = { url: url.split("?")[0], method, params }
    calls.push(c)
    return new Response(JSON.stringify(answer(c)), { status: 200, headers: { "Content-Type": "application/json" } })
  }) as typeof fetch
  return calls
}
let n = 0
const base = { adAccountId: "act_1", pixelId: "1234567890", country: "US", special: "NONE" }
const rows = Array.from({ length: 150 }, (_, i) => [hashEmail(`p${i}@example.com`), ""])
const posts = (calls: Call[]) => calls.filter((c) => c.method === "POST")

async function main() {
  await test("site audiences from the pixel, named Winnie, ids recorded; lookalike waits for a big enough source", async () => {
    const calls = mockFetch((c) => (c.url.endsWith("/customaudiences") && c.method === "GET" ? { data: [] } : c.method === "GET" ? { approximate_count_lower_bound: 20 } : { id: `a${++n}` }))
    const r = await ensureAudiences("tok", base)
    assert.ok(r.ids.site30 && r.ids.site180 && !r.ids.lookalike && !r.note)
    const names = posts(calls).map((c) => c.params.get("name"))
    assert.deepEqual(names, [AUDIENCE_NAMES.site30, AUDIENCE_NAMES.site180])
    assert.ok(names.every((x) => x?.startsWith("Winnie · ")))
  })

  await test("idempotent: recorded ids are not recreated; an existing Winnie audience on the account is reused", async () => {
    let calls = mockFetch(() => ({ data: [] }))
    const r1 = await ensureAudiences("tok", { ...base, have: { site30: "x", site180: "y", lookalike: "z" } })
    assert.equal(calls.length, 0) // nothing missing, no network at all
    assert.equal(r1.ids.lookalike, "z")
    calls = mockFetch((c) => (c.method === "GET" && c.url.endsWith("/customaudiences") ? { data: [{ id: "old30", name: AUDIENCE_NAMES.site30 }, { id: "old180", name: AUDIENCE_NAMES.site180 }] } : c.method === "GET" ? { approximate_count_lower_bound: 5 } : { id: "new" }))
    const r2 = await ensureAudiences("tok", base)
    assert.equal(r2.ids.site30, "old30")
    assert.equal(posts(calls).length, 0)
  })

  await test("customer list: hashed rows only, then a lookalike when the source has 100+", async () => {
    const calls = mockFetch((c) => (c.url.endsWith("/customaudiences") && c.method === "GET" ? { data: [] } : c.method === "GET" ? { approximate_count_lower_bound: 150 } : { id: `b${++n}` }))
    const r = await ensureAudiences("tok", { ...base, list: rows })
    assert.ok(r.ids.customers && r.ids.lookalike && r.ids.customersCount === 150)
    const users = posts(calls).find((c) => c.url.endsWith("/users"))!
    const payload = JSON.parse(users.params.get("payload")!)
    assert.deepEqual(payload.schema, ["EMAIL_SHA256", "PHONE_SHA256"])
    assert.equal(payload.data.length, 150)
    assert.ok(!JSON.stringify(calls).includes("@example.com")) // raw emails never leave
    assert.match(payload.data[0][0], /^[0-9a-f]{64}$/)
    const lal = posts(calls).find((c) => c.params.get("lookalike_spec"))!
    assert.ok(lal.params.get("origin_audience_id") || lal.params.get("lookalike_spec"))
    assert.deepEqual(audienceForAdSet(r.ids), { exclude: [r.ids.customers] })
  })

  await test("a list under 100 is not uploaded", async () => {
    const calls = mockFetch((c) => (c.method === "GET" ? { data: [] } : { id: `c${++n}` }))
    const r = await ensureAudiences("tok", { ...base, pixelId: null, list: rows.slice(0, 40) })
    assert.ok(!r.ids.customers)
    assert.equal(posts(calls).length, 0)
  })

  await test("special ad categories get no audiences", async () => {
    const calls = mockFetch(() => ({}))
    const r = await ensureAudiences("tok", { ...base, special: "HOUSING" })
    assert.equal(calls.length, 0)
    assert.match(r.note ?? "", /housing/i)
  })

  await test("fail soft: custom audience terms refusal gives one plain line, no throw", async () => {
    mockFetch((c) => (c.method === "GET" ? { data: [] } : { error: { message: "Please accept the custom audience terms of service", code: 2663, error_subcode: 1870090 } }))
    const r = await ensureAudiences("tok", base)
    assert.match(r.note ?? "", /accept its custom audience terms/)
    assert.equal(audienceForAdSet(r.ids), undefined)
  })

  await test("fail soft: #31 checkpoint comes back as a plain note", async () => {
    mockFetch((c) => (c.method === "GET" ? { data: [] } : { error: { message: "(#31) You have a pending action on this account", code: 31 } }))
    const r = await ensureAudiences("tok", base)
    assert.ok(r.note && r.note.length < 400 && !/\{|error/i.test(r.note))
    assert.ok(!isTosError(new ProviderError("Facebook", 400, "(#31) pending action")))
  })

  await test("hashList: dedupes, drops junk, never keeps raw values", () => {
    const { rows: r, skipped } = hashList("A@x.com\na@x.com\nnot a contact\n+1 (415) 555-0100\nb@y.org, +14155550101")
    assert.equal(r.length, 3)
    assert.equal(skipped, 1)
    assert.ok(!JSON.stringify(r).includes("@"))
  })

  await test("LinkedIn: names to ids through the typeahead, seniority and size from fixed lists", async () => {
    const seen: string[] = []
    const f = async (url: string) => { seen.push(url); return new Response(JSON.stringify({ elements: [{ urn: `urn:li:x:${seen.length}`, name: "Match" }] }), { status: 200 }) }
    const r = await resolveLiTargeting("tok", { titles: ["CFO"], functions: ["Finance"], industries: ["Banking"], locations: ["Toronto"], excludeCompanies: ["Rival"], seniority: ["cxo", "vp"], sizes: ["11-50"] }, f as never)
    assert.ok(r.ok)
    if (r.ok) {
      assert.equal(r.spec.titleUrns?.length, 1)
      assert.equal(r.spec.geoUrns.length, 1)
      assert.equal(r.spec.excludeEmployerUrns?.length, 1)
      assert.deepEqual(r.spec.seniorityUrns, ["urn:li:seniority:8", "urn:li:seniority:7"])
      assert.deepEqual(r.spec.sizeUrns, ["urn:li:staffCountRange:(11,50)"])
    }
    assert.equal(seen.length, 5)
  })

  await test("LinkedIn: an unknown name stops the build instead of broadening the audience", async () => {
    const f = async () => new Response(JSON.stringify({ elements: [] }), { status: 200 })
    const r = await resolveLiTargeting("tok", { titles: ["Chief Wizard"] }, f as never)
    assert.ok(!r.ok)
    if (!r.ok) assert.match(r.error, /Chief Wizard/)
    assert.equal(hasTargeting({}), false)
    assert.equal(hasTargeting({ titles: ["CFO"] }), true)
  })

  await test("LinkedIn: the campaign is built paused with the targeting", () => {
    const reqs = liPromoRequests({ adAccountId: "1", orgUrn: "urn:li:organization:5", postUrn: "urn:li:share:1", name: "n", dailyBudget: 10, days: 7, currency: "USD", geoUrns: ["urn:li:geo:1"], notPolitical: true, startMs: 1, targeting: { titleUrns: ["urn:li:title:1"] } } as never)
    const c = reqs.campaign("urn:li:sponsoredCampaignGroup:1")
    assert.equal(c.status, "PAUSED")
    assert.ok(JSON.stringify(c.targetingCriteria).includes("urn:li:title:1"))
  })

  console.log(`\n${passed} passed`)
}
main().catch((e) => { console.error(e); process.exit(1) })

// Tests for the paid-ads gap work: UTMs, economics, audiences, LinkedIn targeting, concepts,
// landing match, cuts and waste, run rules, enhanced conversions. Pure, no network, no database.
// Run: npx tsx scripts/test-ads-gaps.ts
import assert from "node:assert/strict"
import { utmSlug, withUtm, googleTrackingTemplate, hasUtm } from "../src/lib/utm"
import { breakEvenRoas, targetCostPerCustomer, targetCostPerLead, leadEventValue, paybackMonths, checkOffer, checkFunnel, learningBudget } from "../src/lib/ad-strategy/economics"
import { audiencePlan, metaWebsiteAudience, metaCustomerListPayload, metaLookalike, metaAudienceTargeting, placementTargeting, hashEmail, hashPhone } from "../src/lib/ad-strategy/audiences"
import { liTargetingCriteria, audienceSizeCheck, leadFormCheck, competitorExclusions, liBidding } from "../src/lib/linkedin-ads/targeting"
import { liPromoRequests, liLandingUrl } from "../src/lib/linkedin-ads/api"
import { conceptBrief, conceptPromptText, haveFromFacts, metaLinePolicyOk, googleLinePolicyOk, pickConcepts, hookVariants, policyIssues, landingMatch } from "../src/lib/ad-strategy/concepts"
import { cutBy, wasteFindings, pauseTestLift, geoHoldoutPlan, type Row } from "../src/lib/ad-report/cuts"
import { dailyChecks, weeklyReview, monthlyShift, monthlyRefresh, lessonFrom } from "../src/lib/ad-strategy/run-rules"
import { googleEnhancementBody, metaSaleEvent, leadCustomData, googleUserIdentifiers } from "../src/lib/roas/payloads"
import { recommend, judgeSpendFor } from "../src/lib/ad-report/recommend"
import { reportKpis, summarize, totalsOf } from "../src/lib/ad-report/summary"
import { buildCampaignOps } from "../src/lib/gads/api"
import { targetingFor } from "../src/lib/metaads/graph"
import { pickGa4Import, ga4ImportStatus, ga4ImportItem } from "../src/lib/roas/ga4-import"
import { META_ADS_GRAPH_VERSION } from "../src/lib/social/graph-version"

let n = 0
const test = (name: string, fn: () => void) => { fn(); n++; console.log(`ok - ${name}`) }

test("Meta ads Graph version is a listed one (v26.0), not v27.0", () => { assert.equal(META_ADS_GRAPH_VERSION, "v26.0") })

test("utm: slug, add, keep existing, macros, hash", () => {
  assert.equal(utmSlug("Spring Sale — Café!"), "spring-sale-cafe")
  const u = withUtm("https://x.com/p?a=1#top", { platform: "google", campaign: "Plumber Ottawa" })
  assert.match(u, /^https:\/\/x\.com\/p\?a=1&utm_source=google&utm_medium=cpc&utm_campaign=plumber-ottawa&utm_content={creative}&utm_term={keyword}#top$/)
  assert.equal(withUtm("https://x.com/?utm_source=mine", { platform: "linkedin", campaign: "c" }).match(/utm_source/g)?.length, 1)
  assert.match(liLandingUrl("https://x.com", "Q1 CFOs", "doc-ad"), /utm_source=linkedin&utm_medium=paid_social&utm_campaign=q1-cfos&utm_content=doc-ad/)
  assert.throws(() => withUtm("javascript:alert(1)", { platform: "meta", campaign: "c" }))
  assert.match(googleTrackingTemplate("A b"), /^{lpurl}\?utm_source=google/)
  assert.ok(hasUtm(u) && !hasUtm("https://x.com"))
})

test("google campaign ops carry the UTM'd final URL", () => {
  const ops = buildCampaignOps({ customerId: "123-456-7890", name: "c", dailyBudget: 10, bidding: "clicks", finalUrl: withUtm("https://x.com", { platform: "google", campaign: "c" }), location: { cityName: "Ottawa", radius: 10, units: "MILES" }, negatives: [], adGroups: [{ name: "g", keywords: [{ text: "plumber", match: "PHRASE" }], ad: { headlines: ["a"], descriptions: ["b"] } }] })
  assert.match(JSON.stringify(ops), /utm_campaign=c/)
})

test("economics: break-even, targets, lead value never guessed", () => {
  assert.equal(breakEvenRoas(40), 2.5)
  assert.equal(breakEvenRoas(null), null)
  const e = { customerValue: 2000, marginPct: 40, closeRatePct: 25, monthsKept: null }
  assert.equal(targetCostPerCustomer(e), 800)
  assert.equal(targetCostPerLead(e), 200)
  assert.equal(leadEventValue(e), 500)
  assert.equal(leadEventValue({ customerValue: 2000, closeRatePct: null }), null)
  assert.equal(paybackMonths(300, 100, 50), 6)
  assert.equal(learningBudget(10), 71.43)
})

test("offer + funnel checks", () => {
  assert.deepEqual(checkOffer({ what: "Free quote", forWho: "homeowners" }).missing, [])
  assert.equal(checkOffer({ what: "Last chance sale", forWho: "x" }).warnings.length, 1)
  assert.equal(checkOffer({ what: "x" }).ok, false)
  assert.equal(checkFunnel({ ads: [{ landingUrl: "https://a.com/x?u=1", cta: "Book" }, { landingUrl: "https://a.com/x", cta: "book" }] }).length, 0)
  assert.equal(checkFunnel({ ads: [{ landingUrl: "https://a.com/x", cta: "Book" }, { landingUrl: "https://a.com/y", cta: "Call" }] }).length, 2)
})

test("audience plan: layers, exclusions, LinkedIn competitor/employee/customer exclusions", () => {
  const li = audiencePlan("linkedin", { hasPixel: true, hasCustomerList: true, hasVideo: false, goal: "leads" })
  assert.ok(li.layers.some((l) => l.layer === "hot" && l.window === 7))
  assert.ok(li.exclusions.some((x) => /Competitor/.test(x)) && li.exclusions.some((x) => /employees/.test(x)) && li.exclusions.some((x) => /customers/i.test(x)))
  assert.ok(audiencePlan("meta", { hasPixel: false, hasCustomerList: false, hasVideo: false, goal: "leads" }).notes.length >= 2)
})

test("meta audiences: website rule, hashed list, lookalike, targeting, placements", () => {
  const w = metaWebsiteAudience({ pixelId: "123", name: "Visitors 30d", days: 30, excludeEvent: "Lead" })
  assert.equal(w.params.subtype, "WEBSITE"); assert.match(w.params.rule, /2592000/); assert.match(w.params.rule, /exclusions/)
  assert.throws(() => metaWebsiteAudience({ pixelId: "abc", name: "x", days: 7 }))
  const l = metaCustomerListPayload([{ email: " A@B.com ", phone: "(613) 555-0100" }, {}])
  assert.equal(l.payload.data.length, 1)
  assert.equal(l.payload.data[0][0], hashEmail("a@b.com")); assert.equal(l.payload.data[0][1], hashPhone("16135550100"))
  assert.doesNotMatch(JSON.stringify(l), /a@b\.com/i)
  assert.match(metaLookalike({ sourceAudienceId: "9", country: "ca", name: "LAL" }).params.lookalike_spec, /"ratio":0.01/)
  assert.deepEqual(metaAudienceTargeting({ include: ["1", "2"], exclude: ["2", "3"] }), { custom_audiences: [{ id: "1" }], excluded_custom_audiences: [{ id: "2" }, { id: "3" }] })
  const t = targetingFor({ special: "NONE", city: null, country: "US", radiusMiles: 10, audience: { exclude: ["5"] }, placement: "reels" })
  assert.deepEqual(t.excluded_custom_audiences, [{ id: "5" }]); assert.deepEqual(t.instagram_positions, ["reels"])
  assert.deepEqual(placementTargeting("advantage"), {})
})

test("linkedin targeting: facets, exclusions, promo request, audience size, lead form", () => {
  const c = liTargetingCriteria({ geoUrns: ["urn:li:geo:1"], titleUrns: ["urn:li:title:1"], seniorityUrns: ["urn:li:seniority:6"], excludeEmployerUrns: ["urn:li:organization:9"], excludeSegments: ["urn:li:adSegment:7"] })
  const s = JSON.stringify(c)
  assert.match(s, /adTargetingFacet:titles/); assert.match(s, /"exclude":{"or":{"urn:li:adTargetingFacet:employers":\["urn:li:organization:9"\]/); assert.match(s, /audienceMatchingSegments/)
  assert.throws(() => liTargetingCriteria({ geoUrns: [] }))
  const spec = { adAccountId: "1", currency: "USD", name: "n", orgUrn: "urn:li:organization:5", postUrn: "urn:li:share:7", dailyBudget: 10, days: 7, geoUrns: ["urn:li:geo:1"], notPolitical: true, startMs: 0 }
  const plain = liPromoRequests(spec).campaign("urn:li:sponsoredCampaignGroup:1").targetingCriteria
  assert.equal(JSON.stringify(plain), JSON.stringify(liTargetingCriteria({ geoUrns: ["urn:li:geo:1"] })))
  assert.match(JSON.stringify(liPromoRequests({ ...spec, targeting: { excludeEmployerUrns: ["urn:li:organization:9"] } }).campaign("g").targetingCriteria), /exclude/)
  assert.equal(audienceSizeCheck(100).ok, false); assert.equal(audienceSizeCheck(5000).level, "thin"); assert.equal(audienceSizeCheck(80000).level, "ok"); assert.equal(audienceSizeCheck(null).ok, false)
  assert.equal(leadFormCheck(["name", "work email", "company"]).length, 0); assert.ok(leadFormCheck(["a", "b", "c", "d", "e", "f"]).length >= 2)
  assert.deepEqual(competitorExclusions(["Acme", " acme ", "Me", "Beta"], "me"), ["Acme", "Beta"])
  assert.equal(liBidding({ conversions30d: 3 }).optimizationTargetType, "MAX_IMPRESSION")
})

test("concepts, hooks, policy, landing match", () => {
  assert.equal(pickConcepts([]).every((c) => c.needs.length === 0), true)
  assert.equal(pickConcepts(["a real price", "a real review, result or number from the owner"], 5).length, 4)
  assert.equal(hookVariants("pain").length, 3)
  assert.ok(policyIssues("Guaranteed results!!", "google").length >= 2)
  assert.deepEqual(policyIssues("Fast plumbing in Ottawa", "meta"), [])
  for (const x of ["Are you depressed?", "Do you have diabetes?", "Struggling with debt?", "You’re overweight", "Are you over 50?"]) assert.equal(policyIssues(x, "meta").length, 1, x)
  for (const x of ["Depression counselling in Ottawa", "Debt advice from a licensed trustee", "Support for people living with cancer", "Are you over budget?"]) assert.deepEqual(policyIssues(x, "meta"), [], x)
  assert.equal(policyIssues("Better than Acme", "google", { trademarks: ["Acme"] }).length, 1)
  const html = `<html><head><title>Ottawa plumber</title><meta name="viewport" content="width=device-width"></head><body><h1>Same day plumber in Ottawa</h1><form><input name=a><input name=b></form></body></html>`
  assert.equal(landingMatch({ headline: "Same day plumber Ottawa" }, html).ok, true)
  assert.equal(landingMatch({ headline: "Cheap roof repair" }, html).ok, false)
})

const rows: Row[] = [
  { platform: "meta", campaign: "c", creative: "a", placement: "feed", spend: 100, impressions: 1000, clicks: 20, conversions: 5, revenue: 400 },
  { platform: "meta", campaign: "c", creative: "b", placement: "audience_network", spend: 80, impressions: 2000, clicks: 5, conversions: 0, revenue: 0 },
  { platform: "google", campaign: "g", creative: "c", placement: "search", spend: 50, impressions: 500, clicks: 25, conversions: 2, revenue: 50 },
]
test("cuts + waste + incrementality", () => {
  assert.equal(cutBy(rows, "creative")[0].key, "a"); assert.equal(cutBy(rows, "platform")[0].roas, 2.22)
  const w = wasteFindings(rows, { judgeSpend: 60, killRoas: 1 }, [{ a: "x", b: "y", sharedPct: 45 }])
  assert.ok(w.some((f) => f.key === "creative:b")); assert.ok(w.some((f) => f.kind === "overlap")); assert.ok(w.some((f) => f.key === "creative:c" && f.kind === "low_roas") === false)
  assert.equal(pauseTestLift({ days: 7, conversions: 14 }, { days: 7, conversions: 7 }).verdict, "ads_drive_results")
  assert.equal(pauseTestLift({ days: 3, conversions: 1 }, { days: 7, conversions: 1 }).verdict, "needs_more_days")
  assert.ok("test" in geoHoldoutPlan([{ name: "A", baselineLeadsPerWeek: 10 }, { name: "B", baselineLeadsPerWeek: 9 }]))
  assert.ok("error" in geoHoldoutPlan([{ name: "A", baselineLeadsPerWeek: 10 }, { name: "B", baselineLeadsPerWeek: 2 }]))
})

test("run rules: daily, weekly (one-week patience), monthly shift, lesson", () => {
  const d = dailyChecks({ adStatuses: [{ id: "1", name: "ad1", status: "DISAPPROVED", reason: "policy" }], links: [{ url: "https://x", status: 404 }], spendToday: 50, dailyBudget: 20, commentsUnanswered: 2 })
  assert.equal(d.length, 4)
  const old = weeklyReview({ rows, judgeSpend: 60, daysRunning: { b: 10 } })
  assert.ok(old.some((a) => a.kind === "pause" && a.target === "creative:b")); assert.ok(old.some((a) => a.kind === "scale" && a.pct === 20))
  assert.ok(!weeklyReview({ rows, judgeSpend: 60, daysRunning: { b: 3 } }).some((a) => a.kind === "pause"))
  assert.ok(weeklyReview({ rows, judgeSpend: 60, daysRunning: {}, frequency: { "warm 30d": 6 }, searchTerms: [{ term: "free", clicks: 9, conversions: 0, spend: 40 }] }).some((a) => a.kind === "refresh_creative") )
  const s = monthlyShift([{ platform: "meta", spend: 1000, revenue: 4000, conversions: 1 }, { platform: "google", spend: 500, revenue: 500, conversions: 1 }])
  assert.equal(s[0].kind, "shift"); assert.equal(monthlyShift([{ platform: "meta", spend: 1, revenue: null, conversions: 0 }])[0].kind, "note")
  assert.equal(monthlyRefresh({ audiencesBuiltDaysAgo: { warm: 45 }, lastOfferTestDaysAgo: null }).length, 2)
  assert.equal(lessonFrom(cutBy(rows, "creative")[0], { hook: "bold_claim", concept: "proof" }, 60)?.verdict, "winner")
  assert.equal(lessonFrom(cutBy(rows, "creative")[0], { hook: "x", concept: "y" }, 500), null)
})

test("enhanced conversions + lead value + event_id dedupe", () => {
  const b = googleEnhancementBody({ customerId: "123-456", conversionAction: "customers/1/conversionActions/2", orderId: "o1", at: "2026-12-01T10:00:00Z", contact: { email: " Me@X.com " }, validateOnly: true })
  assert.equal(b.body.conversionAdjustments[0].userIdentifiers[0].hashedEmail, hashEmail("me@x.com")); assert.equal(b.body.validateOnly, true)
  assert.throws(() => googleEnhancementBody({ customerId: "1", conversionAction: "customers/1/conversionActions/2", orderId: "o", at: "2026-12-01T10:00:00Z", contact: {}, validateOnly: true }))
  assert.equal(googleUserIdentifiers({ phone: "123" }).length, 0)
  const ev = metaSaleEvent({ leadId: "L1", sale: { ref: "r", value: 100, currency: "USD", at: "2026-12-01T10:00:00Z" }, contact: { email: "a@b.com" } })
  assert.deepEqual(Object.keys(ev.data[0].user_data).sort(), ["em", "lead_id"]); assert.equal(ev.data[0].event_id, "won_r")
  assert.deepEqual(leadCustomData("form", 500, "USD"), { method: "form", value: 500, currency: "USD" })
  assert.deepEqual(leadCustomData("form", null, "USD"), { method: "form" })
})

test("report recommendations are proposals only; break-even shows with a margin", () => {
  const row = (name: string, spend: number, conversions: number, revenue: number | null) => ({ platform: "Facebook & Instagram" as const, name, status: "Running", currency: "USD", spend, impressions: 1000, clicks: 50, conversions, revenue })
  const rows = [row("A", 300, 0, 0), row("B", 300, 10, 900)]
  const recs = recommend({ rows, ads: [], days: 14, economics: { marginPct: 40 } })
  assert.ok(recs.every((r) => r.needsApproval === true))
  assert.ok(recs.some((r) => r.kind === "pause" && r.target === "campaign:A"))
  const sc = recs.find((r) => r.kind === "scale")
  assert.ok(sc && sc.target === "campaign:B" && sc.pct === 20 && /won’t change it myself/.test(sc.why))
  assert.deepEqual(recommend({ rows: [row("A", 0, 0, null)], ads: [], days: 14 }), [])
  const k = reportKpis(totalsOf(rows), 40)
  assert.equal(k.breakEvenRoas, 2.5); assert.equal(reportKpis(totalsOf(rows)).breakEvenRoas, null)
  assert.ok(summarize({ period: "In December", rows, changes: 0, currencies: ["USD"], marginPct: 40 }).some((x) => /2\.5 times to break even/.test(x)))
  assert.ok(judgeSpendFor({ customerValue: 1000, marginPct: 50, closeRatePct: 10 }) >= 10)
})

test("concepts drive the ad writer: only material the owner has (2 with none, up to 5), policy filter", () => {
  const none = conceptBrief("We fix leaking taps in Ottawa.")
  assert.ok(none.length >= 2 && none.length <= 5, "pain + outcome need no material")
  assert.ok(!none.some((c) => c.key === "price" || c.key === "proof"), "no price/proof without facts")
  const priced = conceptBrief("Tap repair from $89. Rated 4.9 stars by customers.", 5)
  assert.ok(priced.some((c) => c.key === "price") === true || priced.length === 5)
  assert.equal(haveFromFacts("From $89").includes("a real price"), true)
  assert.ok(conceptBrief("x").every((c) => c.hooks.length === 3 && new Set(c.hooks).size === 3))
  assert.match(conceptPromptText(none), /\[pain\]/)
  assert.equal(metaLinePolicyOk("Fast, honest plumbing"), true)
  assert.equal(metaLinePolicyOk("Guaranteed results"), false)
  assert.equal(googleLinePolicyOk("Click here now"), false)
})

test("GA4 conversion import: pick lead action, status, health line, no Google call", () => {
  const rows = [{ conversionAction: { resourceName: "customers/1/conversionActions/9", name: "page_view (GA4)", status: "ENABLED" } }, { conversionAction: { resourceName: "customers/1/conversionActions/7", name: "generate_lead (GA4)", status: "ENABLED", primaryForGoal: true } }]
  const pick = pickGa4Import(rows)
  assert.equal(pick?.name, "generate_lead (GA4)")
  assert.equal(pickGa4Import([rows[0]]), null)
  assert.equal(ga4ImportStatus({ ga4: false, googleConnected: true, uploadsOn: true }).state, "off")
  assert.equal(ga4ImportStatus({ ga4: true, googleConnected: true, imported: null, uploadsOn: true }).state, "not_imported")
  assert.match(ga4ImportStatus({ ga4: true, googleConnected: true, imported: pick, uploadsOn: true }).detail ?? "", /Secondary/)
  assert.equal(ga4ImportItem({ ga4: "G-1", googleOn: true, imported: null })?.ok, false)
  assert.equal(ga4ImportItem({ ga4: "G-1", googleOn: true, imported: pick })?.ok, true)
  assert.equal(ga4ImportItem({ ga4: "G-1", googleOn: false, imported: pick }), null)
  assert.equal(ga4ImportItem({ ga4: null, googleOn: true }), null)
})

console.log(`\n${n} tests passed`)

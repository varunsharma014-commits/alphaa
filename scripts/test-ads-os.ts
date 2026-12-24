// The shared paid-ads checks on a customer's campaign. Offline, no network, no DB.   npx tsx scripts/test-ads-os.ts
import assert from "node:assert/strict"
import { ALL_ADS_CODES, decide, gateCampaign } from "../src/lib/ads-os/ads-os-core.mjs"
import { adsForBudget, fewerAdsNote, gateLaunchInput, gateNote, googleInput, linkedinInput, metaInput, summariseGate } from "../src/lib/ads-os/client"
import type { MetaCampaign } from "../src/lib/metaads/store"
import type { GadsCampaign } from "../src/lib/gads/store"
import type { LiPromo } from "../src/lib/linkedin-ads/ops"

const ad = { primaryText: "t", headline: "h", description: "d", imageHeadline: "i" }
const meta = (o: { ads?: number; daily?: number; goal?: "OUTCOME_LEADS" | "OUTCOME_TRAFFIC"; special?: "NONE" | "HOUSING"; customers?: boolean } = {}): MetaCampaign => ({
  id: "c1", status: "paused", name: "Spring", adAccountId: "a", currency: "USD", pageId: "p", createdAt: "2026-12-01T00:00:00Z", approvedAt: "2026-12-01T00:00:00Z",
  built: { campaignId: "1", adSetId: "2", ads: [] },
  plan: { goal: o.goal ?? "OUTCOME_LEADS", why: "", keys: [], special: o.special ?? "NONE", city: null, cityLabel: null, country: "US", radiusMiles: 10, dailyBudget: o.daily ?? 10, budgetSource: "suggested", monthlyCap: null, ads: Array.from({ length: o.ads ?? 3 }, () => ad), ...(o.customers === false ? {} : { audiences: { customers: "aud1" } }) } as MetaCampaign["plan"],
})
const OWNER = { breakEvenRoas: 2.5 }
const NONE = { breakEvenRoas: null }

// Meta: only what I really know is judged; the rest is unchecked, never passed.
const m = gateLaunchInput(metaInput(meta({ ads: 1, daily: 10 }), OWNER), true)
assert.equal(m.block, null, m.block ?? "")
assert.ok(m.unchecked >= 8, `unchecked ${m.unchecked}`); assert.equal(m.passed + m.unchecked + m.report.results.filter((r) => !r.pass).length, 16)
for (const c of ["ERR_ADS_NO_CONVERSION_TRACKING", "ERR_ADS_NO_LOSS_LIMIT", "ERR_ADS_LANDING_MISMATCH", "ERR_ADS_NO_FOLLOWUP", "ERR_ADS_NO_UTM", "ERR_ADS_BUDGET_BELOW_LEARNING"]) assert.ok(m.report.unchecked.some((u) => u.code === c), c + " should be unchecked")
for (const c of ["ERR_ADS_TOO_MANY_ADS_FOR_BUDGET", "ERR_ADS_NO_MAIN_NUMBER", "ERR_ADS_NOT_PAUSED_ON_BUILD"]) assert.ok(m.report.results.find((r) => r.code === c && r.pass && !r.unchecked), c + " should be judged and pass")

// Too many ads for the budget stops the launch, in plain words, with no code names.
const many = gateLaunchInput(metaInput(meta({ ads: 12, daily: 30 }), OWNER), true)
assert.ok(many.block); assert.match(many.block!, /12 ads and \$30 a day/); assert.ok(!/ERR_|ads-os/i.test(many.block!))
// Three default ads at $10 a day is over the one-per-$7 ceiling: it stops (ads.md's $20 floor does not reach $10).
assert.ok(gateLaunchInput(metaInput(meta({ ads: 3, daily: 10 }), OWNER), true).block)
// $20 a day with 3 ads stays allowed (ads.md rule 60 is in force until the owner rules).
assert.equal(gateLaunchInput(metaInput(meta({ ads: 3, daily: 20 }), OWNER), true).block, null)
// No saved margin: no main number, so it stops and asks for it.
const noNum = gateLaunchInput(metaInput(meta({ ads: 1 }), NONE), true); assert.match(noNum.block ?? "", /main number/)
// Warnings never block: a missing customer list is advice only.
const w = gateLaunchInput(metaInput(meta({ ads: 1, customers: false }), OWNER), true); assert.equal(w.block, null); assert.ok(w.warnings.some((x) => /already buy/.test(x)), w.warnings.join("|"))
// Special category declared at build counts as confirmed.
assert.equal(gateLaunchInput(metaInput(meta({ ads: 1, special: "HOUSING" }), OWNER), true).report.results.find((r) => r.code === "ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED")?.pass, true)
// Kill switch: blockers become warnings, nothing stops.
const off = gateLaunchInput(metaInput(meta({ ads: 12, daily: 30 }), OWNER), false); assert.equal(off.block, null); assert.ok(off.warnings.some((x) => /12 ads/.test(x)))
// The note says what was not judged.
assert.match(gateNote(m), /did not count them as passed/); assert.equal(gateNote(null), "")

// Google: a built-paused campaign on the owner's tap; UTM is added by the build; daily and ad count are known.
const g: GadsCampaign = { resourceName: "r", budget: "b", adGroups: ["x", "y"], name: "Search", status: "PAUSED", daily: 30, createdAt: "2026-12-01T00:00:00Z", planId: "p" }
const gg = gateLaunchInput(googleInput(g, null, OWNER), true)
assert.equal(gg.block, null, gg.block ?? ""); assert.ok(gg.report.results.find((r) => r.code === "ERR_ADS_NO_UTM")?.pass)
assert.ok(gg.report.unchecked.some((u) => u.code === "ERR_ADS_NO_CAPI_DEDUPE"), "Meta-only checks are unchecked on Google")
assert.ok(gateLaunchInput(googleInput({ ...g, adGroups: ["a", "b", "c", "d", "e", "f"], daily: 15 }, null, OWNER), true).block, "6 ad groups on $15 a day stops")
// LinkedIn: a promoted post is one ad.
const li: LiPromo = { id: "l", status: "paused", name: "Boost", adAccountId: "1", currency: "USD", daily: 10, days: 7, postUrn: "u", socialPostId: "s", campaignUrn: "c", createdAt: "2026-12-01T00:00:00Z" }
assert.equal(gateLaunchInput(linkedinInput(li, OWNER), true).block, null)
assert.match(gateLaunchInput(linkedinInput(li, NONE), true).block ?? "", /main number/)
// No data at all: everything unchecked, nothing blocks, nothing passes.
const empty = summariseGate(gateCampaign({}), {}, true); assert.equal(empty.block, null); assert.equal(empty.unchecked, 16); assert.equal(empty.passed, 0)
// Every code has a plain message (no code names reach the owner).
for (const c of ALL_ADS_CODES) { const r = summariseGate({ ...gateCampaign({}), blocking: [c], warnings: [], results: [{ code: c, pass: false, detail: [], severity: "blocks launch" }] } as never, { daily_budget: 30, ads_total: 12 }, true); assert.ok(r.block && r.block.length > 20 && !/ERR_/.test(r.block), c) }
// decide(): the table never pauses by itself.
assert.equal(decide({ spend: 95, purchases: 0 }, { cost_per_customer: 30 }).needs_approval, true)
// Default plans pass by construction: ads chosen from the budget, never over the ceiling, and the owner is told why in plain words.
for (const [daily, want] of [[10, 1], [15, 2], [20, 3], [6, 1], [100, 3]] as const) {
  assert.equal(adsForBudget(daily), want, `$${daily}`)
  const r = gateLaunchInput(metaInput(meta({ ads: adsForBudget(daily), daily }), OWNER), true)
  assert.ok(!r.report.results.find((x) => x.code === "ERR_ADS_TOO_MANY_ADS_FOR_BUDGET")?.detail.length && r.block === null, `$${daily} default plan must pass: ${r.block}`)
  assert.equal(gateLaunchInput(googleInput({ ...g, daily, adGroups: Array.from({ length: adsForBudget(daily) }, (_, i) => String(i)) }, null, OWNER), true).block, null, `google $${daily}`)
}
assert.equal(fewerAdsNote(10, 3), "Your daily budget is small, so I will run 1 ad and give it a fair test.")
assert.equal(fewerAdsNote(15, 3), "Your daily budget is small, so I will run 2 ads and give each a fair test.")
assert.equal(fewerAdsNote(20, 3), null); assert.equal(fewerAdsNote(10, 1), null)
assert.ok(adsForBudget(1000) <= 5)
console.log("ads-os: ok")

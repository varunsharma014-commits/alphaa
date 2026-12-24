// The shared paid-ads checks (ads-os-core.mjs, copied from the shared source, never edited here) for ONE customer's campaign.
// Nothing is inherited from Winnie or another customer. A check with no data to judge is "unchecked": it is counted and shown, never passed.
// Two groups: "blocks launch" stops the first turn-on and says why in plain words; warnings are shown and never stop it.
// Set ADS_OS_ENFORCE=off to show blockers as warnings only (a kill switch, not the default).
// Only the first launch is judged. Pausing and turning a running campaign back on (Undo) are never blocked here.
// Tests: scripts/test-ads-os.ts
import { gateCampaign, type AdsReport, type CampaignInput } from "./ads-os-core.mjs"
import type { MetaCampaign } from "@/lib/metaads/store"
import type { GadsCampaign } from "@/lib/gads/store"
import type { AdPlan } from "@/lib/gads/plan-types"
import type { LiPromo } from "@/lib/linkedin-ads/ops"

const money = (n: unknown) => (typeof n === "number" ? `$${Number.isInteger(n) ? n : n.toFixed(2)}` : "your daily amount")
type Ctx = { input: CampaignInput; detail: string[] }

/** What the owner is told, in my words. Each is the rulebook's "what the customer sees" line where it has one. */
const SAY: Record<string, (x: Ctx) => string> = {
  ERR_ADS_NO_CONVERSION_TRACKING: () => "I have not started your ads. I cannot yet see a sale on your site, so I could not tell which ad worked.",
  ERR_ADS_NO_CAPI_DEDUPE: () => "Your sales may be counted twice, once from your site and once from the server. I would fix that so the numbers can be trusted.",
  ERR_ADS_BUDGET_BELOW_LEARNING: () => "Your daily budget is too small to teach the ad system anything. I suggest fewer ads, or a bigger daily amount.",
  ERR_ADS_TOO_MANY_ADS_FOR_BUDGET: ({ input }) => {
    const n = input.ads_total ?? input.ads_per_ad_set
    return `You have ${n ?? "too many"} ads and ${money(input.daily_budget)} a day. That is too many for each one to get a fair test. Cut it down, or give it a bigger daily amount.`
  },
  ERR_ADS_OPTIMISING_RARE_EVENT: () => "The result I would aim this at happens too rarely to learn from. I suggest aiming at an earlier step, such as a started checkout.",
  ERR_ADS_NO_MAIN_NUMBER: () => "I do not have your main number yet. Tell me your profit margin (or the return you need on ad spend) before I spend anything.",
  ERR_ADS_NO_LOSS_LIMIT: () => "Tell me the most you are willing to lose on this test. I will stop and ask you when we reach it.",
  ERR_ADS_LANDING_MISMATCH: () => "Your ad promises one offer and your page shows another. Customers leave when that happens. Let me fix the page first.",
  ERR_ADS_NO_FOLLOWUP: () => "You will get leads, but nothing is set up to reply to them. I will draft the reply first.",
  ERR_ADS_NOT_PAUSED_ON_BUILD: () => "This was started without your say-so. I have not turned it on. Look it over and tell me yes.",
  ERR_ADS_NO_EXCLUSIONS: ({ detail }) => `I have not left out ${detail[0]?.replace(/^not excluded: /, "") || "your customers, your staff and competitors"} yet, so you may pay to show ads to people who already buy. I would fix that.`,
  ERR_ADS_LEARNING_LIMITED_7D: () => "This ad group has been stuck in learning for a week. I suggest we merge it instead of adding more.",
  ERR_ADS_EDITED_DURING_TEST: () => "A winning ad was changed during its test, so we cannot trust the result. I suggest copying it, not editing it.",
  ERR_ADS_SPEND_NO_RESULT: ({ input }) => `This ad has spent ${money(input.spend)} and no one has bought. I suggest we stop it. Say yes and I will pause it.`,
  ERR_ADS_NO_UTM: () => "The link in your ad has no name tag, so your reports could not tell which ad brought a sale. I would add one.",
  ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED: () => "Ads for your kind of business need a special declaration first. I have not confirmed it, so I did not start them.",
}

/** How many ads a daily budget can test fairly: 1 under $14, 2 from $14, 3 from $20, never over 5. Always inside the core's ceiling. */
export const adsForBudget = (daily: number | null | undefined): number => (typeof daily === "number" && daily >= 20 ? 3 : typeof daily === "number" && daily >= 14 ? 2 : 1)
/** Plain words for the owner when a plan has fewer ads than it could have had; null when nothing was cut. */
export function fewerAdsNote(daily: number, have: number): string | null {
  const keep = Math.min(have, adsForBudget(daily))
  return keep < have ? `Your daily budget is small, so I will run ${keep} ${keep === 1 ? "ad" : "ads"} and give ${keep === 1 ? "it" : "each"} a fair test.` : null
}

export type AdsGate = {
  /** Plain text when the first turn-on must stop, else null. */
  block: string | null
  /** Plain lines shown with the result; they never stop it. */
  warnings: string[]
  /** How many checks had no data, so were not judged (never counted as passed). */
  unchecked: number
  passed: number
  total: number
  report: AdsReport
}

export function summariseGate(report: AdsReport, input: CampaignInput, enforce = process.env.ADS_OS_ENFORCE !== "off"): AdsGate {
  const say = (code: string) => (SAY[code] ?? (() => "I could not check this."))({ input, detail: report.results.find((r) => r.code === code)?.detail ?? [] })
  const blockers = enforce ? report.blocking.map(say) : []
  const warnings = [...report.warnings, ...(enforce ? [] : report.blocking)].map(say)
  return { block: blockers.length ? blockers.join(" ") : null, warnings, unchecked: report.unchecked.length, passed: report.passed, total: report.total, report }
}
export const gateLaunchInput = (input: CampaignInput, enforce?: boolean): AdsGate => summariseGate(gateCampaign(input, {}, {}), input, enforce)

// ---------- mappers: only what Winnie really knows. Anything else is left out, so the check is "unchecked". ----------
/** The owner's own numbers (lib/ad-strategy/economics.ts). Null = looked up and none saved; the loss limit is not something I store yet. */
export type Owner = { breakEvenRoas: number | null }

export function metaInput(c: MetaCampaign, o: Owner): CampaignInput {
  const ads = c.built?.ads?.length || c.plan.ads.length
  return {
    platform: "meta",
    optimised_event: c.plan.goal === "OUTCOME_LEADS" ? "lead" : c.plan.goal === "OUTCOME_TRAFFIC" ? "link click" : "engagement",
    daily_budget: c.plan.dailyBudget, ads_total: ads, ads_per_ad_set: ads, ad_sets: 1,
    break_even_roas: o.breakEvenRoas,
    created_paused: c.built?.campaignId ? true : undefined, approved: !!c.approvedAt,
    // Only the customer list is made by me; staff and competitors are not, so the check stays unchecked unless the list is missing.
    exclusions: { customers: !!c.plan.audiences?.customers },
    restricted_category: c.plan.special && c.plan.special !== "NONE" ? { required: true, confirmed: true } : undefined, // declared at build, from the business type
  }
}
export function googleInput(c: GadsCampaign, plan: AdPlan | null, o: Owner): CampaignInput {
  const groups = plan?.adGroups.length ?? c.adGroups.length
  return {
    platform: "google", optimised_event: plan ? (plan.bidding === "conversions" ? "conversion" : "click") : undefined,
    daily_budget: c.daily, ads_total: groups, ads_per_ad_set: 1, ad_sets: groups, break_even_roas: o.breakEvenRoas,
    created_paused: true, approved: true, // built paused from a plan the owner approved (lib/gads/create.ts); this runs on their tap
    utm_on_final_url: true, // createFromPlan puts UTM tags on the final URL itself (lib/utm.ts)
  }
}
export function linkedinInput(p: LiPromo, o: Owner): CampaignInput {
  return { platform: "linkedin", optimised_event: "promoted post", daily_budget: p.daily, ads_total: 1, ads_per_ad_set: 1, ad_sets: 1, break_even_roas: o.breakEvenRoas, created_paused: !!p.campaignUrn, approved: true }
}

/** The owner's saved margin turned into the break-even return; null when none saved. */
export async function ownerNumbers(userId: string): Promise<Owner> {
  const [{ getAgentSettings }, { breakEvenRoas }] = await Promise.all([import("@/lib/agent/settings"), import("@/lib/ad-strategy/economics")])
  const e = (await getAgentSettings(userId)).economics
  return { breakEvenRoas: breakEvenRoas(e?.marginPct ?? null) }
}

/** The one call the launch paths make before the first turn-on. Never throws: if it cannot judge, it reports nothing and does not block. */
export async function gateFirstLaunch(userId: string, build: (o: Owner) => CampaignInput): Promise<AdsGate | null> {
  try { return gateLaunchInput(build(await ownerNumbers(userId))) } catch (e) { console.error("[ads-os]", e instanceof Error ? e.message : e); return null }
}
/** A line to add to the result so the owner knows what was not judged. */
export const gateNote = (g: AdsGate | null) => (g ? [...g.warnings, ...(g.unchecked ? [`${g.unchecked} of ${g.report.results.length} checks had nothing to look at yet, so I did not count them as passed.`] : [])].join(" ") : "")

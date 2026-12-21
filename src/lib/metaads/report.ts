// Real Facebook + Instagram results for the ads thread: 7 and 30 days of spend, results and cost
// per lead, plus impressions, link CTR, CPC, CPM, conversion rate (leads ÷ link clicks) and purchase
// values (action_values, for ROAS) per campaign, only
// for campaigns I built. Cached 15 minutes per brand so opening the thread is cheap.
import { kpisOf, type Kpis } from "@/lib/ads-kpis"
import { insights, reachAcross, totalsOf, type Totals } from "./graph"
import { countLeads, decToken, getAccess, listCampaigns, liveCampaigns } from "./store"

/** One campaign I built, for the per-campaign ROAS table (purchase values from action_values). */
export type CampaignTotals = { rowId: string; campaignId: string; name: string; spend: number; leads: number; purchases: number; purchaseValue: number }
export type Window = Totals & { leads: number; clicksResults: number; costPerLead: number | null; kpis: Kpis; byCampaign: CampaignTotals[]; /** People reached (Meta removes the overlap between campaigns). Null when it couldn’t be read. */ reach: number | null }
export type MetaReport = { currency: string; d7: Window; d30: Window; /** Campaigns of mine that were shown in the last 30 days. */ campaigns: number; at: string }

const cache = new Map<string, { at: number; r: MetaReport | null }>()
const TTL = 15 * 60_000

export async function metaReport(userId: string, opts: { fresh?: boolean } = {}): Promise<MetaReport | null> {
  const hit = cache.get(userId)
  if (!opts.fresh && hit && Date.now() - hit.at < TTL) return hit.r
  const r = await build(userId).catch((err) => {
    console.error("[metaads] report", err instanceof Error ? err.message : "failed")
    return null
  })
  cache.set(userId, { at: Date.now(), r })
  return r
}

async function build(userId: string): Promise<MetaReport | null> {
  const [access, all] = await Promise.all([getAccess(userId), listCampaigns(userId, 50)])
  const live = liveCampaigns(all).filter((c) => c.enabledAt)
  if (!access || !live.length) return null
  const token = decToken(access)
  const out: Record<7 | 30, Window> = { 7: empty(), 30: empty() }
  const ids = live.map((c) => c.built!.campaignId!)
  const accounts = Array.from(new Set(live.map((c) => c.adAccountId)))
  const shown = new Set<string>()
  for (const days of [7, 30] as const) {
    // Reach can only be de-duplicated inside one ad account.
    out[days].reach = accounts.length === 1 ? await reachAcross(token, accounts[0], ids, days).catch(() => null) : null
    for (const c of live) {
      const rows = await insights(token, c.built!.campaignId!, "campaign", days)
      const t = totalsOf(rows, c.plan.goal)
      const w = out[days]
      if (t.impressions > 0) shown.add(c.id)
      w.spend += t.spend; w.impressions += t.impressions; w.clicks += t.clicks; w.linkClicks += t.linkClicks
      w.purchases += t.purchases; w.purchaseValue += t.purchaseValue
      w.byCampaign.push({ rowId: c.id, campaignId: c.built!.campaignId!, name: c.name, spend: t.spend, leads: c.plan.goal === "OUTCOME_LEADS" ? t.results : 0, purchases: t.purchases, purchaseValue: t.purchaseValue })
      if (c.plan.goal === "OUTCOME_LEADS") w.leads += t.results
      else w.clicksResults += t.results
      w.results += t.results
    }
    // Leads I collected from the forms count too (Meta's count can lag a day).
    const stored = await countLeads(userId, days)
    out[days].leads = Math.max(out[days].leads, stored)
    out[days].costPerLead = out[days].leads ? Math.round((out[days].spend / out[days].leads) * 100) / 100 : null
    // Link clicks are what CTR/CPC are judged on (the playbook's "link click-through rate").
    out[days].kpis = kpisOf({ spend: out[days].spend, impressions: out[days].impressions, clicks: out[days].linkClicks, conversions: out[days].leads })
  }
  return { currency: live[0].currency, d7: out[7], d30: out[30], campaigns: shown.size, at: new Date().toISOString() }
}

const empty = (): Window => ({ spend: 0, impressions: 0, clicks: 0, linkClicks: 0, results: 0, purchases: 0, purchaseValue: 0, leads: 0, clicksResults: 0, costPerLead: null, kpis: kpisOf({ spend: 0, impressions: 0, clicks: 0, conversions: 0 }), byCampaign: [], reach: null })

export function forget(userId: string) { cache.delete(userId) }

// Google Analytics 4 conversion import, read-only side. Google Ads does not let any API create a
// GA4-imported conversion action (the owner links GA4 and imports "generate_lead" in Google Ads:
// Goals, Conversions, New conversion action, Import, Google Analytics 4). What I can do is look the
// action up, say whether leads reach Google Ads that way, and keep it apart from the sales I upload
// so one lead is never counted twice. Pure functions + one injectable lookup; nothing is created.
import { searchStream } from "@/lib/gads/api"
import { callOpts } from "@/lib/gads/client"
import { getGadsAccount } from "@/lib/gads/store"

export const GA4_ACTIONS_QUERY = "SELECT conversion_action.resource_name, conversion_action.name, conversion_action.status, conversion_action.primary_for_goal FROM conversion_action WHERE conversion_action.type = 'GOOGLE_ANALYTICS_4_CUSTOM' AND conversion_action.status = 'ENABLED'"

export type Ga4ActionRow = { conversionAction?: { resourceName?: string; name?: string; status?: string; primaryForGoal?: boolean } }
export type Ga4Import = { resourceName: string; name: string; primary: boolean }

const LEADY = /lead|form|contact|call|enquir|inquir|book/i

/** The GA4-imported action that counts leads: a lead-like name first, else none (I never guess). */
export function pickGa4Import(rows: Ga4ActionRow[]): Ga4Import | null {
  const ok = rows.map((r) => r.conversionAction).filter((a): a is NonNullable<Ga4ActionRow["conversionAction"]> => !!a?.resourceName && (!a.status || a.status === "ENABLED"))
  const a = ok.find((x) => LEADY.test(x.name ?? "")) ?? null
  return a ? { resourceName: a.resourceName!, name: a.name ?? "Google Analytics lead", primary: a.primaryForGoal !== false } : null
}

export type Ga4ImportStatus = { state: "off" | "not_imported" | "imported"; name?: string; detail?: string }

/** What the Tracking list should say. `uploadsOn` = the owner turned on sales uploads to Google Ads. */
export function ga4ImportStatus(o: { ga4: boolean; googleConnected: boolean; imported?: Ga4Import | null; uploadsOn: boolean }): Ga4ImportStatus {
  if (!o.ga4 || !o.googleConnected) return { state: "off" }
  if (!o.imported) return { state: "not_imported", detail: "In Google Ads: Goals, Conversions, New conversion action, Import, Google Analytics 4, then pick your lead event. Google then bids on leads, not only clicks. I can’t make this one for you." }
  const both = o.uploadsOn && o.imported.primary
  return {
    state: "imported",
    name: o.imported.name,
    detail: both ? "Leads count through Google Analytics and sales I upload count separately. If the lead action is Primary, keep the sale action Secondary or Google counts one customer twice." : undefined,
  }
}

/** Read-only lookup. `search` is injectable so tests never touch Google. */
export async function findGa4Import(userId: string, deps: { search?: (customerId: string, q: string) => Promise<Ga4ActionRow[]> } = {}): Promise<Ga4Import | null> {
  const gacc = await getGadsAccount(userId).catch(() => null)
  if (!gacc?.customerId) return null
  const search = deps.search ?? (async (id: string, q: string) => searchStream<Ga4ActionRow>(id, q, await callOpts(userId, gacc)))
  return pickGa4Import(await search(gacc.customerId, GA4_ACTIONS_QUERY))
}

/** The Tracking-list line (lib/tracking-health.ts healthItems). Only after the owner opted into Google uploads. */
export function ga4ImportItem(o: { ga4?: string | null; googleOn?: boolean; imported?: Ga4Import | null }): { key: string; name: string; status: string; ok: boolean; soft?: boolean; detail?: string } | null {
  if (!o.ga4 || !o.googleOn) return null
  const g = ga4ImportStatus({ ga4: true, googleConnected: true, imported: o.imported ?? null, uploadsOn: true })
  const name = "Google Ads counting leads"
  if (g.state === "imported") return { key: "ga4-import", name, status: `On (\u201c${g.name}\u201d)`, ok: true, soft: !g.detail, detail: g.detail }
  if (g.state === "not_imported") return { key: "ga4-import", name, status: "Not set up", ok: false, soft: true, detail: g.detail }
  return null
}

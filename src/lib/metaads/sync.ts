// Keeps the stored on/off state in step with Meta: owners also pause and start campaigns in Ads
// Manager, and the ads page must never say "Running" for a campaign that is off there.
import { campaignStatus } from "./graph"
import { decToken, getCampaign, liveCampaigns, saveCampaign, type CampaignStatus, type MetaAdsAccess, type MetaCampaign } from "./store"

/** Our status for Meta's. Null = leave ours alone (unknown value). */
export function statusFromMeta(s: string | null | undefined): Extract<CampaignStatus, "active" | "paused"> | null {
  return s === "ACTIVE" ? "active" : s === "PAUSED" || s === "ARCHIVED" || s === "DELETED" ? "paused" : null
}

/** The same list with today's real status. A campaign I can't read keeps its stored one. */
export async function syncStatuses(userId: string, access: Pick<MetaAdsAccess, "tokenEnc" | "kind"> | null, camps: MetaCampaign[]): Promise<MetaCampaign[]> {
  const live = access ? liveCampaigns(camps) : []
  if (!access || !live.length) return camps
  const token = decToken(access)
  const now = new Map<string, MetaCampaign>()
  await Promise.all(live.map(async (c) => {
    try {
      const want = statusFromMeta(await campaignStatus(token, c.built!.campaignId!))
      if (!want || want === c.status) return
      // Read the row again: the owner may have tapped Turn on or Pause while I was asking Meta.
      const row = await getCampaign(userId, c.id)
      if (!row || row.status !== c.status) { if (row) now.set(c.id, row); return }
      const next: MetaCampaign = { ...row, status: want, enabledAt: want === "active" ? row.enabledAt ?? new Date().toISOString() : row.enabledAt }
      await saveCampaign(userId, next)
      now.set(c.id, next)
    } catch (err) {
      console.error("[metaads] status sync", err instanceof Error ? err.message : "failed")
    }
  }))
  return camps.map((c) => now.get(c.id) ?? c)
}

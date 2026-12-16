// The owner's customer list (hashes only) and the build-time audience step for Meta. MockActivity
// rows, no schema change:
//   meta_customer_list   one per brand: SHA-256 rows [email, phone], a count, when consent was ticked. Raw emails are never stored.
import { db } from "@/lib/db"
import { hashEmail, hashPhone } from "@/lib/ad-strategy/audiences"
import { ensureAudiences, audienceForAdSet, MIN_SOURCE, type AudienceIds } from "./audiences"
import { getAccess, patchAccess, saveCampaign, type MetaCampaign, type MetaAdsAccess } from "./store"
import type { CampaignSpec } from "./graph"

export const CUSTOMER_LIST = "meta_customer_list"
const MAX_ROWS = 100_000

/** Pure: pasted text (one person per line: email and/or phone) to hashed rows. Duplicates and junk are dropped. */
export function hashList(text: string): { rows: string[][]; skipped: number } {
  const seen = new Set<string>()
  const rows: string[][] = []
  let skipped = 0
  for (const line of text.split(/\r?\n/).slice(0, MAX_ROWS + 1000)) {
    if (!line.trim()) continue
    const parts = line.split(/[,;\t]/).map((p) => p.trim().replace(/^"|"$/g, ""))
    const email = parts.find((p) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(p))
    const phone = parts.find((p) => p !== email && /^\+?[\d\s().-]{7,20}$/.test(p))
    const e = email ? hashEmail(email) : ""
    const p = phone ? hashPhone(phone) ?? "" : ""
    if (!e && !p) { skipped++; continue }
    const key = `${e}|${p}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push([e, p])
    if (rows.length >= MAX_ROWS) break
  }
  return { rows, skipped }
}

export async function getCustomerList(userId: string): Promise<{ rows: string[][]; count: number; uploadedAt: string } | null> {
  const r = await db.mockActivity.findFirst({ where: { userId, type: CUSTOMER_LIST }, orderBy: { createdAt: "desc" } })
  const m = r?.metadata as { rows?: string[][]; uploadedAt?: string } | null
  return m?.rows ? { rows: m.rows, count: m.rows.length, uploadedAt: m.uploadedAt ?? "" } : null
}

/** The owner pasted a list and ticked consent. Only hashes are kept. */
export async function saveCustomerList(userId: string, text: string, consent: boolean): Promise<{ ok: true; said: string; count: number } | { ok: false; error: string }> {
  if (!consent) return { ok: false, error: "Tick the box to say these people agreed to hear from you or are your customers." }
  const { rows, skipped } = hashList(text)
  if (!rows.length) return { ok: false, error: "I couldn’t find any emails or phone numbers. Paste one person per line." }
  await db.mockActivity.deleteMany({ where: { userId, type: CUSTOMER_LIST } })
  await db.mockActivity.create({ data: { userId, type: CUSTOMER_LIST, title: "Customer list (hashed)", metadata: { rows, uploadedAt: new Date().toISOString(), consentAt: new Date().toISOString() } as object } })
  const small = rows.length < MIN_SOURCE ? ` Meta needs at least ${MIN_SOURCE} people before it will use a list, so I’ll wait until there are more.` : ""
  return { ok: true, count: rows.length, said: `Saved ${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "person" : "people"}${skipped ? ` (I skipped ${skipped} lines I couldn’t read)` : ""}. I only keep scrambled copies.${small}` }
}

export async function clearCustomerList(userId: string): Promise<void> {
  await db.mockActivity.deleteMany({ where: { userId, type: CUSTOMER_LIST } })
}

/**
 * Build-time step: make (or reuse) the audiences, record the ids on the plan and the account, and
 * hand back what the ad set needs. Never throws: a failure becomes one plain line for the owner.
 */
export async function prepareAudiences(userId: string, c: MetaCampaign, access: MetaAdsAccess, token: string): Promise<{ audience?: CampaignSpec["audience"]; note: string | null }> {
  try {
    const list = (await getCustomerList(userId))?.rows ?? null
    const fresh = (await getAccess(userId)) ?? access
    const have: AudienceIds | undefined = fresh.audiences?.[c.adAccountId]
    const r = await ensureAudiences(token, { adAccountId: c.adAccountId, pixelId: access.picks.pixelId ?? null, country: c.plan.country, special: c.plan.special, have, list })
    if (Object.keys(r.ids).length) {
      c.plan.audiences = r.ids
      await patchAccess(userId, { audiences: { ...(fresh.audiences ?? {}), [c.adAccountId]: r.ids } })
      await saveCampaign(userId, c)
    }
    return { audience: audienceForAdSet(r.ids), note: r.note }
  } catch (err) {
    console.error("[metaads] prepareAudiences", err instanceof Error ? err.message : err)
    return { note: "I couldn’t set up your audiences this time, so I built your ads without them." }
  }
}

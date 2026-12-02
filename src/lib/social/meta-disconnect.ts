// Letting go of a Meta (Facebook / Instagram) login, three ways in:
//
//   the owner disconnects    removeAccount (./store) → afterMetaRemoved: the account's follower
//                            snapshots go, and when it was the brand's LAST Facebook/Instagram
//                            account the stored login token row (`meta_ads_account`, never a
//                            partner connection: that uses our own system user token) is deleted
//                            and Meta is asked to revoke the app's permissions.
//   Meta's deauthorize       POST /api/webhooks/meta/deauthorize → forgetMetaUser(user_id): every
//                            connection that person made, in every brand. Posts stay as records.
//   Meta's data deletion     POST /api/webhooks/meta/data-deletion → forgetMetaUser(user_id, wipe):
//                            the same, plus every number I read from Meta for those accounts.
//
// Nothing here throws on a provider error: a disconnect always completes on my side.
import { db } from "@/lib/db"
import { decryptSecret } from "@/lib/checks/bing-webmaster"
import { saveAgentSettings } from "@/lib/agent/settings"
import { META_GRAPH } from "./graph-version"
import type { SocialAccount } from "./types"

const ACC = "social_account"
const AUDIENCE = "social_audience"
const POST = "social_post"
type Meta = Omit<SocialAccount, "id">
const isMeta = (m: Meta | null | undefined) => m?.platform === "facebook" || m?.platform === "instagram"
const appToken = () => (process.env.META_APP_ID && process.env.META_APP_SECRET ? `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}` : null)
const say = (what: string, err?: unknown) => console.error(`[meta-disconnect] ${what}`, err instanceof Error ? err.message.slice(0, 160) : err ?? "")

/** Ask Meta to drop every permission this person gave the app. Best effort; false = not confirmed. */
export async function revokeMeta(o: { userToken?: string | null; metaUserId?: string | null }, fetcher: typeof fetch = fetch): Promise<boolean> {
  // With the person's own token: DELETE /me/permissions. Without one: the app token on their id.
  const tries: [string, string][] = []
  if (o.userToken) tries.push(["me", o.userToken])
  const app = appToken()
  if (o.metaUserId && /^\d+$/.test(o.metaUserId) && app) tries.push([o.metaUserId, app])
  for (const [who, token] of tries) {
    try {
      const r = await fetcher(`${META_GRAPH}/${who}/permissions`, { method: "DELETE", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ access_token: token }), signal: AbortSignal.timeout(10_000) })
      if (r.ok) return true
      say(`revoke answered ${r.status}`) // never the body's token, never the URL
    } catch (err) { say("revoke failed", err) }
  }
  return false
}

/** Delete the brand's stored Meta LOGIN token row (ads use it too). A partner connection is left alone. */
async function dropLoginRow(userId: string, o: { revoke: boolean; metaUserId?: string | null }): Promise<boolean> {
  let userToken: string | null = null
  let had = false
  try {
    const { getAccess, isPartner, removeAccess, listCampaigns } = await import("@/lib/metaads/store")
    const access = await getAccess(userId)
    if (access && !isPartner(access)) {
      had = true
      try { userToken = access.tokenEnc ? decryptSecret(access.tokenEnc) : null } catch { userToken = null }
      // Same as "Stop ads access": pause what I'm running first, so nothing spends unwatched.
      if (o.revoke) {
        try {
          const { setLive } = await import("@/lib/metaads/ops")
          for (const c of (await listCampaigns(userId, 50)).filter((x) => x.status === "active")) await setLive(userId, c.id, false).catch(() => null)
        } catch (err) { say("pause before disconnect", err) }
      }
      await removeAccess(userId)
    }
  } catch (err) { say("login row", err) }
  if (o.revoke && (userToken || o.metaUserId)) await revokeMeta({ userToken, metaUserId: o.metaUserId })
  return had
}

/** After the owner disconnected one Facebook/Instagram account (called by removeAccount). Never throws. */
export async function afterMetaRemoved(userId: string, removed: SocialAccount): Promise<{ last: boolean }> {
  try {
    if (!isMeta(removed)) return { last: false }
    await dropAudience(userId, [removed.id])
    const left = await db.mockActivity.findMany({ where: { userId, type: ACC }, select: { metadata: true } })
    if (left.some((r) => isMeta(r.metadata as Meta | null))) return { last: false }
    await dropLoginRow(userId, { revoke: true, metaUserId: removed.extra?.metaUserId ?? null })
    return { last: true }
  } catch (err) {
    say("after remove", err)
    return { last: false }
  }
}

async function dropAudience(userId: string, accountIds: string[]): Promise<void> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: AUDIENCE }, select: { id: true, metadata: true } })
  const ids = rows.filter((r) => accountIds.includes((r.metadata as { accountId?: string } | null)?.accountId ?? "")).map((r) => r.id)
  if (ids.length) await db.mockActivity.deleteMany({ where: { id: { in: ids }, userId, type: AUDIENCE } })
}

/** Data deletion: the numbers Meta gave me for these accounts' posts go; the owner's own post text stays. */
async function dropPostStats(userId: string, accountIds: string[]): Promise<void> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: POST }, select: { id: true, metadata: true }, orderBy: { createdAt: "desc" }, take: 2000 })
  for (const r of rows) {
    const m = r.metadata as { results?: { accountId: string; stats?: unknown }[] } | null
    if (!m?.results?.some((x) => accountIds.includes(x.accountId) && x.stats)) continue
    const results = m.results.map((x) => { if (!accountIds.includes(x.accountId)) return x; const { stats: _s, ...rest } = x; void _s; return rest })
    await db.mockActivity.update({ where: { id: r.id }, data: { metadata: { ...m, results } as object } })
  }
}

/** No stamped match (rows from before the id was stored): ask Meta whose token each one is (it still answers for a revoked token). */
async function matchOldRows(metaUserId: string, fetcher: typeof fetch): Promise<{ id: string; userId: string }[]> {
  const app = appToken()
  if (!app) return []
  const rows = await db.mockActivity.findMany({ where: { type: ACC }, select: { id: true, userId: true, metadata: true }, take: 3000 })
  // Every Meta row, stamped or not: a business login can stamp a different id than the callback names.
  const old = rows.filter((r) => isMeta(r.metadata as Meta | null))
  const byToken = new Map<string, { id: string; userId: string }[]>()
  for (const r of old) { const k = (r.metadata as Meta).tokenEnc; byToken.set(k, [...(byToken.get(k) ?? []), { id: r.id, userId: r.userId }]) }
  const out: { id: string; userId: string }[] = []
  let asked = 0
  for (const [tokenEnc, list] of byToken) {
    if (asked++ >= 150) { say("old rows: stopped after 150 tokens"); break }
    try {
      const r = await fetcher(`${META_GRAPH}/debug_token?${new URLSearchParams({ input_token: decryptSecret(tokenEnc), access_token: app })}`, { signal: AbortSignal.timeout(8_000) })
      const j = (await r.json().catch(() => null)) as { data?: { user_id?: string | number } } | null
      if (j?.data?.user_id != null && String(j.data.user_id) === metaUserId) out.push(...list)
    } catch { /* that token says nothing: skip */ }
  }
  return out
}

export type Forgot = { brands: number; accounts: number }

/**
 * A Meta person removed the app (deauthorize) or asked for deletion (`wipe`): remove every
 * Facebook/Instagram connection they made, in every brand, and the login token row of a brand left
 * with none. Matches on the app-scoped user id stored at connect (`extra.metaUserId`); rows from
 * before that was stored are matched by asking Meta whose token it is. DB errors throw (the route
 * answers 500 and Meta retries); provider errors never do.
 */
export async function forgetMetaUser(metaUserId: string, o: { wipe?: boolean; fetcher?: typeof fetch } = {}): Promise<Forgot> {
  if (!/^\d{1,32}$/.test(metaUserId)) return { brands: 0, accounts: 0 }
  const stamped = await db.mockActivity.findMany({ where: { type: ACC, metadata: { path: ["extra", "metaUserId"], equals: metaUserId } }, select: { id: true, userId: true, metadata: true } })
  let hits = stamped.filter((r) => isMeta(r.metadata as Meta | null)).map((r) => ({ id: r.id, userId: r.userId }))
  if (!hits.length) hits = await matchOldRows(metaUserId, o.fetcher ?? fetch).catch(() => [])
  const byBrand = new Map<string, string[]>()
  for (const h of hits) byBrand.set(h.userId, [...(byBrand.get(h.userId) ?? []), h.id])
  for (const [userId, ids] of byBrand) {
    await db.mockActivity.deleteMany({ where: { id: { in: ids }, userId, type: ACC } })
    await dropAudience(userId, ids)
    if (o.wipe) await dropPostStats(userId, ids)
    const left = await db.mockActivity.findMany({ where: { userId, type: ACC }, select: { metadata: true } })
    // Meta already ended the grant, so there is nothing to revoke: only the stored token row goes.
    if (!left.some((r) => isMeta(r.metadata as Meta | null))) await dropLoginRow(userId, { revoke: false })
    // Said once in the Social thread (settings `socialNote`), so the owner knows why posting stopped.
    await saveAgentSettings(userId, { socialNote: "Facebook and Instagram were disconnected from Facebook’s side, so I’ve removed my access and stopped posting there. Connect again whenever you want me back." }).catch(() => null)
  }
  if (!hits.length) console.warn(`[meta-disconnect] ${o.wipe ? "data deletion" : "deauthorize"}: no stored connection for that Meta user`)
  return { brands: byBrand.size, accounts: hits.length }
}

// One brand's Google Ads connection: access tokens from the encrypted refresh token (kept in
// memory only), and every write counted as usage ("ads_op", one per operation).
import { tallyUsage } from "@/lib/usage"
import { refreshGadsToken } from "./oauth"
import { dec, getGadsAccount, saveGadsAccount, type GadsAccount } from "./store"
import * as api from "./api"
import { linkErrorText } from "./manager-api"
import { db } from "@/lib/db"
import { compedEmailWhere } from "@/lib/billing"

const tokens = new Map<string, { token: string; exp: number }>()

export class NotConnected extends Error {}

/** A fresh access token for this brand's Google Ads connection. Marks the account expired if Google revoked it. */
export async function accessToken(userId: string, acc?: GadsAccount | null): Promise<string> {
  const hit = tokens.get(userId)
  if (hit && hit.exp > Date.now() + 60_000) return hit.token
  const a = acc ?? (await getGadsAccount(userId))
  // Linked through Agent Winnie's manager account: the manager's own login acts, never a token of the owner's.
  if (a?.kind === "manager") {
    if (a.status !== "active") throw new NotConnected("My access to your Google Ads account was removed. Link it again.")
    return (await managerOpts()).token
  }
  if (!a?.refreshEnc || a.status !== "active") throw new NotConnected("Google Ads isn’t connected.")
  try {
    const t = await refreshGadsToken(dec(a.refreshEnc))
    tokens.set(userId, { token: t.accessToken, exp: t.expiresAt })
    return t.accessToken
  } catch (err) {
    if ((err as { code?: string }).code === "invalid_grant") {
      await saveGadsAccount(userId, { status: "expired" })
      throw new NotConnected("Google Ads access was removed. Connect it again.")
    }
    throw err
  }
}

// ── Agent Winnie's manager account (MCC), for brands linked agency-style ─────────────
//   GADS_MANAGER_CUSTOMER_ID  the manager account's id (turns the manager path on)
//   GADS_MANAGER_USER_ID      the brand row whose stored Google sign-in acts for the manager (a login that is
//                             an admin of it). Else GADS_PLANNER_USER_ID, else the newest active founder connection.
export const managerId = (): string | null => api.digits(process.env.GADS_MANAGER_CUSTOMER_ID ?? "") || null

let managerOwnerHit: { userId: string; at: number } | null = null
async function managerOwner(): Promise<string | null> {
  const set = process.env.GADS_MANAGER_USER_ID || process.env.GADS_PLANNER_USER_ID
  if (set) return set
  if (managerOwnerHit && Date.now() - managerOwnerHit.at < 60 * 60_000) return managerOwnerHit.userId
  const rows = await db.mockActivity.findMany({ where: { type: "gads_account", user: { OR: compedEmailWhere() } }, orderBy: { createdAt: "desc" }, select: { userId: true, metadata: true }, take: 10 })
  const hit = rows.find((r) => { const m = r.metadata as { status?: string; refreshEnc?: string; kind?: string } | null; return m?.status === "active" && !!m.refreshEnc && m.kind !== "manager" })
  managerOwnerHit = hit ? { userId: hit.userId, at: Date.now() } : null
  return hit?.userId ?? null
}

/** A token for the manager's login plus the manager id to send as login-customer-id. */
export async function managerOpts(): Promise<{ token: string; loginCustomerId: string }> {
  const id = managerId()
  if (!id) throw new NotConnected("Linking through my manager account isn’t set up yet.")
  const owner = await managerOwner()
  const acc = owner ? await getGadsAccount(owner) : null
  if (!owner || !acc || acc.kind === "manager") throw new NotConnected("My manager account isn’t signed in to Google right now. Write to hi@agentwinnie.ai.")
  return { token: await accessToken(owner, acc), loginCustomerId: id }
}

/** Token (+ login-customer-id when the brand is reached through the manager) for one brand's Google Ads calls. */
export async function callOpts(userId: string, acc?: GadsAccount | null): Promise<{ token: string; loginCustomerId?: string }> {
  const a = acc ?? (await getGadsAccount(userId))
  const token = await accessToken(userId, a)
  return a?.kind === "manager" ? { token, loginCustomerId: a.managerId ?? managerId() ?? undefined } : { token }
}

export const forgetToken = (userId: string) => tokens.delete(userId)
export const rememberToken = (userId: string, token: string, exp: number) => tokens.set(userId, { token, exp })

export type Gads = {
  customerId: string
  account: GadsAccount
  search: <R = Record<string, unknown>>(query: string) => Promise<R[]>
  mutate: (service: api.MutateService, ops: api.Operation[]) => Promise<string[]>
  mutateAll: (ops: api.MutateOperation[]) => Promise<string[]>
  keywordIdeas: (body: ReturnType<typeof api.keywordIdeasBody>) => Promise<api.KeywordIdea[]>
  geoTarget: (city: string, country: string | null) => Promise<string | null>
}

/** The brand's chosen ad account, ready to call. Throws NotConnected if there isn't one. */
export async function gadsFor(userId: string): Promise<Gads> {
  const account = await getGadsAccount(userId)
  if (!account?.customerId) throw new NotConnected("Pick your Google Ads account first.")
  const o = await callOpts(userId, account)
  const cid = account.customerId
  return {
    customerId: cid,
    account,
    search: (q) => api.searchStream(cid, q, o),
    mutate: async (service, ops) => {
      const r = await api.mutate(cid, service, ops, o)
      tallyUsage(userId, "ads_op", ops.length)
      return r
    },
    mutateAll: async (ops) => {
      const r = await api.mutateAll(cid, ops, o)
      tallyUsage(userId, "ads_op", ops.length)
      return r
    },
    keywordIdeas: (body) => api.generateKeywordIdeas(cid, body, o),
    geoTarget: (city, country) => api.suggestGeoTarget(city, country, o),
  }
}

/** Owner-readable reason from any Google Ads failure. */
export function adsErrorText(err: unknown): string {
  if (err instanceof NotConnected) return err.message
  if (err instanceof api.GadsError) {
    const linkText = linkErrorText(err.codes)
    if (linkText && !err.codes.some((c) => c.includes("USER_PERMISSION_DENIED") || c.includes("ACTION_NOT_PERMITTED"))) return linkText
    if (err.codes.some((c) => c.includes("USER_PERMISSION_DENIED") || c.includes("ACTION_NOT_PERMITTED"))) return "Google says this login can’t make changes to that ad account. Ask the account’s admin for Standard access, then try again."
    if (err.codes.some((c) => c.includes("CLOUD_PROJECT_NOT_APPROVED"))) return "Google hasn’t approved Agent Winnie for live ad accounts yet. Nothing was changed."
    if (err.codes.some((c) => c.includes("CUSTOMER_NOT_ENABLED"))) return "That ad account isn’t active in Google Ads yet. Finish its setup (billing) on ads.google.com, then try again."
    return `Google Ads said: ${err.message}`
  }
  return err instanceof Error ? err.message.slice(0, 200) : "Something went wrong."
}

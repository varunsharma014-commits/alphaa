// Agency-style Meta access ("partner access"), the pure part: ids, the Graph requests, parsing
// the answers and the ownership checks. No database, no env, no fetch, so scripts/test-meta-partner.ts
// can check all of it. The calls live in ./partner.ts.
//
// How it works (Meta Business Help "Add partners to your business portfolio", Marketing API
// "Business Asset Management", checked 2026-11-29):
// - The customer adds OUR Business portfolio id as a partner in Business Settings and shares
//   their ad account, Page, dataset (pixel) and Instagram account with it.
// - Shared assets show up on our business as GET /{business-id}/client_ad_accounts,
//   /client_pages and /client_pixels.
// - A system user of our business works on them once it is assigned:
//   POST /{act_id}/assigned_users  user=<system user id>, tasks=[MANAGE,ADVERTISE,ANALYZE]
//   POST /{page_id}/assigned_users user=<system user id>, tasks=[ADVERTISE,ANALYZE], business=<our id>
// - A Page token for lead forms and leads: GET /{page_id}?fields=access_token with the system user token.
// - Dropping a client asset from our side: DELETE /{business-id}/ad_accounts adaccount_id=act_…,
//   DELETE /{business-id}/pages page_id=…  (VERIFY ON FIRST REAL ACCOUNT, docs/ads-agency-access.md).

export const PARTNERS_URL = "https://business.facebook.com/settings/partners"
export const PARTNER_HELP_URL = "https://www.facebook.com/business/help/1717412048538897"

export type PartnerEnv = { businessId: string | null; hasToken: boolean }
/** Which of the two settings are missing (names only, never a value). */
export function missingEnv(e: PartnerEnv): string[] {
  const out: string[] = []
  if (!e.businessId) out.push("META_PARTNER_BUSINESS_ID")
  if (!e.hasToken) out.push("META_SYSTEM_USER_TOKEN")
  return out
}
/** A Business portfolio id is digits only. Anything else is treated as not set. */
export const cleanBusinessId = (v: string | null | undefined): string | null => {
  const s = (v ?? "").trim()
  return /^\d{5,25}$/.test(s) ? s : null
}

/** "act_123", "123", "act=123" from an Ads Manager link, with spaces or dashes → "act_123". Null when it isn't an id. */
export function normalizeActId(input: string): string | null {
  const s = (input ?? "").trim()
  const fromUrl = /[?&]act=(\d{5,25})/.exec(s)?.[1]
  const digits = fromUrl ?? s.replace(/^act_/i, "").replace(/[\s-]/g, "")
  return /^\d{5,25}$/.test(digits) ? `act_${digits}` : null
}
/** A Page id typed or pasted (digits, or a link with ?id= / asset_id=). */
export function normalizePageId(input: string): string | null {
  const s = (input ?? "").trim()
  const fromUrl = /[?&](?:id|asset_id|page_id)=(\d{5,25})/.exec(s)?.[1]
  const digits = fromUrl ?? s.replace(/[\s-]/g, "")
  return /^\d{5,25}$/.test(digits) ? digits : null
}

// ── Requests ────────────────────────────────────────────────────────────────
export type Req = { path: string; method: "GET" | "POST" | "DELETE"; params: Record<string, unknown> }

export const ACCOUNT_FIELDS = "id,name,account_status,currency,timezone_name,business{id,name}"
export const PAGE_FIELDS = "id,name,business{id,name},instagram_business_account{id,username}"

/** Shared (client) or our own (owned) ad accounts / Pages of our business. */
export const listReq = (businessId: string, edge: "client_ad_accounts" | "owned_ad_accounts" | "client_pages" | "owned_pages"): Req => ({
  path: `${businessId}/${edge}`, method: "GET",
  params: { fields: edge.endsWith("ad_accounts") ? ACCOUNT_FIELDS : PAGE_FIELDS, limit: "100" },
})
export const accountReq = (actId: string): Req => ({ path: actId, method: "GET", params: { fields: ACCOUNT_FIELDS } })
export const pageReq = (pageId: string): Req => ({ path: pageId, method: "GET", params: { fields: `${PAGE_FIELDS},access_token` } })

export const AD_ACCOUNT_TASKS = ["MANAGE", "ADVERTISE", "ANALYZE"] as const
export const PAGE_TASKS = ["ADVERTISE", "ANALYZE"] as const
/** Give our system user the shared asset. Pages also name the business the access comes through. */
export function assignReq(kind: "ad_account" | "page", assetId: string, systemUserId: string, businessId: string): Req {
  return kind === "ad_account"
    ? { path: `${assetId}/assigned_users`, method: "POST", params: { user: systemUserId, tasks: [...AD_ACCOUNT_TASKS] } }
    : { path: `${assetId}/assigned_users`, method: "POST", params: { user: systemUserId, tasks: [...PAGE_TASKS], business: businessId } }
}
/** Drop a CLIENT asset from our business (never used for an asset our own business owns). */
export function dropReq(kind: "ad_account" | "page", assetId: string, businessId: string): Req {
  return kind === "ad_account"
    ? { path: `${businessId}/ad_accounts`, method: "DELETE", params: { adaccount_id: assetId } }
    : { path: `${businessId}/pages`, method: "DELETE", params: { page_id: assetId } }
}

// ── Parsing ─────────────────────────────────────────────────────────────────
export type Biz = { id: string; name: string }
export type SharedAccount = { id: string; name: string; account_status: number; currency: string; timezone_name: string; business: Biz | null }
export type SharedPage = { id: string; name: string; business: Biz | null; ig: { id: string; name: string } | null; hasToken?: boolean }

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "")
const biz = (v: unknown): Biz | null => {
  const b = v as { id?: unknown; name?: unknown } | null | undefined
  return b && str(b.id) ? { id: str(b.id), name: str(b.name) } : null
}
export function parseAccount(raw: unknown): SharedAccount | null {
  const a = raw as Record<string, unknown> | null
  const id = a ? normalizeActId(str(a.id) || str(a.account_id)) : null
  if (!a || !id) return null
  return { id, name: str(a.name) || id, account_status: Number(a.account_status) || 0, currency: str(a.currency) || "USD", timezone_name: str(a.timezone_name), business: biz(a.business) }
}
export function parsePage(raw: unknown): SharedPage | null {
  const p = raw as Record<string, unknown> | null
  if (!p || !/^\d{3,25}$/.test(str(p.id))) return null
  const ig = p.instagram_business_account as { id?: unknown; username?: unknown } | undefined
  return {
    id: str(p.id), name: str(p.name) || "Facebook Page", business: biz(p.business),
    ig: ig && str(ig.id) ? { id: str(ig.id), name: str(ig.username) ? `@${str(ig.username)}` : "Instagram" } : null,
    ...("access_token" in p ? { hasToken: !!str(p.access_token) } : {}),
  }
}
export const parseList = <T>(raw: unknown, one: (r: unknown) => T | null): T[] =>
  (Array.isArray((raw as { data?: unknown[] } | null)?.data) ? (raw as { data: unknown[] }).data : []).map(one).filter((x): x is T => !!x)

// ── Ownership ───────────────────────────────────────────────────────────────
/** What another brand already holds: its stored connection (any kind), by brand id. */
export type Claim = { userId: string; adAccountId?: string | null; pageId?: string | null }

/** Null when `userId` may take this asset; the owner-facing reason when another brand has it. */
export function claimBlocker(claims: Claim[], userId: string, asset: { adAccountId?: string | null; pageId?: string | null }): string | null {
  for (const c of claims) {
    if (c.userId === userId) continue
    if (asset.adAccountId && c.adAccountId === asset.adAccountId) return "That ad account is already connected to another Agent Winnie business. Disconnect it there first, or write to hi@agentwinnie.ai."
    if (asset.pageId && c.pageId === asset.pageId) return "That Facebook Page is already connected to another Agent Winnie business. Disconnect it there first, or write to hi@agentwinnie.ai."
  }
  return null
}

/**
 * The Pages a brand may choose for an ad account: only Pages our system user really sees, owned
 * by the SAME business as the ad account, and not held by another brand. A Page whose owner Meta
 * doesn't tell us is never offered (the owner can type its id, which is checked on its own).
 */
export function pagesFor(account: SharedAccount, pages: SharedPage[], claims: Claim[], userId: string): SharedPage[] {
  if (!account.business) return []
  return pages.filter((p) => p.business?.id === account.business!.id && !claimBlocker(claims, userId, { pageId: p.id }))
}

/** Is this id among the accounts our system user sees? `owned` (our own business's accounts) only counts for founders. */
export function findShared(actId: string, lists: { client: SharedAccount[]; owned: SharedAccount[] }, founder: boolean): { account: SharedAccount; source: "client" | "owned" } | null {
  const c = lists.client.find((a) => a.id === actId)
  if (c) return { account: c, source: "client" }
  const o = founder ? lists.owned.find((a) => a.id === actId) : undefined
  return o ? { account: o, source: "owned" } : null
}

/** Meta's error text → one plain sentence about what's missing. */
export function accessProblem(what: "ad account" | "Page", message: string): string {
  const m = message.toLowerCase()
  if (/#10\b|#200\b|permission|not authorized|does not have/.test(m)) return `I can see your ${what}, but I’m not allowed to work in it yet. In Meta Business Settings, open Partners, pick the partner you added for me and turn on ${what === "Page" ? "Ads and Leads for the Page" : "Manage campaigns for the ad account"}.`
  if (/#100\b|does not exist|unsupported get|cannot be loaded/.test(m)) return `I can’t find that ${what} among the ones shared with me. Check the id, and that you shared it with the Business ID above.`
  if (/#190\b|access token|session/.test(m)) return "My own access to Meta needs a refresh. I’ve noted it. Try again in a little while."
  return `Meta didn’t let me read your ${what} yet. Check that it is shared with the Business ID above, then try again.`
}

// ── The steps (card + "send to my ads person" email) ────────────────────────
export const PARTNER_STEPS = (businessId: string, businessName?: string | null): string[] => [
  `Open Meta Business Settings, then Users, then Partners (${PARTNERS_URL}).`,
  "Click Add, then “Give a partner access to your assets”.",
  `Paste this Business ID: ${businessId}${businessName ? ` (Meta shows the partner as “${businessName}”. That is Agent Winnie’s business portfolio.)` : ""}`,
  "Ad account: turn on “Manage campaigns”.",
  "Facebook Page: turn on Ads and Leads.",
  "Also share the dataset (pixel) and the Instagram account, if you use them.",
  "Save. Then tell me the ad account ID (Ads Manager shows it next to the account name).",
]
export function partnerEmail(o: { business: string; businessId: string; businessName?: string | null }): { subject: string; text: string; lines: string[] } {
  const lines = PARTNER_STEPS(o.businessId, o.businessName)
  const intro = `${o.business} uses Agent Winnie to run its Facebook and Instagram ads. Please give Agent Winnie partner access, the same way you would for an ad agency. It takes about 3 minutes, and no password is shared.`
  const outro = `You stay the owner of every asset, ${o.business} keeps paying Meta directly, and you can remove the partner any time on the same Partners page. Reply to this email when it is done.`
  return { subject: `Please give Agent Winnie partner access to ${o.business}’s Meta ad account`, lines, text: [intro, "", ...lines.map((l, i) => `${i + 1}. ${l}`), "", outro].join("\n") }
}
/** What the owner does after Disconnect (we can't remove ourselves from their side). */
export const REMOVE_STEPS = "To remove me on Meta’s side too: Meta Business Settings, then Users, then Partners, pick the partner you added for me and click Remove."

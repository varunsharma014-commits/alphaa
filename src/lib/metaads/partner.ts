// Agency-style Meta access: the business gives OUR Business portfolio partner access to its ad
// account, Page, dataset and Instagram account in Meta Business Settings, and I work on those
// shared assets with a system user token of our business (env META_SYSTEM_USER_TOKEN; our id =
// META_PARTNER_BUSINESS_ID). No customer Facebook login. Rules + request shapes: ./partner-rules.ts
// (pure, tested). Docs: docs/ads-agency-access.md. The token never reaches a log, an error or the client.
import { graph, listPixels, type AdAccount, type Pixel } from "./graph"
import {
  accessProblem, accountReq, assignReq, claimBlocker, cleanBusinessId, dropReq, findShared, listReq, missingEnv, normalizeActId, normalizePageId,
  pageReq, pagesFor, parseAccount, parseList, parsePage, type Req, type SharedAccount, type SharedPage,
} from "./partner-rules"
import { allClaims, savePartnerAccess, type MetaAdsAccess, type PartnerInfo } from "./store"

const token = () => process.env.META_SYSTEM_USER_TOKEN?.trim() ?? ""
export const partnerBusinessId = () => cleanBusinessId(process.env.META_PARTNER_BUSINESS_ID)
export const partnerMissing = () => missingEnv({ businessId: partnerBusinessId(), hasToken: !!token() })

// A DELETE goes out as POST with method=delete (Graph's documented override), so its fields travel as form fields like every other write.
const run = <T>(r: Req) => (r.method === "DELETE" ? graph<T>(r.path, token(), { method: "POST", params: { ...r.params, method: "delete" } }) : graph<T>(r.path, token(), { method: r.method, params: r.params }))
const msg = (e: unknown) => (e instanceof Error ? e.message : "Meta said no")

/** All pages of one edge (max 500 rows), so a long client list doesn't hide an account. */
async function all<T>(r: Req, one: (raw: unknown) => T | null): Promise<T[]> {
  const out: T[] = []
  let res = await run<{ data?: unknown[]; paging?: { next?: string } }>(r)
  for (let i = 0; i < 5; i++) {
    out.push(...parseList(res, one))
    const next = res.paging?.next
    if (!next) break
    res = await graph<{ data?: unknown[]; paging?: { next?: string } }>(next, token())
  }
  return out
}

// The lists change rarely; a short memo keeps "Check access" from re-reading them on every tap.
let memo: { at: number; client: SharedAccount[]; owned: SharedAccount[]; pages: SharedPage[] } | null = null
async function shared(fresh = false) {
  if (memo && !fresh && Date.now() - memo.at < 30_000) return memo
  const b = partnerBusinessId()!
  const [client, owned, cPages, oPages] = await Promise.all([
    all(listReq(b, "client_ad_accounts"), parseAccount),
    all(listReq(b, "owned_ad_accounts"), parseAccount).catch(() => [] as SharedAccount[]),
    all(listReq(b, "client_pages"), parsePage).catch(() => [] as SharedPage[]),
    all(listReq(b, "owned_pages"), parsePage).catch(() => [] as SharedPage[]),
  ])
  // Our own business's Pages only ever pair with our own ad accounts (pagesFor matches the owner business).
  memo = { at: Date.now(), client, owned, pages: [...cPages, ...oPages.map((p) => ({ ...p, business: p.business ?? { id: b, name: "" } }))] }
  return memo
}

/** Our portfolio's name as Meta shows it in the customer's Partners list (e.g. "GT"). Null when it can't be read. */
let bizName: { id: string; name: string | null } | null = null
export async function partnerBusinessName(): Promise<string | null> {
  const b = partnerBusinessId()
  if (!b || !token()) return null
  if (bizName?.id === b && bizName.name) return bizName.name
  const name = await graph<{ name?: string }>(b, token(), { params: { fields: "name" } }).then((r) => r.name?.trim() || null, () => null)
  bizName = { id: b, name }
  return name
}

let sysUser: string | null = null
async function systemUserId(): Promise<string> {
  if (sysUser) return sysUser
  sysUser = (await graph<{ id: string }>("me", token(), { params: { fields: "id" } })).id
  return sysUser
}

export type Found = { account: { id: string; name: string; currency: string; status: number }; pages: { id: string; name: string; ig: { id: string; name: string } | null }[]; pixels: Pixel[] }
type Fail = { ok: false; error: string; status?: number }

/** Step 2: the owner typed their ad account id. Is it shared with us, and free? Then the Pages and pixels that go with it. */
export async function findPartnerAssets(userId: string, input: string, founder: boolean): Promise<({ ok: true } & Found) | Fail> {
  const actId = normalizeActId(input)
  if (!actId) return { ok: false, error: "That doesn’t look like an ad account ID. It is a long number; Ads Manager shows it next to the account name." }
  let lists: Awaited<ReturnType<typeof shared>>
  try { lists = await shared(true) } catch (e) {
    console.error("[metaads] partner list", msg(e))
    return { ok: false, error: "I couldn’t reach Meta just now. Try again in a minute.", status: 502 }
  }
  const hit = findShared(actId, lists, founder)
  if (!hit) return { ok: false, error: "I can’t see that ad account yet. Check that you shared it with the Business ID above (Partners in Meta Business Settings). It can take a minute to show up.", status: 404 }
  const claims = await allClaims()
  const taken = claimBlocker(claims, userId, { adAccountId: actId })
  if (taken) return { ok: false, error: taken, status: 409 }
  const pages = pagesFor(hit.account, lists.pages, claims, userId)
  const pixels = await listPixels(token(), actId).catch(() => [] as Pixel[])
  return { ok: true, account: { id: hit.account.id, name: hit.account.name, currency: hit.account.currency, status: hit.account.account_status }, pages: pages.map((p) => ({ id: p.id, name: p.name, ig: p.ig })), pixels }
}

/** Read the asset; if Meta refuses, assign our system user to it once and read again. */
async function readWithAssign<T>(kind: "ad_account" | "page", id: string, read: Req): Promise<T> {
  try { return await run<T>(read) } catch (first) {
    const b = partnerBusinessId()!
    try { await run(assignReq(kind, id, await systemUserId(), b)) } catch { throw first }
    return run<T>(read)
  }
}

export type ConnectInput = { adAccount: string; page: string; instagram?: string | null; pixel?: string | null }
/**
 * Step 3, "Check access": every check again on the server (shared with us, not another brand's,
 * the Page belongs with the ad account), a real read of the account and the Page, then the
 * connection is stored on the brand as kind "partner". Changes nothing in the customer's account
 * except assigning our own system user to the assets they shared.
 */
export async function connectPartner(userId: string, input: ConnectInput, founder: boolean): Promise<{ ok: true; access: MetaAdsAccess; notes: string[] } | Fail> {
  const actId = normalizeActId(input.adAccount)
  const pageId = normalizePageId(input.page)
  if (!actId) return { ok: false, error: "That doesn’t look like an ad account ID." }
  if (!pageId) return { ok: false, error: "Pick the Facebook Page your ads come from." }
  let lists: Awaited<ReturnType<typeof shared>>
  try { lists = await shared(true) } catch (e) {
    console.error("[metaads] partner list", msg(e))
    return { ok: false, error: "I couldn’t reach Meta just now. Try again in a minute.", status: 502 }
  }
  const hit = findShared(actId, lists, founder)
  if (!hit) return { ok: false, error: "I can’t see that ad account. Share it with the Business ID above, then check again.", status: 404 }
  const sharedPage = lists.pages.find((p) => p.id === pageId)
  if (!sharedPage) return { ok: false, error: "I can’t see that Facebook Page. Share it with the Business ID above (Ads and Leads), then check again.", status: 404 }
  // A typed Page id must still belong with the ad account when Meta tells us both owners.
  if (hit.account.business && sharedPage.business && hit.account.business.id !== sharedPage.business.id) return { ok: false, error: "That Page belongs to a different business than the ad account. Pick the Page from the same business.", status: 409 }
  const taken = claimBlocker(await allClaims(), userId, { adAccountId: actId, pageId })
  if (taken) return { ok: false, error: taken, status: 409 }

  let account: SharedAccount | null
  try { account = parseAccount(await readWithAssign("ad_account", actId, accountReq(actId))) } catch (e) {
    console.error("[metaads] partner account", msg(e))
    return { ok: false, error: accessProblem("ad account", msg(e)), status: 409 }
  }
  if (!account) return { ok: false, error: accessProblem("ad account", "does not exist"), status: 409 }
  let page: SharedPage | null
  try { page = parsePage(await readWithAssign("page", pageId, pageReq(pageId))) } catch (e) {
    console.error("[metaads] partner page", msg(e))
    return { ok: false, error: accessProblem("Page", msg(e)), status: 409 }
  }
  if (!page) return { ok: false, error: accessProblem("Page", "does not exist"), status: 409 }

  const notes: string[] = []
  if (account.account_status !== 1) notes.push("Meta has this ad account on hold (often billing or a review). I can build ads, but they can’t run until that is fixed in Meta Ads Manager.")
  if (page.hasToken === false) notes.push("I can read your Page, but lead forms need Ads and Leads turned on for it under Partners. Website-visit ads work already.")
  const pixels = await listPixels(token(), actId).catch(() => [] as Pixel[])
  const pixelId = input.pixel && pixels.some((p) => p.id === input.pixel) ? input.pixel : null
  if (input.pixel && !pixelId) notes.push("I can’t see that dataset (pixel) on the ad account, so I left it out. Share it under Partners and pick it later.")
  const ig = page.ig && (!input.instagram || input.instagram === page.ig.id) ? page.ig : null
  if (input.instagram && !ig) notes.push("That Instagram account isn’t linked to the Page I can see, so I left it out.")

  const clean: AdAccount = { id: account.id, name: account.name, account_status: account.account_status, currency: account.currency, timezone_name: account.timezone_name }
  const partner: PartnerInfo = {
    businessId: partnerBusinessId()!, source: hit.source, ownerBusiness: account.business ?? hit.account.business ?? null,
    pages: [{ id: page.id, name: page.name }], igs: page.ig ? [{ id: page.ig.id, name: page.ig.name, pageId: page.id }] : [], checkedAt: new Date().toISOString(),
  }
  const access = await savePartnerAccess(userId, { account: clean, pixels, picks: { adAccountId: clean.id, pageId: page.id, pageName: page.name, igUserId: ig?.id ?? null, igName: ig?.name ?? null, pixelId }, partner })
  return { ok: true, access, notes }
}

// Page tokens for lead forms + leads. Never stored; a 10 minute memo per Page.
const pageTokens = new Map<string, { at: number; token: string | null }>()
export async function partnerPageToken(pageId: string): Promise<string | null> {
  const hit = pageTokens.get(pageId)
  if (hit && Date.now() - hit.at < 600_000) return hit.token
  let t: string | null = null
  try { t = (await graph<{ access_token?: string }>(pageId, token(), { params: { fields: "access_token" } })).access_token ?? null } catch (e) { console.error("[metaads] partner page token", msg(e)) }
  pageTokens.set(pageId, { at: Date.now(), token: t })
  return t
}

/**
 * Disconnect, our side: drop the client ad account and Page from our business so the system user
 * can't reach them any more. Best effort (the owner removes the partner on their side for good),
 * and never for an asset our own business owns.
 */
export async function dropPartnerAssets(access: MetaAdsAccess): Promise<{ dropped: number; failed: number }> {
  const p = access.partner
  const b = partnerBusinessId()
  if (access.kind !== "partner" || !p || p.source !== "client" || !b || !token()) return { dropped: 0, failed: 0 }
  let dropped = 0, failed = 0
  const reqs = [...(access.picks.adAccountId ? [dropReq("ad_account", access.picks.adAccountId, b)] : []), ...p.pages.map((x) => dropReq("page", x.id, b))]
  for (const r of reqs) {
    try { await run(r); dropped++ } catch (e) { failed++; console.error("[metaads] partner drop", msg(e)) }
  }
  memo = null
  for (const x of p.pages) pageTokens.delete(x.id)
  return { dropped, failed }
}

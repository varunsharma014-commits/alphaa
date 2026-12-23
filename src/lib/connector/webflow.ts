import { oauthBase } from "@/lib/oauth-base"
// Webflow connector (Data API v2, OAuth app).
// Docs: https://developers.webflow.com/data/reference/oauth-app
//       https://developers.webflow.com/data/reference/cms/collection-items/live-items/create-item-live
//       https://developers.webflow.com/data/reference/cms/collection-items/live-items/delete-item-live
//       https://developers.webflow.com/data/reference/pages-and-components/pages/update-page-settings
import { createHash, randomBytes } from "crypto"
import { decryptSecret, encryptSecret } from "@/lib/checks/bing-webmaster"
import type { ContentSnapshot, MetaInput, PublishInput, PublishResult, SiteConnection, SiteConnector, UpdateInput, UpdateResult } from "./types"

const API = "https://api.webflow.com/v2"
export const WEBFLOW_SCOPES = ["sites:read", "cms:read", "cms:write", "pages:read", "pages:write"]

export const webflowRedirectUri = () => `${oauthBase()}/api/connect/webflow/callback`

// ---------------------------------------------------------------------------
// HTTP

/** Webflow said 401: the token was revoked (app uninstalled / access removed in Webflow) or is invalid. */
export class WebflowAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "WebflowAuthError"
  }
}

const MAX_RETRIES = 3 // on 429 only
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Wait before retry n (0-based): exponential 1s, 2s, 4s, or Retry-After when Webflow sends a short one. */
export function backoffMs(attempt: number, retryAfter: string | null): number | null {
  const base = 1000 * 2 ** attempt
  if (!retryAfter) return base
  const secs = Number(retryAfter)
  if (!Number.isFinite(secs) || secs < 0) return base
  // A long reset (often 60s) is not worth holding the owner's request open: give up and say so.
  return secs > 8 ? null : Math.max(base, secs * 1000)
}

async function wf<T>(token: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let res: Response
    try {
      res = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
        method: init.method ?? "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(20_000),
      })
    } catch (e) {
      const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")
      throw new Error(timeout ? "Webflow took too long to answer. Try again in a minute." : "Couldn’t reach Webflow. Try again in a minute.")
    }
    // Rate limited: exponential backoff with a retry cap (a 429 means nothing was written, so a retry is safe).
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const wait = backoffMs(attempt, res.headers.get("retry-after"))
      if (wait !== null) {
        await res.text().catch(() => "")
        await sleep(wait)
        continue
      }
    }
    const text = await res.text()
    let data: unknown = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (res.status === 401) throw new WebflowAuthError(webflowErrorMessage(res.status, data))
    if (!res.ok) throw Object.assign(new Error(webflowErrorMessage(res.status, data)), { detail: JSON.stringify(data ?? "").slice(0, 1000) })
    return data as T
  }
}

/**
 * The owner sentence for a failed Webflow call. What Webflow itself said goes to the server log
 * only (lib/errors.ts rule: provider text never reaches the screen).
 */
export function webflowErrorMessage(status: number, data: unknown): string {
  const d = (data ?? {}) as { message?: string; msg?: string; details?: unknown[]; error_description?: string }
  const msg = d.message || d.msg || d.error_description || ""
  const details = Array.isArray(d.details)
    ? d.details
        .map((x) => {
          if (typeof x === "string") return x
          const o = (x ?? {}) as { message?: string; description?: string; param?: string }
          return [o.param, o.message || o.description].filter(Boolean).join(": ")
        })
        .filter(Boolean)
        .join("; ")
    : ""
  const said = [msg, details].filter(Boolean).join(" | ")
  if (said) console.error(`[Webflow] ${status}:`, said.slice(0, 500))
  return status === 401 || status === 403
    ? "Webflow refused the request. The connection may have been removed or is missing a permission. Reconnect Webflow."
    : status === 404
      ? "Webflow couldn’t find that item. It may have been deleted in Webflow."
      : status === 429
        ? "Webflow is busy right now. Nothing changed on your site. Try again in a minute."
        : status === 400 || status === 409 || status === 422
          ? "Webflow didn’t accept that change, so nothing changed on your site. Check that the blog collection’s required fields can be filled, then try again."
          : "I couldn’t reach Webflow just now. Nothing changed on your site. Try again in a minute."
}

function accessToken(conn: SiteConnection): string {
  const { accessToken } = JSON.parse(decryptSecret(conn.tokenEnc)) as { accessToken?: string }
  if (!accessToken) throw new Error("The Webflow connection is missing its access token. Reconnect Webflow.")
  return accessToken
}

// ---------------------------------------------------------------------------
// OAuth

export function webflowAuthUrl(state: string): string {
  const u = new URL("https://webflow.com/oauth/authorize")
  u.searchParams.set("response_type", "code")
  u.searchParams.set("client_id", process.env.WEBFLOW_CLIENT_ID ?? "")
  u.searchParams.set("redirect_uri", webflowRedirectUri())
  u.searchParams.set("scope", WEBFLOW_SCOPES.join(" "))
  u.searchParams.set("state", state)
  return u.toString()
}

export async function webflowExchange(code: string): Promise<{ accessToken: string }> {
  let res: Response
  try {
    res = await fetch("https://api.webflow.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: process.env.WEBFLOW_CLIENT_ID,
        client_secret: process.env.WEBFLOW_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: webflowRedirectUri(),
      }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new Error("Couldn’t reach Webflow to finish connecting. Try again.")
  }
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string; error_description?: string }
  if (!res.ok || !data.access_token) {
    console.error("[Webflow] code exchange refused:", res.status, String(data.error_description || data.error || "").slice(0, 300))
    throw new Error("Webflow didn’t accept the sign-in, so nothing was connected. Try connecting again.")
  }
  return { accessToken: data.access_token }
}

/**
 * Best effort: tell Webflow to drop this token (POST https://webflow.com/oauth/revoke_authorization,
 * per developers.webflow.com/data/reference/oauth-app). If it fails we still delete the token on our side.
 */
export async function webflowRevoke(accessToken: string): Promise<boolean> {
  try {
    const res = await fetch("https://webflow.com/oauth/revoke_authorization", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: process.env.WEBFLOW_CLIENT_ID, client_secret: process.env.WEBFLOW_CLIENT_SECRET, access_token: accessToken }),
      signal: AbortSignal.timeout(10_000),
    })
    return res.ok
  } catch {
    return false
  }
}

export function webflowToken(conn: SiteConnection): string | null {
  try {
    return accessToken(conn)
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)

export type WfSite = { id: string; displayName?: string; shortName?: string; customDomains?: { id: string; url: string }[] }
export type WfCollection = { id: string; displayName?: string; singularName?: string; slug?: string }
export type WfField = { id?: string; slug: string; type: string; displayName?: string; isRequired?: boolean; isEditable?: boolean }
export type WfPage = {
  id: string
  slug?: string | null
  parentId?: string | null
  collectionId?: string | null
  publishedPath?: string | null
  draft?: boolean
  archived?: boolean
}
export type WfFields = { name: string; slug: string; body: string; excerpt?: string; image?: string; imageAlt?: string; collectionSlug: string }

const norm = (s: string) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")

/** Public address for a site: first custom domain (prefer non-www match), else <shortName>.webflow.io. */
export function siteAddress(site: WfSite): { siteUrl: string; label: string } {
  const custom = (site.customDomains ?? []).map((d) => d.url).filter(Boolean)
  const host = custom.find((h) => h.startsWith("www.")) ?? custom[0] ?? `${site.shortName}.webflow.io`
  const clean = host.replace(/^https?:\/\//, "").replace(/\/+$/, "")
  return { siteUrl: `https://${clean}`, label: custom[0] ? norm(custom[0]) : clean }
}

/** The site whose custom domain or webflow.io name is `preferredHost`, or null. */
export function matchSite(sites: WfSite[], preferredHost: string | null): WfSite | null {
  if (!preferredHost) return null
  const want = norm(preferredHost)
  const byDomain = sites.find((s) => (s.customDomains ?? []).some((d) => norm(d.url) === want))
  if (byDomain) return byDomain
  return sites.find((s) => s.shortName && (want === `${s.shortName}.webflow.io` || want.split(".")[0] === s.shortName)) ?? null
}

export type SiteChoice = {
  site: WfSite
  /** The site is the account's own website (domain or webflow.io name). */
  matched: boolean
  /** How many sites the authorization covers. */
  count: number
  /** Several sites were authorized and none is the account's website: the owner should confirm. */
  needsSitePick: boolean
}

/**
 * Which authorized site to connect. The account's own website wins. With no match the choice is
 * deterministic (lowest webflow.io name, then id; never "whatever Webflow listed first") and is
 * flagged, so the caller can tell the owner which site it took instead of guessing silently.
 */
export function chooseSite(sites: WfSite[], preferredHost: string | null): SiteChoice | null {
  if (!sites.length) return null
  const hit = matchSite(sites, preferredHost)
  if (hit) return { site: hit, matched: true, count: sites.length, needsSitePick: false }
  const key = (s: WfSite) => `${s.shortName ?? "~"}\u0000${s.id}`
  const site = [...sites].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))[0]
  return { site, matched: false, count: sites.length, needsSitePick: sites.length > 1 }
}

export function pickSite(sites: WfSite[], preferredHost: string | null): WfSite | null {
  return chooseSite(sites, preferredHost)?.site ?? null
}

/** "I connected <site>…" when the choice needs the owner's eye; null when it was their own site. */
export function sitePickNote(label: string, needsSitePick: boolean): string | null {
  return needsSitePick ? `I connected ${label}. If that’s the wrong site, disconnect and authorize only the site you want.` : null
}

// ---------------------------------------------------------------------------
// OAuth state (pure)

export type StateCheck = { ok: true; userId: string | null } | { ok: false; reason: "missing" | "invalid" | "mismatch" }

/**
 * The callback's gate, run before the code is touched. A state is REQUIRED: it must carry the
 * nonce this browser was given at /api/connect/webflow/start (httpOnly cookie), and when it names
 * an Alphaa account, that account must be the one signed in. "missing" = the arrival didn't start
 * at our Install URL: the caller restarts there instead of exchanging the code.
 */
export function checkWebflowState(state: string | null | undefined, cookieNonce: string | null | undefined, signedInUserId: string | null): StateCheck {
  if (!state) return { ok: false, reason: "missing" }
  let userId: string | null = null
  let nonce: string | null = null
  try {
    const parsed = JSON.parse(Buffer.from(state, "base64url").toString()) as { userId?: unknown; nonce?: unknown }
    userId = typeof parsed.userId === "string" && parsed.userId ? parsed.userId : null
    nonce = typeof parsed.nonce === "string" && parsed.nonce ? parsed.nonce : null
  } catch {
    return { ok: false, reason: "invalid" }
  }
  if (!nonce || !cookieNonce || nonce !== cookieNonce) return { ok: false, reason: "invalid" }
  if (userId && signedInUserId && userId !== signedInUserId) return { ok: false, reason: "mismatch" }
  return { ok: true, userId }
}

// ---------------------------------------------------------------------------
// A token waiting for sign-up / sign-in (pure over a store; the real store is in webflow-attach.ts)

export const WF_PENDING_MAX_AGE = 60 * 60 // seconds

export type PendingRecord = { tokenEnc: string; exp: number }
export type PendingStore = {
  put(key: string, rec: PendingRecord): Promise<void>
  /** Remove and return the record. MUST hand it to one caller only (single use). */
  take(key: string): Promise<PendingRecord | null>
}

const pendingKey = (handle: string) => createHash("sha256").update(handle).digest("hex")

/**
 * Park a freshly exchanged token in `store` (encrypted) and return the cookie value: an encrypted
 * random handle plus the expiry. The token itself never goes to the browser.
 */
export async function sealPendingWith(store: PendingStore, accessToken: string, now = Date.now()): Promise<string> {
  const handle = randomBytes(24).toString("base64url")
  const exp = now + WF_PENDING_MAX_AGE * 1000
  await store.put(pendingKey(handle), { tokenEnc: encryptSecret(JSON.stringify({ accessToken })), exp })
  return encryptSecret(JSON.stringify({ h: handle, e: exp }))
}

/** Swap the cookie's handle for the parked token: one use, null when unknown, used, garbled or expired. */
export async function openPendingWith(store: PendingStore, value: string | undefined | null, now = Date.now()): Promise<string | null> {
  if (!value) return null
  try {
    const { h, e } = JSON.parse(decryptSecret(value)) as { h?: unknown; e?: unknown }
    if (typeof h !== "string" || !h) return null
    const rec = await store.take(pendingKey(h)) // taken even when expired, so it can't be tried again
    if (!rec) return null
    if (typeof e !== "number" || now >= e || now >= rec.exp) return null
    const { accessToken } = JSON.parse(decryptSecret(rec.tokenEnc)) as { accessToken?: unknown }
    return typeof accessToken === "string" && accessToken ? accessToken : null
  } catch {
    return null
  }
}

/** In-process store: tests, and local development without a house account. */
export function memoryPendingStore(map = new Map<string, PendingRecord>()): PendingStore {
  return {
    async put(key, rec) {
      map.set(key, rec)
    },
    async take(key) {
      const rec = map.get(key) ?? null
      map.delete(key)
      return rec
    },
  }
}

const BLOG_RE = /\b(blog|blogs|post|posts|article|articles|news|journal|insights?|stories)\b/i
const words = (c: WfCollection) => [c.slug, c.displayName, c.singularName].filter(Boolean).join(" ").replace(/[-_]/g, " ")

/** Blog-looking collection first (by slug/name), else first collection that has a RichText field. */
export function pickBlogCollection(cols: { col: WfCollection; fields: WfField[] }[]): { col: WfCollection; fields: WfField[] } | null {
  const hasRich = (f: WfField[]) => f.some((x) => x.type === "RichText")
  return cols.find((c) => BLOG_RE.test(words(c.col)) && hasRich(c.fields)) ?? cols.find((c) => hasRich(c.fields)) ?? null
}

/** Map a collection schema to the field slugs we write. Null if there's no RichText body. */
export function detectFields(fields: WfField[], collectionSlug: string): WfFields | null {
  const editable = fields.filter((f) => f.isEditable !== false)
  const label = (f: WfField) => `${f.slug} ${f.displayName ?? ""}`.toLowerCase()
  const riches = editable.filter((f) => f.type === "RichText")
  if (!riches.length) return null
  const body = riches.find((f) => /body|content|post|article|text/.test(label(f))) ?? riches[0]
  const plain = editable.filter((f) => f.type === "PlainText" && f.slug !== "name" && f.slug !== "slug")
  const excerpt = plain.find((f) => /summary|excerpt|description|intro|teaser|subtitle|snippet/.test(label(f)))
  const images = editable.filter((f) => f.type === "Image")
  const image = images.find((f) => /main|feature|hero|cover|thumbnail|header|post/.test(label(f))) ?? images[0]
  const imageAlt = plain.find((f) => /\balt\b/.test(label(f)) && f !== excerpt)
  const name = fields.find((f) => f.slug === "name")?.slug ?? "name"
  const slug = fields.find((f) => f.slug === "slug")?.slug ?? "slug"
  return {
    name,
    slug,
    body: body.slug,
    ...(excerpt ? { excerpt: excerpt.slug } : {}),
    ...(image ? { image: image.slug } : {}),
    ...(image && imageAlt ? { imageAlt: imageAlt.slug } : {}),
    collectionSlug,
  }
}

const trimPath = (p: string) => p.replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/^\/+/, "").toLowerCase()

/** Find the static page for a URL path. Home = no parent and slug "" / "index" (or publishedPath "/"). */
export function findPageId(pages: WfPage[], urlOrPath: string): string | null {
  let path = urlOrPath
  try {
    path = new URL(urlOrPath).pathname
  } catch {
    /* already a path */
  }
  const want = trimPath(decodeURIComponent(path))
  const live = pages.filter((p) => !p.collectionId && !p.archived)
  if (!want || want === "index" || want === "index.html") {
    const home =
      live.find((p) => !p.parentId && (p.slug === "" || p.slug === "index" || p.slug == null)) ??
      live.find((p) => p.publishedPath === "/" || p.publishedPath === "/index")
    return home?.id ?? null
  }
  const byPath = live.find((p) => p.publishedPath && trimPath(p.publishedPath) === want)
  if (byPath) return byPath.id
  // No publishedPath: rebuild from slug + parent chain (folders are pages-by-id when listed).
  const byId = new Map(pages.map((p) => [p.id, p]))
  const fullPath = (p: WfPage) => {
    const parts: string[] = []
    let cur: WfPage | undefined = p
    for (let i = 0; cur && i < 10; i++) {
      if (cur.slug) parts.unshift(cur.slug)
      cur = cur.parentId ? byId.get(cur.parentId) : undefined
    }
    return parts.join("/").toLowerCase()
  }
  const byChain = live.find((p) => fullPath(p) === want)
  if (byChain) return byChain.id
  // Last resort: unique match on the final slug segment.
  const last = want.split("/").pop()
  const bySlug = live.filter((p) => (p.slug ?? "").toLowerCase() === last)
  return bySlug.length === 1 ? bySlug[0].id : null
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/, "") || `post-${Date.now().toString(36)}`
  )
}

// ---------------------------------------------------------------------------
// Setup (after OAuth)

export async function webflowSetup(
  accessToken: string,
  preferredHost: string | null,
): Promise<
  | { siteUrl: string; label: string; config: { siteId: string; collectionId: string; fields: string; needsSitePick?: string }; matched: boolean; siteCount: number; needsSitePick: boolean }
  | { error: string }
> {
  try {
    const { sites = [] } = await wf<{ sites?: WfSite[] }>(accessToken, "/sites")
    const choice = chooseSite(sites, preferredHost)
    if (!choice) return { error: "I couldn’t find a Webflow site on that account. Make sure you picked a site when you approved Agent Winnie." }
    const site = choice.site
    const { collections = [] } = await wf<{ collections?: WfCollection[] }>(accessToken, `/sites/${site.id}/collections`)
    if (!collections.length) return { error: `Your Webflow site “${site.displayName ?? site.shortName}” has no CMS collections. Add a Blog collection in Webflow, then connect again.` }
    // Check blog-looking collections first to keep calls down.
    const ordered = [...collections.filter((c) => BLOG_RE.test(words(c))), ...collections.filter((c) => !BLOG_RE.test(words(c)))]
    const withFields: { col: WfCollection; fields: WfField[] }[] = []
    for (const col of ordered.slice(0, 10)) {
      const full = await wf<{ fields?: WfField[]; slug?: string }>(accessToken, `/collections/${col.id}`)
      withFields.push({ col: { ...col, slug: full.slug ?? col.slug }, fields: full.fields ?? [] })
      if (BLOG_RE.test(words(col)) && (full.fields ?? []).some((f) => f.type === "RichText")) break
    }
    const picked = pickBlogCollection(withFields)
    const fields = picked && detectFields(picked.fields, picked.col.slug ?? "blog")
    if (!picked || !fields) return { error: "None of your Webflow collections has a rich-text body field, so there’s nowhere to publish posts. Add a Blog collection in Webflow, then connect again." }
    const { siteUrl, label } = siteAddress(site)
    return {
      siteUrl,
      label,
      config: { siteId: site.id, collectionId: picked.col.id, fields: JSON.stringify(fields), ...(choice.needsSitePick ? { needsSitePick: "1" } : {}) },
      matched: choice.matched,
      siteCount: choice.count,
      needsSitePick: choice.needsSitePick,
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "I couldn’t read your Webflow site. Nothing changed on it. Try connecting again." }
  }
}

// ---------------------------------------------------------------------------
// Connector

function fieldsOf(conn: SiteConnection): WfFields {
  try {
    return JSON.parse(conn.config.fields) as WfFields
  } catch {
    throw new Error("The Webflow connection is missing its blog settings. Reconnect Webflow.")
  }
}

type WfFieldFull = WfField & { validations?: { collectionId?: string; maxLength?: number; options?: { id: string; name?: string }[] } }

/** The limit in Webflow's "Is too long (maximum is 140 characters)" refusal, else null. */
export function tooLongLimit(detail: string | undefined): number | null {
  const m = /maximum is (\d+) characters/i.exec(detail ?? "")
  return m ? Number(m[1]) : null
}

/** Cut text to a field's character limit at a word break (owners set limits such as 140 on a summary). */
export function fitText(text: string, max: number | undefined): string {
  if (!max || max < 1 || text.length <= max) return text
  const cut = text.slice(0, max)
  const at = cut.lastIndexOf(" ")
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.\-]+$/, "")
}

/**
 * Owners' blog collections often have extra required fields (a category reference, an option,
 * a date). Fill each one we didn't set with the most sensible value so the publish isn't
 * rejected; anything we can't fill gets a plain error naming the field.
 */
/**
 * A value for an image field the post didn't set: the post's own cover, else the first picture
 * in the body. Blog templates often have two required image fields (main + thumbnail/header);
 * both get the same cover. Null when the post has no picture at all.
 */
export function imageFieldValue(type: string, image: { url: string; alt: string } | undefined, html: string, title: string): unknown {
  let pic = image?.url ? { url: image.url, alt: image.alt } : null
  if (!pic) {
    const m = /<img\b[^>]*\bsrc=["'](https:\/\/[^"']+)["'][^>]*>/i.exec(html)
    if (m) pic = { url: m[1].replace(/&amp;/g, "&"), alt: /\balt=["']([^"']*)["']/i.exec(m[0])?.[1] || title }
  }
  if (!pic) return null
  return type === "MultiImage" ? [pic] : pic
}

async function fillRequired(
  token: string,
  collectionId: string,
  fieldData: Record<string, unknown>,
  ctx: { title: string; html: string; excerpt?: string; siteUrl: string; image?: { url: string; alt: string } },
): Promise<void> {
  const col = await wf<{ fields?: WfFieldFull[] }>(token, `/collections/${collectionId}`)
  const fit = (f: WfFieldFull) => {
    const v = fieldData[f.slug]
    if (f.type === "PlainText" && f.slug !== "slug" && typeof v === "string") fieldData[f.slug] = fitText(v, f.validations?.maxLength)
  }
  for (const f of col.fields ?? []) {
    if (fieldData[f.slug] !== undefined) { fit(f); continue }
    // Also stamp an optional publish date — templates often show it.
    if (!f.isRequired && !(f.type === "DateTime" && /date|publish/i.test(f.slug))) continue
    switch (f.type) {
      case "PlainText":
        fieldData[f.slug] = (ctx.excerpt || ctx.title).slice(0, 256)
        break
      case "RichText":
        fieldData[f.slug] = ctx.html
        break
      case "DateTime":
        fieldData[f.slug] = new Date().toISOString()
        break
      case "Switch":
        fieldData[f.slug] = false
        break
      case "Number":
        fieldData[f.slug] = 0
        break
      case "Link":
      case "VideoLink":
        fieldData[f.slug] = ctx.siteUrl
        break
      case "Image":
      case "MultiImage": {
        const v = imageFieldValue(f.type, ctx.image, ctx.html, ctx.title)
        if (v) fieldData[f.slug] = v
        break
      }
      case "Option": {
        const opt = f.validations?.options?.[0]
        if (opt) fieldData[f.slug] = opt.id
        break
      }
      case "Reference":
      case "MultiReference": {
        const ref = f.validations?.collectionId
        if (!ref) break
        const r = await wf<{ items?: { id: string; fieldData?: { name?: string } }[] }>(token, `/collections/${ref}/items?limit=100`)
        const items = r.items ?? []
        const pick = items.find((i) => /blog|news|general|article|update/i.test(i.fieldData?.name ?? "")) ?? items[0]
        if (pick) fieldData[f.slug] = f.type === "MultiReference" ? [pick.id] : pick.id
        break
      }
    }
    fit(f)
    if (f.isRequired && fieldData[f.slug] === undefined && (f.type === "Image" || f.type === "MultiImage")) {
      throw new Error(`Your Webflow blog needs a picture in “${f.displayName || f.slug}” on every post, and this post has no picture. Add a picture to the post, or make that field optional in Webflow.`)
    }
    if (f.isRequired && fieldData[f.slug] === undefined) {
      throw new Error(`Your Webflow blog needs “${f.displayName || f.slug}” filled in on every post, and Agent Winnie can’t choose one for you. Add at least one option for it in Webflow, or make it optional.`)
    }
  }
}

/**
 * What to do when the slug is already in the collection: "reuse" a draft with the same title
 * (the post we published and the owner undid), "rename" for anyone else's item, "new" when free.
 */
export function republishChoice(taken: { isDraft?: boolean; fieldData?: Record<string, unknown> } | null, title: string, nameField: string): "new" | "reuse" | "rename" {
  if (!taken) return "new"
  const same = String(taken.fieldData?.[nameField] ?? "").trim().toLowerCase() === title.trim().toLowerCase()
  return taken.isDraft && same ? "reuse" : "rename"
}

const STAGED_NOTE = "Your Webflow site isn’t published yet, so this is saved in your CMS and goes live the next time you publish the site."
const PAGE_NOTE = "Webflow can’t create standalone pages through its API, so this went into your blog collection."

type WfItem = { id: string; fieldData?: { slug?: string } }
type WfItemFull = { id: string; isDraft?: boolean; fieldData?: Record<string, unknown> }

/** The CMS item slug behind a blog URL (/<collectionSlug>/<slug>), or null for any other page. */
export function webflowItemSlug(url: string, collectionSlug: string): string | null {
  let path = url
  try {
    path = new URL(url).pathname
  } catch {
    /* already a path */
  }
  const parts = decodeURIComponent(path).replace(/\/+$/, "").split("/").filter(Boolean)
  return parts.length === 2 && parts[0].toLowerCase() === collectionSlug.toLowerCase() ? parts[1].toLowerCase() : null
}

async function findItemBySlug(token: string, collectionId: string, slug: string): Promise<WfItemFull | null> {
  const hit = (items?: WfItemFull[]) => (items ?? []).find((i) => String(i.fieldData?.slug ?? "").toLowerCase() === slug) ?? null
  const first = await wf<{ items?: WfItemFull[] }>(token, `/collections/${collectionId}/items?slug=${encodeURIComponent(slug)}`).catch(() => null)
  const direct = hit(first?.items)
  if (direct) return direct
  for (let offset = 0; offset < 2000; offset += 100) {
    const r = await wf<{ items?: WfItemFull[]; pagination?: { total?: number } }>(token, `/collections/${collectionId}/items?limit=100&offset=${offset}`)
    const found = hit(r.items)
    if (found) return found
    if (!r.items?.length || offset + 100 >= (r.pagination?.total ?? 0)) break
  }
  return null
}

/** Write fields to the live item; a never-published site only takes the staged item. */
async function patchItem(token: string, collectionId: string, itemId: string, fieldData: Record<string, unknown>): Promise<boolean> {
  const id = encodeURIComponent(itemId)
  try {
    await wf<unknown>(token, `/collections/${collectionId}/items/${id}/live`, { method: "PATCH", body: { isArchived: false, isDraft: false, fieldData } })
    return false
  } catch (e) {
    if (!(e instanceof Error && /not published|not live|409/i.test(e.message))) throw e
    await wf<unknown>(token, `/collections/${collectionId}/items/${id}`, { method: "PATCH", body: { fieldData } })
    return true
  }
}

export const webflow: SiteConnector = {
  async ping(conn: SiteConnection): Promise<void> {
    await wf<unknown>(accessToken(conn), `/sites/${conn.config.siteId}`)
  },

  async publish(conn: SiteConnection, input: PublishInput): Promise<PublishResult> {
    const token = accessToken(conn)
    const f = fieldsOf(conn)
    const collectionId = conn.config.collectionId
    const slug = slugify(input.slug || input.title)
    const fieldData: Record<string, unknown> = { [f.name]: input.title, [f.slug]: slug, [f.body]: input.html }
    if (f.excerpt && input.excerpt) fieldData[f.excerpt] = input.excerpt.slice(0, 256)
    if (f.image && input.image?.url) {
      fieldData[f.image] = { url: input.image.url, alt: input.image.alt }
      if (f.imageAlt) fieldData[f.imageAlt] = input.image.alt
    }
    await fillRequired(token, collectionId, fieldData, { title: input.title, html: input.html, excerpt: input.excerpt, siteUrl: conn.siteUrl, image: input.image })
    const body = { isArchived: false, isDraft: false, fieldData }
    let item: WfItem
    let staged = false
    // The slug may already be taken: a post published, undone (kept as a draft) and published
    // again, or an older post with the same title. Webflow answers 400 to a duplicate slug.
    const taken = await wf<{ items?: WfItemFull[] }>(token, `/collections/${collectionId}/items?slug=${encodeURIComponent(slug)}&limit=100`)
      .then((r) => (r.items ?? []).find((i) => String(i.fieldData?.slug ?? "").toLowerCase() === slug) ?? null)
      .catch(() => null)
    const reuse = republishChoice(taken, input.title, f.name)
    if (reuse === "reuse" && taken) {
      // Our own undone post: fill it again and publish that same item.
      const id = encodeURIComponent(taken.id)
      await wf<unknown>(token, `/collections/${collectionId}/items/${id}`, { method: "PATCH", body })
      try {
        await wf<unknown>(token, `/collections/${collectionId}/items/publish`, { method: "POST", body: { itemIds: [taken.id] } })
      } catch (e) {
        if (!(e instanceof Error && /not published/i.test(e.message))) throw e
        staged = true
      }
      const base = conn.siteUrl.replace(/\/+$/, "")
      const notes = [staged ? STAGED_NOTE : "", input.kind === "page" ? PAGE_NOTE : ""].filter(Boolean)
      return { id: staged ? `staged:${taken.id}` : taken.id, url: `${base}/${f.collectionSlug}/${slug}`, ...(notes.length ? { note: notes.join(" ") } : {}) }
    }
    if (reuse === "rename") fieldData[f.slug] = `${slug.slice(0, 72)}-${Date.now().toString(36).slice(-5)}`
    try {
      try {
        item = await wf<WfItem>(token, `/collections/${collectionId}/items/live`, { method: "POST", body })
      } catch (e) {
        // A text field over the owner's character limit that the field list didn't report:
        // shorten every text value to the limit Webflow names and try once more.
        const max = tooLongLimit((e as { detail?: string }).detail)
        if (!max) throw e
        for (const [k, v] of Object.entries(fieldData)) if (k !== f.slug && k !== f.body && typeof v === "string") fieldData[k] = fitText(v, max)
        item = await wf<WfItem>(token, `/collections/${collectionId}/items/live`, { method: "POST", body })
      }
    } catch (e) {
      // A site that has never been published can't take live items (409 "The site is not
      // published"). Save it to the CMS instead; it goes live with the owner's next site publish.
      if (!(e instanceof Error && /not published/i.test(e.message))) throw e
      item = await wf<WfItem>(token, `/collections/${collectionId}/items`, { method: "POST", body })
      staged = true
    }
    const finalSlug = item.fieldData?.slug || slug
    const base = conn.siteUrl.replace(/\/+$/, "")
    const notes = [staged ? STAGED_NOTE : "", input.kind === "page" ? PAGE_NOTE : ""].filter(Boolean)
    return {
      id: staged ? `staged:${item.id}` : item.id,
      url: `${base}/${f.collectionSlug}/${finalSlug}`,
      ...(notes.length ? { note: notes.join(" ") } : {}),
    }
  },

  /** Unpublish the live item; Webflow keeps it as a draft (isDraft: true). Never deletes. */
  async undo(conn: SiteConnection, id: string): Promise<void> {
    const token = accessToken(conn)
    const meta = /^meta:([^:]+):([A-Za-z0-9_-]*)$/.exec(id)
    if (meta) {
      // A page-title change: put back the SEO title/description that were there before.
      const prev = JSON.parse(Buffer.from(meta[2], "base64url").toString("utf8")) as { title?: string | null; description?: string | null }
      await wf<unknown>(token, `/pages/${encodeURIComponent(meta[1])}`, { method: "PUT", body: { seo: { ...(prev.title ? { title: prev.title } : {}), description: prev.description ?? "" } } })
      return
    }
    const staged = /^staged:(.+)$/.exec(id)
    if (staged) {
      // Never went live: turn it back into a draft so the next site publish skips it.
      await wf<unknown>(token, `/collections/${conn.config.collectionId}/items/${encodeURIComponent(staged[1])}`, { method: "PATCH", body: { isDraft: true } })
      return
    }
    await wf<unknown>(token, `/collections/${conn.config.collectionId}/items/${encodeURIComponent(id)}/live`, { method: "DELETE" })
  },

  /** Refresh a blog post in place: same item, same slug; the old name/body/summary ride along for Undo. */
  async update(conn: SiteConnection, input: UpdateInput): Promise<UpdateResult> {
    const token = accessToken(conn)
    const f = fieldsOf(conn)
    const collectionId = conn.config.collectionId
    const slug = webflowItemSlug(input.url, f.collectionSlug)
    if (!slug) throw new Error(`Webflow only lets apps change CMS items, and ${input.url} isn’t in your /${f.collectionSlug}/ collection.`)
    const item = await findItemBySlug(token, collectionId, slug)
    if (!item) throw new Error(`I couldn’t find the Webflow item for /${f.collectionSlug}/${slug}.`)
    const fd = item.fieldData ?? {}
    const prev: ContentSnapshot = {
      title: String(fd[f.name] ?? ""),
      html: String(fd[f.body] ?? ""),
      excerpt: f.excerpt ? (fd[f.excerpt] == null ? null : String(fd[f.excerpt])) : null,
    }
    const fieldData: Record<string, unknown> = { [f.name]: input.title, [f.body]: input.html }
    if (f.excerpt && input.excerpt) fieldData[f.excerpt] = input.excerpt.slice(0, 256)
    const staged = await patchItem(token, collectionId, item.id, fieldData)
    return { id: `update:${item.id}`, url: input.url, prev, ...(staged ? { note: STAGED_NOTE } : {}) }
  },

  async restore(conn: SiteConnection, id: string, prev: ContentSnapshot): Promise<void> {
    const itemId = id.replace(/^update:/, "")
    const f = fieldsOf(conn)
    const fieldData: Record<string, unknown> = { [f.name]: prev.title, [f.body]: prev.html ?? "" }
    if (f.excerpt && prev.excerpt != null) fieldData[f.excerpt] = prev.excerpt
    await patchItem(accessToken(conn), conn.config.collectionId, itemId, fieldData)
  },

  async updateMeta(conn: SiteConnection, input: MetaInput): Promise<PublishResult> {
    const token = accessToken(conn)
    const pages: WfPage[] = []
    for (let offset = 0; offset < 1000; offset += 100) {
      const r = await wf<{ pages?: WfPage[]; pagination?: { total?: number } }>(token, `/sites/${conn.config.siteId}/pages?limit=100&offset=${offset}`)
      pages.push(...(r.pages ?? []))
      if (!r.pages?.length || pages.length >= (r.pagination?.total ?? 0)) break
    }
    const pageId = findPageId(pages, input.url)
    if (!pageId) throw new Error(`We couldn’t find a Webflow page for ${input.url}. Blog posts and other CMS pages get their SEO from the collection template in Webflow.`)
    const before = await wf<{ seo?: { title?: string | null; description?: string | null } }>(token, `/pages/${pageId}`)
    const packed = Buffer.from(JSON.stringify({ title: before.seo?.title ?? null, description: before.seo?.description ?? null })).toString("base64url")
    await wf<unknown>(token, `/pages/${pageId}`, {
      method: "PUT",
      body: { seo: { title: input.title, description: input.description } },
    })
    // Page settings are staged changes. Publishing the whole site would also push any unfinished
    // Designer work (and needs sites:write), so we leave that to the owner.
    return {
      id: `meta:${pageId}:${packed}`, // "meta:" so undo() restores the old title instead of unpublishing a CMS item
      url: input.url,
      note: "Saved in Webflow. It’ll show on your live site the next time you hit Publish in Webflow.",
    }
  },
}

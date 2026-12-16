// The Wix App Market app, as Wix works in 2026 (docs read 2026-12-02, list in docs/wix-app-market-submission.md):
//   - No OAuth code exchange. Wix runs the install and the consent screen itself; an install is an
//     "app instance" with a permanent instanceId, and the server gets API tokens with
//     client credentials + that instanceId (lib/connector/wix.ts wixExchange).
//   - Wix tells us WHICH instance through signed data only: the `instance` query parameter on the
//     dashboard page iframe, `signedInstance` on the external install redirect, and JWT webhooks.
//   - Money goes through the Wix Billing System: plans live in the app dashboard, Wix hosts the
//     pricing page, and Get App Instance says what the site pays for.
// Everything in this file is pure (no database, no network), so scripts/test-wix-install.ts covers it.
import { createHmac, createPublicKey, randomUUID, timingSafeEqual, verify as cryptoVerify } from "node:crypto"
import { encryptSecret, decryptSecret } from "@/lib/checks/bing-webmaster"
import { wixVerifyInstance } from "@/lib/connector/wix"
import type { SiteConnection } from "@/lib/connector/types"

export const WIX_NONCE_COOKIE = "alphaa_wix_install"
export const WIX_PENDING_COOKIE = "alphaa_wix_pending"
const STATE_TTL_MS = 60 * 60 * 1000
const PENDING_TTL_MS = 60 * 60 * 1000
const LINK_TTL_MS = 30 * 60 * 1000
/** Wix's review rule: a signed instance older than a day is refused and the page asks for a refresh. */
export const INSTANCE_MAX_AGE_MS = 24 * 60 * 60 * 1000

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isInstanceId = (s: unknown): s is string => typeof s === "string" && UUID.test(s)

const appSecret = () => process.env.WIX_APP_SECRET || ""
const signKey = () => process.env.WIX_APP_SECRET || process.env.CRON_SECRET || ""
const sign = (body: string, key: string) => createHmac("sha256", key).update(body).digest("base64url")
function sameSig(body: string, sig: string, key: string): boolean {
  const want = Buffer.from(sign(body, key))
  const got = Buffer.from(sig)
  return want.length === got.length && timingSafeEqual(want, got)
}

// ---------------------------------------------------------------------------
// The signed `instance` Wix puts on the dashboard page URL (and `signedInstance` after an install)

export type WixInstance = {
  instanceId: string
  /** The Wix user looking at the page (owner or a site collaborator). Null for an anonymous visitor. */
  uid: string | null
  /** True when that user owns the site. Plan and billing are shown to the owner only. */
  owner: boolean
  /** The paid plan's id when the site has one (may lag a purchase by a page load; the API read is the truth). */
  vendorProductId: string | null
  /** Set when this site was duplicated from a site that already had the app. */
  originInstanceId: string | null
  signedAt: number | null
}

export type InstanceCheck = { ok: true; instance: WixInstance } | { ok: false; why: "missing" | "forged" | "expired" | "anonymous" }

/**
 * Verify and read the signed instance. `fresh: false` skips the one-day age rule (the install
 * redirect, where the signature alone is the proof and Wix signed it seconds ago anyway).
 */
export function readWixInstance(signed: string | null | undefined, o: { secret?: string; now?: number; maxAgeMs?: number; allowAnonymous?: boolean } = {}): InstanceCheck {
  if (!signed) return { ok: false, why: "missing" }
  const data = wixVerifyInstance(signed, o.secret ?? appSecret())
  if (!data || !isInstanceId(data.instanceId)) return { ok: false, why: "forged" }
  const signedAt = typeof data.signDate === "string" ? Date.parse(data.signDate) : NaN
  const maxAge = o.maxAgeMs ?? INSTANCE_MAX_AGE_MS
  const now = o.now ?? Date.now()
  // No readable date = can't prove it is recent. A date in the future (beyond clock drift) is refused too.
  if (!Number.isFinite(signedAt) || now - signedAt > maxAge || signedAt - now > 10 * 60 * 1000) return { ok: false, why: "expired" }
  const uid = typeof data.uid === "string" && data.uid ? data.uid : null
  // Wix's warning: a dashboard request that carries `aid` (anonymous) and no user is not a site owner or collaborator.
  if (!uid && !o.allowAnonymous) return { ok: false, why: "anonymous" }
  const siteOwnerId = typeof data.siteOwnerId === "string" ? data.siteOwnerId : null
  return {
    ok: true,
    instance: {
      instanceId: data.instanceId,
      uid,
      owner: !!uid && (uid === siteOwnerId || data.permissions === "OWNER"),
      vendorProductId: typeof data.vendorProductId === "string" && data.vendorProductId ? data.vendorProductId : null,
      originInstanceId: isInstanceId(data.originInstanceId) ? data.originInstanceId : null,
      signedAt,
    },
  }
}

// ---------------------------------------------------------------------------
// Install started from Alphaa ("Connect Wix"): a signed state, bound to the browser by a nonce cookie

export type WixState = { nonce: string; uid: string | null; exp: number }

/** `uid` = the Alphaa website row the owner was on when they pressed Connect (null = signed out). */
export function signWixState(o: { uid: string | null; now?: number; nonce?: string }, key = signKey()): { state: string; nonce: string } {
  const nonce = o.nonce ?? randomUUID()
  const body = Buffer.from(JSON.stringify({ nonce, uid: o.uid, exp: (o.now ?? Date.now()) + STATE_TTL_MS } satisfies WixState)).toString("base64url")
  return { state: `${body}.${sign(body, key)}`, nonce }
}

/** The state Wix handed back, only if we signed it, it hasn't expired, and this browser started it. */
export function readWixState(raw: string | null | undefined, cookieNonce: string | null | undefined, o: { now?: number; key?: string } = {}): WixState | null {
  const key = o.key ?? signKey()
  const [body, sig] = (raw ?? "").split(".")
  if (!key || !body || !sig || !sameSig(body, sig, key)) return null
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as WixState
    if (typeof s.nonce !== "string" || typeof s.exp !== "number" || s.exp < (o.now ?? Date.now())) return null
    if (!cookieNonce || cookieNonce !== s.nonce) return null
    return { nonce: s.nonce, uid: typeof s.uid === "string" ? s.uid : null, exp: s.exp }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// "Finish setting up" on the Wix dashboard page: a short-lived signed link that carries the instance
// into a new tab (the iframe has no Alphaa session: third-party cookies are blocked there).

export type WixLink = { instanceId: string; wixUid: string | null; exp: number }

export function signWixLink(o: { instanceId: string; wixUid?: string | null; now?: number }, key = signKey()): string {
  const body = Buffer.from(JSON.stringify({ instanceId: o.instanceId, wixUid: o.wixUid ?? null, exp: (o.now ?? Date.now()) + LINK_TTL_MS } satisfies WixLink)).toString("base64url")
  return `${body}.${sign(`link.${body}`, key)}`
}

export function readWixLink(raw: string | null | undefined, o: { now?: number; key?: string } = {}): WixLink | null {
  const key = o.key ?? signKey()
  const [body, sig] = (raw ?? "").split(".")
  if (!key || !body || !sig || !sameSig(`link.${body}`, sig, key)) return null
  try {
    const l = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as WixLink
    if (!isInstanceId(l.instanceId) || typeof l.exp !== "number" || l.exp < (o.now ?? Date.now())) return null
    return { instanceId: l.instanceId, wixUid: typeof l.wixUid === "string" ? l.wixUid : null, exp: l.exp }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// The verified install, parked (encrypted) in the owner's own browser while they sign up or sign in.
// It holds no token: Wix tokens are made from the instanceId on the server when needed.

export type WixPending = {
  instanceId: string
  /** The Alphaa website row the install was started for (our own Connect button), if any. */
  uid: string | null
  /** True when the owner started this from inside Alphaa in this browser (state + nonce checked): no second question needed. */
  confirmed: boolean
  /** What to call the Wix site on the confirm screen. */
  label: string | null
}

export const sealWixPending = (p: WixPending, now = Date.now()) => encryptSecret(JSON.stringify({ ...p, exp: now + PENDING_TTL_MS }))

export function openWixPending(raw: string | null | undefined, now = Date.now()): WixPending | null {
  if (!raw) return null
  try {
    const p = JSON.parse(decryptSecret(raw)) as Partial<WixPending> & { exp?: number }
    if (!isInstanceId(p.instanceId) || !p.exp || p.exp < now) return null
    return { instanceId: p.instanceId, uid: typeof p.uid === "string" ? p.uid : null, confirmed: p.confirmed === true, label: typeof p.label === "string" ? p.label.slice(0, 120) : null }
  } catch {
    return null
  }
}

/** Path "/" so the confirm page (/wix/connect) and the API routes both see it. Lax: a cross-site POST never carries it. */
export const wixCookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge })

// ---------------------------------------------------------------------------
// Wix links

export const wixAppId = () => process.env.WIX_APP_ID?.trim() || ""

/** Wix's own pricing + checkout page for this install (Wix Billing). Every upgrade button opens this in a new tab. */
export const wixUpgradeUrl = (instanceId: string, appId = wixAppId()) => `https://www.wix.com/apps/upgrade/${encodeURIComponent(appId)}?appInstanceId=${encodeURIComponent(instanceId)}`

/** The app's dashboard page inside the owner's Wix site. */
export const wixDashboardUrl = (instanceId: string, appId = wixAppId()) => `https://www.wix.com/my-account/app/${encodeURIComponent(appId)}/${encodeURIComponent(instanceId)}`

/** Where a Wix site owner adds Alphaa. Never ask anyone to paste an instance id: the install starts on Wix's side. */
export const WIX_LISTING_URL = process.env.NEXT_PUBLIC_WIX_LISTING_URL || "https://www.wix.com/app-market/alphaa"

// ---------------------------------------------------------------------------
// Billing: which Alphaa plan a Wix package pays for

export type StorePlan = "starter" | "pro" | "growth"
/** Same shape as ShopifyPlanNow, so the Plan & billing and Plans pages show either store's plan. */
export type WixPlanNow = { name: string; alphaaPlan: StorePlan; amount: number | null; currency: string | null; interval: "month" | "year" | null; renewsAt: string | null }

export type WixBilling = { packageName?: string; billingCycle?: string; expirationDate?: string; autoRenewing?: boolean; timeStamp?: string }
export type WixInstanceInfo = {
  instance?: { instanceId?: string; isFree?: boolean; billing?: WixBilling; originInstanceId?: string; appVersion?: string }
  site?: { url?: string; siteDisplayName?: string; installedWixApps?: string[]; paymentCurrency?: string; ownerInfo?: { email?: string } }
}

/** Optional map of Wix plan ids to Alphaa plans, for when the plan ids are opaque: WIX_PLAN_IDS={"<id>":"pro",…}. */
function planIdMap(raw = process.env.WIX_PLAN_IDS): Record<string, StorePlan> {
  if (!raw) return {}
  try {
    const m = JSON.parse(raw) as Record<string, string>
    const out: Record<string, StorePlan> = {}
    for (const [k, v] of Object.entries(m)) if (v === "starter" || v === "pro" || v === "growth") out[k.toLowerCase()] = v
    return out
  } catch {
    return {}
  }
}

/**
 * Wix reports the paid package by its plan id (`billing.packageName` / `vendorProductId`). The env
 * map wins, then the name ("growth" before "pro"). Unknown = starter, so an unrecognised package
 * never grants more than the cheapest plan.
 */
export function wixPlanFor(packageName: string | null | undefined, map: Record<string, StorePlan> = planIdMap()): StorePlan {
  const name = (packageName ?? "").trim().toLowerCase()
  if (map[name]) return map[name]
  if (/growth/.test(name)) return "growth"
  if (/(^|[^a-z])pro([^a-z]|$)|premium/.test(name)) return "pro"
  return "starter"
}

/** Is this install paying (a free trial counts: Wix reports it as paid)? */
export const wixIsPaid = (info: WixInstanceInfo | null | undefined): boolean => !!info?.instance && info.instance.isFree === false && !!info.instance.billing?.packageName

/** Wix Blog's app definition id (UNCONFIRMED against a live site: check once in the Dev Center / first install). */
export const WIX_BLOG_APP_ID = "14bcded7-0066-7c35-14d7-466cb3f09103"

/**
 * Is Wix Blog on this site? Wix's Get App Instance lists the site's apps in `site.installedWixApps`.
 * Returns false only when that list is there, holds app ids, and Blog is not among them: an empty or
 * unreadable list says nothing, so a site is never wrongly told it lacks the Blog.
 */
export function wixBlogMissing(info: WixInstanceInfo | null | undefined): boolean {
  const apps = info?.site?.installedWixApps
  if (!Array.isArray(apps) || apps.length === 0) return false
  const ids = apps.map((a) => String(typeof a === "string" ? a : (a as { appDefId?: string })?.appDefId ?? "").toLowerCase())
  if (!ids.every((a) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(a))) return false
  return !ids.includes(WIX_BLOG_APP_ID)
}

const NAME: Record<StorePlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth" }

/** What Wix says this site pays for now, or null when it pays for nothing. Wix's API carries no price or currency, so none is shown (Wix's own page has them). */
export function wixPlanNow(info: WixInstanceInfo | null | undefined, map?: Record<string, StorePlan>): WixPlanNow | null {
  if (!wixIsPaid(info)) return null
  const b = info!.instance!.billing!
  const alphaaPlan = wixPlanFor(b.packageName, map)
  const interval = b.billingCycle === "YEARLY" ? "year" : b.billingCycle === "MONTHLY" ? "month" : null
  return {
    name: NAME[alphaaPlan],
    alphaaPlan,
    amount: null,
    currency: null,
    interval,
    renewsAt: b.autoRenewing !== false && b.expirationDate ? b.expirationDate : null,
  }
}

// ---------------------------------------------------------------------------
// Webhooks: the body is a JWT signed with the app's key pair (RS256); we hold the public key

export type WixEvent = { eventType: string; instanceId: string; data: Record<string, unknown> }

/** WIX_PUBLIC_KEY as pasted from the app dashboard: with real line breaks, with "\n", or bare base64. */
export function wixPublicKeyPem(raw = process.env.WIX_PUBLIC_KEY ?? ""): string {
  const k = raw.replace(/\\n/g, "\n").replace(/^["']|["']$/g, "").trim()
  if (!k) return ""
  if (k.includes("BEGIN")) return k
  return `-----BEGIN PUBLIC KEY-----\n${(k.replace(/\s+/g, "").match(/.{1,64}/g) ?? []).join("\n")}\n-----END PUBLIC KEY-----`
}

const parseMaybe = (v: unknown): unknown => {
  if (typeof v !== "string") return v
  try {
    return JSON.parse(v)
  } catch {
    return v
  }
}

/**
 * Verify a Wix webhook body and unwrap it. Wix nests JSON strings: jwt.data → { eventType,
 * instanceId, data: "<json>" }. Returns null for anything unsigned, signed by another key, with
 * another algorithm, or expired.
 */
export function verifyWixWebhook(body: string, o: { publicKey?: string; now?: number } = {}): WixEvent | null {
  const pem = o.publicKey ?? wixPublicKeyPem()
  const parts = (body ?? "").trim().split(".")
  if (!pem || parts.length !== 3) return null
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as { alg?: string }
    if (header.alg !== "RS256") return null // never "none", never an HMAC with the public key as the secret
    const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey(pem), Buffer.from(parts[2], "base64url"))
    if (!ok) return null
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { data?: unknown; exp?: number }
    if (typeof payload.exp === "number" && payload.exp * 1000 < (o.now ?? Date.now())) return null
    const event = parseMaybe(payload.data) as { eventType?: unknown; instanceId?: unknown; data?: unknown } | null
    if (!event || typeof event !== "object" || typeof event.eventType !== "string" || !isInstanceId(event.instanceId)) return null
    const data = parseMaybe(event.data)
    return { eventType: event.eventType, instanceId: event.instanceId, data: data && typeof data === "object" ? (data as Record<string, unknown>) : {} }
  } catch {
    return null
  }
}

export type WixEventKind = "installed" | "removed" | "plan"

/**
 * What an app-instance event means for us. Names seen in Wix's reference: AppInstalled, AppRemoved,
 * PaidPlanPurchased, PaidPlanChanged, PaidPlanAutoRenewalCancelled, PlanConvertedToPaid,
 * PlanReactivated, PlanTransferred (matched loosely: "app_instance_installed" reads the same).
 */
export function wixEventKind(eventType: string): WixEventKind | null {
  const t = eventType.toLowerCase().replace(/[^a-z]/g, "")
  if (/(removed|uninstalled)$/.test(t) && t.includes("app")) return "removed"
  if (t.includes("installed") && t.includes("app")) return "installed"
  if (t.includes("plan")) return "plan"
  return null
}

// ---------------------------------------------------------------------------
// App removed: what is forgotten and what is kept

type SettingsLike = { site?: SiteConnection; wixInstance?: string }

/**
 * The owner removed Alphaa from their Wix site. The connection for THAT instance goes (nothing can
 * be published there any more). The account, its drafts and its history stay, and so does
 * `wixInstance`: Wix keeps the same instanceId across a reinstall, so adding the app again lands on
 * the same website. Another platform's connection, or another Wix site's, is not touched.
 */
export function afterWixRemoved<T extends SettingsLike>(settings: T, instanceId: string): { next: T; dropped: boolean } {
  const site = settings.site
  if (site?.platform !== "wix" || site.config?.instanceId !== instanceId) return { next: settings, dropped: false }
  const { site: _gone, ...rest } = settings
  void _gone
  return { next: { ...rest, wixInstance: settings.wixInstance ?? instanceId } as T, dropped: true }
}

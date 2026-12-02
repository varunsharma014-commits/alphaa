// The Shopify install, in the order the App Store requires (rules 2.3.2 / 2.3.4): OAuth FIRST,
// straight from the install click, and only then sign-in or sign-up.
//   /start    → signs a state, sets its nonce in a cookie, sends the merchant to Shopify's grant screen
//   /callback → checks hmac + state + nonce, exchanges the code. Signed in: attach now.
//               Signed out: park the token in an encrypted cookie and go to /signup
//   /finish   → after sign-up / sign-in: attach the parked token to the login
// attachShopify() is the one place a store is connected and its Shopify plan is read.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { clerkClient } from "@clerk/nextjs/server"
import { db } from "@/lib/db"
import { saveAgentSettings, getAgentSettings } from "@/lib/agent/settings"
import { encryptSecret, decryptSecret } from "@/lib/checks/bing-webmaster"
import { isShopDomain, persistShopifyTokens, shopifyActiveSubscriptions, shopifyProfile, shopifySetup } from "@/lib/connector/shopify"
import { applyShopifySubscriptions, shopifyPricingUrl } from "@/lib/connector/shopify-billing"
import { noteCopied } from "@/lib/connector/shopify-redact-rules"
import { hasPaidPlan } from "@/lib/billing"
import { startPayoff } from "@/lib/agent/payoff"
import { track } from "@/lib/track"

export const SHOPIFY_NONCE_COOKIE = "alphaa_shopify_oauth"
export const SHOPIFY_PENDING_COOKIE = "alphaa_shopify_pending"
const STATE_TTL_MS = 60 * 60 * 1000
const PENDING_TTL_MS = 60 * 60 * 1000

export type ShopifyState = { shop: string; nonce: string; uid: string | null; exp: number }
type Tokens = { accessToken: string; refreshToken?: string; expiresAt?: string }

const secret = () => process.env.SHOPIFY_API_SECRET || process.env.CRON_SECRET || ""
const sign = (body: string, key = secret()) => createHmac("sha256", key).update(body).digest("base64url")

/** A signed state for one install: which store, which Alphaa website (null = not signed in yet). */
export function signShopifyState(o: { shop: string; uid: string | null; now?: number; nonce?: string }, key = secret()): { state: string; nonce: string } {
  const nonce = o.nonce ?? randomUUID()
  const body = Buffer.from(JSON.stringify({ shop: o.shop, nonce, uid: o.uid, exp: (o.now ?? Date.now()) + STATE_TTL_MS } satisfies ShopifyState)).toString("base64url")
  return { state: `${body}.${sign(body, key)}`, nonce }
}

/** The state Shopify sent back, only if we signed it, it hasn't expired, and this browser started it. */
export function readShopifyState(raw: string | null | undefined, cookieNonce: string | null | undefined, o: { now?: number; key?: string } = {}): ShopifyState | null {
  const key = o.key ?? secret()
  const [body, sig] = (raw ?? "").split(".")
  if (!key || !body || !sig) return null
  const want = Buffer.from(sign(body, key))
  const got = Buffer.from(sig)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as ShopifyState
    if (!isShopDomain(s.shop) || typeof s.nonce !== "string" || typeof s.exp !== "number") return null
    if (s.exp < (o.now ?? Date.now())) return null
    if (!cookieNonce || cookieNonce !== s.nonce) return null
    return { shop: s.shop, nonce: s.nonce, uid: typeof s.uid === "string" ? s.uid : null, exp: s.exp }
  } catch {
    return null
  }
}

/** The exchanged token, parked (encrypted) in the merchant's own browser until they have a login. */
export const sealShopifyPending = (shop: string, tokens: Tokens, now = Date.now()) => encryptSecret(JSON.stringify({ shop, tokens, exp: now + PENDING_TTL_MS }))

export function openShopifyPending(raw: string | null | undefined, now = Date.now()): { shop: string; tokens: Tokens } | null {
  if (!raw) return null
  try {
    const p = JSON.parse(decryptSecret(raw)) as { shop?: string; tokens?: Tokens; exp?: number }
    if (!isShopDomain(p.shop) || !p.tokens?.accessToken || !p.exp || p.exp < now) return null
    return { shop: p.shop, tokens: p.tokens }
  } catch {
    return null
  }
}

export const cookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/api/connect/shopify", maxAge })

/**
 * The account row for a signed-in login. A brand-new sign-up can arrive here before the Clerk
 * webhook has created its row; without this the merchant was bounced to /login, then the
 * dashboard, then the generic (Stripe) onboarding: App Store rules 1.2.1 and 2.3.3.
 */
export async function ensureRow(clerkId: string) {
  const found = await db.user.findUnique({ where: { clerkId } })
  if (found) return found
  try {
    const cu = await (await clerkClient()).users.getUser(clerkId)
    const email = cu.emailAddresses[0]?.emailAddress ?? ""
    const fullName = [cu.firstName, cu.lastName].filter(Boolean).join(" ") || null
    return await db.user.create({ data: { clerkId, email, fullName, subscriptionStatus: "none" } })
  } catch {
    return db.user.findUnique({ where: { clerkId } }) // the webhook won the race
  }
}

type AttachUser = NonNullable<Awaited<ReturnType<typeof ensureRow>>>
export type AttachResult = { ok: true; to: "pricing"; url: string } | { ok: true; to: "app"; first: boolean } | { ok: false; error: string }

/** Connect `shop` to this account row and read its Shopify plan. */
export async function attachShopify(user: AttachUser, shop: string, tokens: Tokens): Promise<AttachResult> {
  // First thing: this row belongs to a Shopify store, whatever happens next. A store that fails
  // setup (or is uninstalled later) must still be sent to Shopify's plan page, never to Stripe.
  const settings = await getAgentSettings(user.id)
  const already = settings.site?.platform === "shopify" && settings.site.config?.shop === shop
  await saveAgentSettings(user.id, { shopifyShop: shop })
  if (!user.websiteUrl) await db.user.update({ where: { id: user.id }, data: { websiteUrl: shop } })

  const setup = await shopifySetup(shop, tokens.accessToken)
  if ("error" in setup) return { ok: false, error: setup.error }

  // One website per account: connecting Shopify replaces any WordPress connection.
  await saveAgentSettings(user.id, {
    wp: undefined,
    site: { platform: "shopify", siteUrl: setup.siteUrl, label: shop, tokenEnc: encryptSecret(JSON.stringify(tokens)), config: setup.config, connectedAt: already ? settings.site?.connectedAt ?? new Date().toISOString() : new Date().toISOString() },
  })
  // Shopify's new tokens replace the old ones: other accounts connected to this store (and the
  // webhooks, which read whichever row they find) must not keep a dead refresh token.
  const savedSite = (await getAgentSettings(user.id)).site
  if (savedSite?.tokenEnc) await persistShopifyTokens(shop, savedSite.tokenEnc).catch((e) => console.error("[shopify attach] token share", e instanceof Error ? e.message : e))
  // Merchants arriving from the Shopify App Store skip the agent setup, so fill the website and
  // name from the store when the profile has none (stored without protocol).
  const storeHost = setup.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
  const blankSite = !user.websiteUrl || user.websiteUrl === shop
  // Everything copied from the store is noted, so shop/redact can erase exactly that later.
  const copied: { websiteUrl?: string; businessName?: string; city?: string; businessType?: string } = {}
  if (blankSite || !user.businessName?.trim()) {
    if (blankSite) copied.websiteUrl = storeHost
    if (!user.businessName?.trim() && blankSite) copied.businessName = setup.name
    await db.user.update({ where: { id: user.id }, data: copied })
  }
  if (!user.city || !user.businessType) {
    const p = await shopifyProfile(shop, tokens.accessToken)
    const data = { ...(!user.city && p.city ? { city: p.city } : {}), ...(!user.businessType && p.description ? { businessType: p.description.slice(0, 120) } : {}) }
    if (Object.keys(data).length) await db.user.update({ where: { id: user.id }, data })
    Object.assign(copied, data)
  }
  const note = noteCopied(shop, settings.shopifyCopied, copied)
  if (note && Object.keys(copied).length) await saveAgentSettings(user.id, { shopifyCopied: note })
  // "Open app" from the Shopify admin runs this again: only a NEW connection is an event.
  if (!already) {
    await db.mockActivity.create({ data: { userId: user.id, type: "site_connected", title: `Connected to ${shop} (Shopify)`, metadata: { siteUrl: setup.siteUrl, platform: "shopify", shop } } })
  }

  // Billing (Shopify App Pricing): an active plan on this shop makes the account paid. No plan →
  // Shopify's hosted plan page (comped review logins too, so the review sees the merchant path).
  let subs: Awaited<ReturnType<typeof shopifyActiveSubscriptions>> | null = null
  try {
    subs = await shopifyActiveSubscriptions(shop, tokens.accessToken)
  } catch (e) {
    console.error("[shopify attach] billing check", e instanceof Error ? e.message : e) // don't block the connection on it
  }
  if (subs) {
    const paidViaShopify = await applyShopifySubscriptions(user, shop, subs)
    const fresh = paidViaShopify ? null : await db.user.findUnique({ where: { id: user.id } })
    if (fresh && !hasPaidPlan(fresh)) return { ok: true, to: "pricing", url: shopifyPricingUrl(shop) }
  }
  if (!user.onboardingCompleted) {
    const now = await db.user.findUnique({ where: { id: user.id }, select: { subscriptionStatus: true, stripeSubscriptionId: true } })
    if (now && hasPaidPlan(now)) await db.user.update({ where: { id: user.id }, data: { onboardingCompleted: true } })
  }
  if (!already) {
    await startPayoff(user.id, ["site"]).catch(() => null)
    void track(user.id, "connected", { what: ["site"], platform: "shopify" })
  }
  return { ok: true, to: "app", first: !already }
}

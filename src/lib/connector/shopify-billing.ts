// Shopify Managed Pricing: merchants who install from the Shopify App Store pay for Alphaa's
// plans (Starter / Pro / Growth) through Shopify, not Stripe. The plan lives in the Partner Dashboard and Shopify
// hosts the plan-selection page; we only read the result (currentAppInstallation.activeSubscriptions)
// and the app_subscriptions/update webhook.
//
// Paid state is stored without a schema change: User.stripeSubscriptionId = "shopify:<shop>",
// subscriptionStatus "active", plan starter|pro|growth from the Shopify plan's name or price
// (shopifyPlanFor; see lib/billing.ts for why the marker can't clash with Stripe).
//
// Test charges (`test: true`) count as paid: Shopify only issues them on development stores.
import { db } from "@/lib/db"
import { LEGACY_PLAN_PRICES, PLAN_PRICES } from "@/lib/constants"
import { isComped } from "@/lib/billing"
import { getAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { hasStripePlan, shopifyBilledShop, shopifySubMarker } from "@/lib/billing"
import { isShopDomain, shopifyActiveSubscriptionsFor, type ShopifyAppSubscription } from "@/lib/connector/shopify"

/** The app's handle in the Shopify admin URL (Partner Dashboard → app → handle). */
export const shopifyAppHandle = () => process.env.SHOPIFY_APP_HANDLE?.trim() || "alphaa-ai-agent" // = handle in shopify-app/shopify.app.toml

/** Shopify-hosted plan picker for this shop (Managed Pricing). Also where merchants change/cancel. */
export function shopifyPricingUrl(shop: string): string {
  const store = shop.replace(/\.myshopify\.com$/, "")
  return `https://admin.shopify.com/store/${encodeURIComponent(store)}/charges/${encodeURIComponent(shopifyAppHandle())}/pricing_plans`
}

/**
 * Where a store that removed the app adds it back: Shopify's own install step for that store.
 * The plan page above answers "There's no page at this address" while the app is not installed.
 * Null when the app's client id isn't set here.
 */
export function shopifyInstallUrl(shop: string): string | null {
  const id = process.env.SHOPIFY_API_KEY?.trim()
  if (!id) return null
  const store = shop.replace(/\.myshopify\.com$/, "")
  return `https://admin.shopify.com/store/${encodeURIComponent(store)}/oauth/install?client_id=${encodeURIComponent(id)}`
}

/** Is the app installed on this store right now, as far as this account's connection says? */
export async function shopifyInstalledOn(userId: string, shop: string): Promise<boolean> {
  const site = (await getAgentSettings(userId)).site
  return site?.platform === "shopify" && site.config?.shop === shop
}

/**
 * The Shopify store an account belongs to: billed through it, connected to it, or set up from it
 * (website is a *.myshopify.com address, which survives an uninstall). Null for everyone else.
 * App Store rule 1.2.1: these accounts must never be offered Stripe — every charge goes through Shopify.
 */
export async function shopifyMerchantShop(user: { id: string; stripeSubscriptionId: string | null; websiteUrl: string | null }): Promise<string | null> {
  const billed = shopifyBilledShop(user)
  if (billed) return billed
  const settings = await getAgentSettings(user.id)
  const site = settings.site
  if (site?.platform === "shopify" && isShopDomain(site.config?.shop)) return site.config.shop
  // Installed from a Shopify store and not moved to another website platform since (survives an uninstall).
  if (!site && isShopDomain(settings.shopifyShop)) return settings.shopifyShop
  const host = user.websiteUrl?.replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").toLowerCase()
  return isShopDomain(host) ? host : null
}

/**
 * Does this subscription pay for Alphaa? ACTIVE is enough. With Managed Pricing, Shopify only
 * makes test charges on development stores (which can't take real orders), so a test charge is
 * a store that can't be a real customer: App Store reviewers and partners. Refusing them sent a
 * fresh reviewer signup round the plan page forever.
 */
export function subscriptionCountsAsPaid(sub: ShopifyAppSubscription, _email?: string): boolean {
  return sub.status === "ACTIVE" && !isFreeShopifySub(sub)
}

/**
 * A Shopify plan named "Free" (owner decision 2026-12-24: a free plan on every listing). It pays for
 * nothing: the account opens on the free plan (lib/plan-limits.ts), not on a paid one. A plan whose
 * name says Starter, Pro or Growth is never free, whatever it costs (development stores are priced 0).
 */
export function isFreeShopifySub(sub: Pick<ShopifyAppSubscription, "name">): boolean {
  const name = (sub.name ?? "").toLowerCase()
  return /\bfree\b/.test(name) && !/\b(starter|pro|growth)\b/.test(name)
}

export type ShopifyPlan = "starter" | "pro" | "growth"

/**
 * Which Alphaa plan a Shopify subscription pays for. The plan name (set in the Partner Dashboard)
 * wins: "growth" before "pro" ("Alphaa Growth", "Pro", "Pro (yearly)"). Otherwise the recurring
 * price is matched to PLAN_PRICES (EVERY_30_DAYS vs monthly; ANNUAL vs the yearly total or per-month rate),
 * then to every earlier price list (LEGACY_PLAN_PRICES: a store keeps charging what it was set to until the
 * owner changes the listing, and an old subscription is never downgraded). Default starter, so
 * an unrecognised plan never grants more than the cheapest one.
 */
export function shopifyPlanFor(sub: Pick<ShopifyAppSubscription, "name" | "lineItems">): ShopifyPlan {
  const name = (sub.name ?? "").toLowerCase()
  if (/\bgrowth\b/.test(name)) return "growth"
  if (/\bpro\b|\bfull/.test(name)) return "pro" // "Full Service" was the old name of the Pro-level plan
  if (/\bstarter\b/.test(name)) return "starter"
  for (const li of sub.lineItems ?? []) {
    const d = li.plan?.pricingDetails
    const amount = Number(d?.price?.amount)
    if (!d?.price || !Number.isFinite(amount) || amount <= 0) continue
    const annual = d.interval === "ANNUAL"
    const order: ShopifyPlan[] = ["growth", "pro", "starter"]
    // Today's prices first, then every earlier list: a store listing keeps charging the old amount
    // until the owner changes it in the Partner Dashboard.
    for (const table of [PLAN_PRICES, ...LEGACY_PLAN_PRICES]) {
      for (const plan of order) {
        const p = table[plan]
        // Exact interval only: one plan's monthly price can equal another's yearly per-month rate.
        const candidates = annual ? [p.annualTotal, p.annual * 12, p.annual] : [p.monthly]
        if (candidates.some((c) => Math.abs(c - amount) < 0.5)) return plan
      }
    }
  }
  return "starter"
}

/** The subscription the merchant is on now: the newest one Shopify lists as active. */
export function currentShopifySub<T extends Pick<ShopifyAppSubscription, "createdAt">>(subs: T[]): T | null {
  if (!subs.length) return null
  return [...subs].sort((a, b) => (Date.parse(b.createdAt ?? "") || 0) - (Date.parse(a.createdAt ?? "") || 0))[0]
}

/** What Shopify itself says the merchant is on, for the Plan & billing and Plans pages. */
export type ShopifyPlanNow = { name: string; alphaaPlan: ShopifyPlan | "free"; amount: number | null; currency: string | null; interval: "month" | "year" | null; renewsAt: string | null }

export function shopifyPlanNow(sub: ShopifyAppSubscription): ShopifyPlanNow {
  const d = (sub.lineItems ?? []).map((li) => li.plan?.pricingDetails).find((x) => x?.price)
  const amount = Number(d?.price?.amount)
  return {
    name: sub.name,
    alphaaPlan: isFreeShopifySub(sub) ? "free" : shopifyPlanFor(sub),
    amount: Number.isFinite(amount) ? amount : null,
    currency: d?.price?.currencyCode ?? null,
    interval: d?.interval === "ANNUAL" ? "year" : d?.interval === "EVERY_30_DAYS" ? "month" : null,
    renewsAt: sub.currentPeriodEnd ?? null,
  }
}

type BillingUser = { id: string; email: string; stripeSubscriptionId: string | null; subscriptionStatus: string; plan?: string | null }

/**
 * Apply what Shopify says about this shop's subscriptions to one user.
 * Returns true when the user is now paid through Shopify.
 * A live Stripe subscription is never overwritten (the merchant is already paying us there).
 */
export async function applyShopifySubscriptions(user: BillingUser, shop: string, subs: ShopifyAppSubscription[]): Promise<boolean> {
  const paid = subs.some((s) => subscriptionCountsAsPaid(s, user.email))
  const markedHere = shopifyBilledShop(user) === shop
  if (paid) {
    if (hasStripePlan(user)) return false
    // Two can be active for a moment during a plan change. The newest is what the merchant just
    // chose (App Store rule 1.2.3: a downgrade must show too, so never "the highest plan wins").
    const best = currentShopifySub(subs.filter((s) => subscriptionCountsAsPaid(s, user.email)))
    const plan = best ? shopifyPlanFor(best) : "starter"
    // `plan` undefined = caller didn't load it; keep the old "already marked" short-circuit then.
    if (markedHere && user.subscriptionStatus === "active" && (user.plan === undefined || user.plan === plan)) return true
    const name = best?.name ?? "Shopify plan"
    await db.user.update({
      where: { id: user.id },
      data: { stripeSubscriptionId: shopifySubMarker(shop), subscriptionStatus: "active", plan, trialEndsAt: null },
    })
    await db.mockActivity.create({
      data: { userId: user.id, type: "shopify_billing", title: `Plan active through Shopify (${shop})`, metadata: { shop, status: "ACTIVE", plan: name, alphaaPlan: plan } },
    })
    // Start work the moment the plan is on (lib/first-run.ts); once per brand, in the background.
    void import("@/lib/first-run").then((m) => m.startFirstRun(user.id, "shopify")).catch((e) => console.error("[shopify] first run", e instanceof Error ? e.message : e))
    // The plan just turned on: the welcome email (once per account, lib/welcome.ts). Never fails billing.
    await import("@/lib/welcome").then((m) => m.sendPlanWelcome(user.id, { plan, via: "shopify" })).catch((e) => console.error("[welcome] shopify", e instanceof Error ? e.message : e))
    return true
  }
  if (markedHere) await clearShopifyPaidUser(user.id, shop, "Shopify reports no active Agent Winnie plan")
  // The store is on the Free plan: the account opens on the free plan (no charge, Free limits).
  // Never over a live Stripe plan or a comped login.
  const onFree = subs.some((s) => s.status === "ACTIVE" && isFreeShopifySub(s))
  if (onFree && !hasStripePlan(user) && !isComped(user.email) && user.plan !== "free") {
    await db.user.update({ where: { id: user.id }, data: { plan: "free", onboardingCompleted: true } })
    await db.mockActivity.create({ data: { userId: user.id, type: "shopify_billing", title: `Free plan through Shopify (${shop})`, metadata: { shop, status: "ACTIVE", alphaaPlan: "free" } } })
  }
  return false
}

async function clearShopifyPaidUser(userId: string, shop: string, reason: string) {
  // Conditional on the marker so a Stripe checkout that landed meanwhile is left alone.
  const { count } = await db.user.updateMany({
    where: { id: userId, stripeSubscriptionId: shopifySubMarker(shop) },
    data: { stripeSubscriptionId: null, subscriptionStatus: "cancelled", plan: "none" },
  })
  if (count) {
    await db.mockActivity.create({
      data: { userId, type: "shopify_billing", title: `Shopify plan ended for ${shop} (${reason})`, metadata: { shop, status: "CANCELLED", reason } },
    })
  }
}

/** Uninstall / redact / cancelled: everyone billed through this shop loses Shopify-paid state. */
export async function clearShopifyPaid(shop: string, reason: string): Promise<number> {
  const users = await db.user.findMany({ where: { stripeSubscriptionId: shopifySubMarker(shop) }, select: { id: true } })
  for (const u of users) await clearShopifyPaidUser(u.id, shop, reason)
  return users.length
}

const ENDED = ["CANCELLED", "EXPIRED", "DECLINED", "FROZEN"]

/**
 * app_subscriptions/update: re-read the shop's subscriptions with each connected user's token
 * (the payload has no `test` flag, and on a plan change the old sub's CANCELLED can arrive after the
 * new one's ACTIVE). Without a usable token we fall back to the payload status: an ended status
 * clears; ACTIVE can't be confirmed, so it throws for Shopify to retry.
 */
export async function reconcileShopifyBilling(shop: string, payloadStatus: string): Promise<void> {
  const rows = await db.mockActivity.findMany({
    where: { type: "agent_settings", metadata: { path: ["site", "config", "shop"], equals: shop } },
  })
  const seen = new Set<string>()
  let unconfirmedActive = false
  for (const row of rows) {
    const site = ((row.metadata ?? {}) as AgentSettings).site
    if (site?.platform !== "shopify" || seen.has(row.userId)) continue
    seen.add(row.userId)
    const user = await db.user.findUnique({
      where: { id: row.userId },
      select: { id: true, email: true, stripeSubscriptionId: true, subscriptionStatus: true, plan: true },
    })
    if (!user) continue
    try {
      await applyShopifySubscriptions(user, shop, await shopifyActiveSubscriptionsFor(site))
    } catch (e) {
      console.error("[shopify billing] could not read subscriptions for", shop, e instanceof Error ? e.message : e)
      if (ENDED.includes(payloadStatus)) await clearShopifyPaidUser(user.id, shop, `Shopify status ${payloadStatus}`)
      else if (payloadStatus === "ACTIVE") unconfirmedActive = true
    }
  }
  // Billed through this shop but no longer connected to it (e.g. switched site): trust the payload.
  if (ENDED.includes(payloadStatus)) {
    const marked = await db.user.findMany({ where: { stripeSubscriptionId: shopifySubMarker(shop) }, select: { id: true } })
    for (const u of marked) if (!seen.has(u.id)) await clearShopifyPaidUser(u.id, shop, `Shopify status ${payloadStatus}`)
  }
  if (unconfirmedActive) throw new Error(`couldn't confirm the ACTIVE subscription for ${shop}`)
}

/**
 * Ask Shopify what this account's store is paying for RIGHT NOW and bring the account in step.
 * The webhook and the install callback do the same, but a merchant who changes plan on Shopify's
 * page and comes straight back must see the new plan at once (App Store rule 1.2.2 rejection,
 * 2026-12: "the app failed to reflect the correct updated pricing plan"), so the pages that show
 * the plan call this on every load and the dashboard layout calls it at most every 30 s.
 * Returns the live plan, null when Shopify lists none, undefined when it couldn't be read
 * (nothing is changed then).
 */
const lastSync = new Map<string, number>()
export async function syncShopifyPlan(user: BillingUser & { websiteUrl: string | null }, o: { maxAgeMs?: number } = {}): Promise<ShopifyPlanNow | null | undefined> {
  const site = (await getAgentSettings(user.id)).site
  if (site?.platform !== "shopify" || !isShopDomain(site.config?.shop)) return undefined
  const at = lastSync.get(user.id) ?? 0
  if (o.maxAgeMs && Date.now() - at < o.maxAgeMs) return undefined
  lastSync.set(user.id, Date.now())
  try {
    const subs = await shopifyActiveSubscriptionsFor(site)
    await applyShopifySubscriptions(user, site.config.shop, subs)
    const now = currentShopifySub(subs.filter((s) => subscriptionCountsAsPaid(s, user.email))) ?? currentShopifySub(subs.filter((s) => s.status === "ACTIVE" && isFreeShopifySub(s)))
    return now ? shopifyPlanNow(now) : null
  } catch (e) {
    console.error("[shopify billing] live plan read failed", e instanceof Error ? e.message : e)
    return undefined
  }
}

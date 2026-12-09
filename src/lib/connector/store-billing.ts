// One question for every page that shows or sells a plan: is this account billed by an app store
// (Shopify Managed Pricing or Wix Billing) instead of Stripe? Then it never sees Stripe checkout
// or our own prices, and every plan button opens that store's own plan page.
// Shopify's rules live in shopify-billing.ts, Wix's in wix-billing.ts; this only picks between them.
import { shopifyBilledShop, wixBilledInstance } from "@/lib/billing"
import { shopifyInstalledOn, shopifyInstallUrl, shopifyMerchantShop, shopifyPricingUrl, syncShopifyPlan } from "@/lib/connector/shopify-billing"
import { syncWixPlan, wixMerchantInstance } from "@/lib/connector/wix-billing"
import { wixUpgradeUrl } from "@/lib/connector/wix-app"

export type StoreKey = "shopify" | "wix"
export type StoreName = "Shopify" | "Wix"
/** `url` = the store's own plan page for this account (opens in a new tab). */
export type StoreBilling = { key: StoreKey; store: StoreName; url: string }
/** The plan the store bills right now. Wix's API carries no price, so `amount` can be null. */
export type StorePlanNow = { name: string; amount: number | null; currency: string | null; interval: "month" | "year" | null; renewsAt: string | null }

type U = { id: string; email: string; stripeSubscriptionId: string | null; subscriptionStatus: string; websiteUrl: string | null; plan?: string | null }

const shopify = (shop: string): StoreBilling => ({ key: "shopify", store: "Shopify", url: shopifyPricingUrl(shop) })
const wix = (instanceId: string): StoreBilling => ({ key: "wix", store: "Wix", url: wixUpgradeUrl(instanceId) })

/** The store that bills this account NOW (the paid marker on the row), or null. No lookups. */
export function storeBilledNow(user: { stripeSubscriptionId: string | null }): StoreBilling | null {
  const shop = shopifyBilledShop(user)
  if (shop) return shopify(shop)
  const instanceId = wixBilledInstance(user)
  return instanceId ? wix(instanceId) : null
}

/**
 * The store this account buys its plan through, paid yet or not: a Shopify store or a Wix site
 * that installed Agent Winnie from its app market. Null = Stripe (our own checkout).
 */
export async function storeMerchant(user: U): Promise<StoreBilling | null> {
  const now = storeBilledNow(user)
  if (now) return now
  const shop = await shopifyMerchantShop(user)
  if (shop) {
    // The app was removed from the store: Shopify's plan page is gone until it is added back,
    // so the door is Shopify's install step (found live 2026-12-02: the plan page was a dead end).
    const install = (await shopifyInstalledOn(user.id, shop)) ? null : shopifyInstallUrl(shop)
    return install ? { ...shopify(shop), url: install } : shopify(shop)
  }
  const instanceId = await wixMerchantInstance(user)
  return instanceId ? wix(instanceId) : null
}

/**
 * Ask the store what this account pays for right now and bring the account in step (see
 * syncShopifyPlan / syncWixPlan). The live plan, null when the store lists none, undefined when
 * no store bills this account or the store couldn't be read (nothing is changed then).
 */
export async function syncStorePlan(user: U, o: { maxAgeMs?: number } = {}): Promise<StorePlanNow | null | undefined> {
  const viaShopify = await syncShopifyPlan(user, o)
  if (viaShopify !== undefined) return viaShopify
  return syncWixPlan(user, o)
}

import Stripe from "stripe"
import { EXTRA_AD_ACCOUNT_PRICE, PLAN_PRICES } from "@/lib/constants"

// Lazy singleton — avoids initializing Stripe at module load (which would crash
// during `next build` if STRIPE_SECRET_KEY is not yet set in the environment).
let _stripe: Stripe | null = null
export function getStripe(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY environment variable is not set")
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
  }
  return _stripe
}

/** @deprecated Use getStripe() instead */
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    return getStripe()[prop as keyof Stripe]
  },
})

// Prices set 2026-12-24: Starter $29 ($290/yr), Pro $79 ($790/yr), Growth $199 ($1,990/yr, early
// access, not sold until ads open). Yearly = two months free. Checkout checks each price's amount
// against PLAN_PRICES before using it (verifiedPlanPrice below), so an old price id left
// in env is never charged. Each Agent Winnie price also carries metadata { alphaa_plan, interval } so the
// webhook can map a subscription to its plan even if the env ids change (planFromPrice).
export const STRIPE_PRICE_IDS = {
  starter: {
    monthly: process.env.STRIPE_STARTER_MONTHLY_PRICE_ID!,
    annual: process.env.STRIPE_STARTER_ANNUAL_PRICE_ID!,
  },
  pro: {
    monthly: process.env.STRIPE_PRO_MONTHLY_PRICE_ID!,
    annual: process.env.STRIPE_PRO_ANNUAL_PRICE_ID!,
  },
  growth: {
    monthly: process.env.STRIPE_GROWTH_MONTHLY_PRICE_ID!,
    annual: process.env.STRIPE_GROWTH_ANNUAL_PRICE_ID!,
  },
  // Retired from sale 2026-11-18 (never had subscribers). Kept so the webhook can still map
  // an old subscription to a plan; checkout no longer sells it.
  fullservice: {
    monthly: process.env.STRIPE_FULLSERVICE_MONTHLY_PRICE_ID!,
    annual: process.env.STRIPE_FULLSERVICE_MONTHLY_PRICE_ID!,
  },
}


type SoldPlan = "starter" | "pro" | "growth" | "fullservice"

// Growth add-on (2026-11-27): each extra ad account beyond the 2 included, $49/mo or $490/yr
// (EXTRA_AD_ACCOUNT_PRICE). Its own Stripe product "Extra ad account", prices tagged
// metadata { alphaa_addon: "extra_ad_account" } (scripts/stripe-create-prices-dec24.ts).
export const EXTRA_AD_ACCOUNT_PRICE_IDS = {
  monthly: process.env.STRIPE_EXTRA_AD_ACCOUNT_MONTHLY_PRICE_ID ?? "",
  annual: process.env.STRIPE_EXTRA_AD_ACCOUNT_ANNUAL_PRICE_ID ?? "",
}
// Usage credit packs (one-time, mode=payment; lib/credit-rules.ts CREDIT_PACKS, app/api/stripe/credits).
export const CREDIT_PRICE_IDS = {
  50: process.env.STRIPE_CREDITS_50_PRICE_ID ?? "",
  120: process.env.STRIPE_CREDITS_120_PRICE_ID ?? "",
  300: process.env.STRIPE_CREDITS_300_PRICE_ID ?? "",
}

type PriceLike = { id: string; metadata?: Record<string, string> | null; lookup_key?: string | null; product?: unknown } | null | undefined

/** Is this the "Extra ad account" add-on (env id, metadata or lookup key)? */
export function isAdAccountAddon(price: PriceLike): boolean {
  if (!price) return false
  if (price.id && (price.id === EXTRA_AD_ACCOUNT_PRICE_IDS.monthly || price.id === EXTRA_AD_ACCOUNT_PRICE_IDS.annual)) return true
  if (price.metadata?.alphaa_addon === "extra_ad_account") return true
  return !!price.lookup_key?.startsWith("alphaa_extra_ad_account")
}

type ItemLike = { price?: PriceLike; quantity?: number | null }
/** The subscription item that carries the plan (never an add-on), whatever order Stripe lists them in. */
export function planItem<T extends ItemLike>(items: T[] | undefined | null): T | undefined {
  return (items ?? []).find((i) => !isAdAccountAddon(i.price)) ?? undefined
}
/** How many extra ad accounts a subscription pays for. */
export function extraAdAccounts(items: ItemLike[] | undefined | null): number {
  return (items ?? []).filter((i) => isAdAccountAddon(i.price)).reduce((n, i) => n + (i.quantity ?? 1), 0)
}

/**
 * The plan a Stripe price sells. Env price ids first, then the price's `alphaa_plan` metadata
 * (set on every price created 2026-11-26), then the product name ("Agent Winnie Pro"). Older env ids
 * that were replaced still resolve through metadata or product name, so a renamed env var never
 * silently downgrades a paying customer to Starter.
 */
export function planFromPrice(price: { id: string; metadata?: Record<string, string> | null; product?: unknown } | null | undefined): SoldPlan {
  if (!price) return "starter"
  for (const plan of ["starter", "pro", "growth"] as const) {
    if (price.id === STRIPE_PRICE_IDS[plan].monthly || price.id === STRIPE_PRICE_IDS[plan].annual) return plan
  }
  if (price.id === STRIPE_PRICE_IDS.fullservice.monthly) return "fullservice"
  const meta = price.metadata?.alphaa_plan
  if (meta === "starter" || meta === "pro" || meta === "growth") return meta
  const name = typeof price.product === "object" && price.product && "name" in price.product ? String((price.product as { name?: string }).name ?? "") : ""
  if (/growth/i.test(name)) return "growth"
  if (/full/i.test(name)) return "fullservice"
  if (/\bpro\b/i.test(name)) return "pro"
  return "starter"
}

// ── Which Stripe price a new purchase uses (never calls Stripe to create or change anything) ────────
/** Lookup-key suffix of the prices created for the 2026-12-24 price list (scripts/stripe-create-prices-dec24.ts). */
export const PLAN_PRICE_STAMP = "2026_12_24"
/** "alphaa_pro_monthly_2026_12_24": the key a plan price carries in Stripe. */
export const planPriceLookupKey = (plan: "starter" | "pro" | "growth", annual: boolean) => `alphaa_${plan}_${annual ? "yearly" : "monthly"}_${PLAN_PRICE_STAMP}`

/** "alphaa_extra_ad_account_monthly_2026_12_24": the key the Extra ad account add-on carries in Stripe. */
export const addonPriceLookupKey = (annual: boolean) => `alphaa_extra_ad_account_${annual ? "yearly" : "monthly"}_${PLAN_PRICE_STAMP}`

type PriceCheck = { active?: boolean; currency?: string; unit_amount?: number | null; recurring?: { interval?: string | null } | null }
/** Is this Stripe price exactly what the site shows for the plan: USD, the right amount, the right interval? */
export function priceMatchesPlan(p: PriceCheck | null | undefined, plan: "starter" | "pro" | "growth", annual: boolean): boolean {
  if (!p) return false
  const want = (annual ? PLAN_PRICES[plan].annualTotal : PLAN_PRICES[plan].monthly) * 100
  return !!p.active && p.currency === "usd" && p.unit_amount === want && p.recurring?.interval === (annual ? "year" : "month")
}

const planPriceCache = new Map<string, { id: string | null; at: number }>()
/**
 * The price id to charge for a plan, or null. First the env id (STRIPE_<PLAN>_<MONTHLY|ANNUAL>_PRICE_ID),
 * then, when that one is missing or still the old price (env not updated yet), the active price carrying the
 * plan's lookup key. Only a price whose amount and interval match PLAN_PRICES is ever returned, so a
 * rollout in any order can never charge an old or wrong amount: with no matching price yet, this is null
 * and checkout says "This plan isn't available right now" (nobody is charged). A hit is remembered for the
 * life of the process; a miss for 5 minutes, so creating the price in Stripe needs no redeploy.
 */
export async function verifiedPlanPrice(plan: "starter" | "pro" | "growth", annual: boolean): Promise<string | null> {
  const cacheKey = `${plan}|${annual ? "y" : "m"}`
  const hit = planPriceCache.get(cacheKey)
  if (hit && (hit.id || Date.now() - hit.at < 5 * 60_000)) return hit.id
  let found: string | null = null
  const envId = STRIPE_PRICE_IDS[plan][annual ? "annual" : "monthly"]
  try {
    if (envId) {
      const p = await getStripe().prices.retrieve(envId)
      if (priceMatchesPlan(p, plan, annual)) found = envId
      else console.error("[stripe] env price does not match the site", plan, annual ? "annual" : "monthly", envId, p.unit_amount, p.recurring?.interval)
    }
    if (!found) {
      const list = await getStripe().prices.list({ lookup_keys: [planPriceLookupKey(plan, annual)], active: true, limit: 1 })
      const p = list.data[0]
      if (p && priceMatchesPlan(p, plan, annual)) found = p.id
    }
  } catch (e) {
    console.error("[stripe] plan price lookup", plan, annual ? "annual" : "monthly", e instanceof Error ? e.message : e)
    return null // not cached: a Stripe hiccup must not hide a good price for 5 minutes
  }
  planPriceCache.set(cacheKey, { id: found, at: Date.now() })
  return found
}

const addonPriceCache = new Map<string, string>()
/**
 * The Extra ad account price to charge, or null: the env id when its amount matches EXTRA_AD_ACCOUNT_PRICE, else the
 * active price carrying the add-on's lookup key (alphaa_extra_ad_account_<monthly|yearly>_2026_12_24). Only a USD price
 * with the right amount and interval is ever returned (so the old $200 price is never sold). A hit is remembered.
 */
export async function verifiedAddonPrice(annual: boolean): Promise<string | null> {
  const want = (annual ? EXTRA_AD_ACCOUNT_PRICE.annualTotal : EXTRA_AD_ACCOUNT_PRICE.monthly) * 100
  const matches = (p: Stripe.Price) => p.active && p.currency === "usd" && p.unit_amount === want && p.recurring?.interval === (annual ? "year" : "month") && isAdAccountAddon(p)
  const key = annual ? "y" : "m"
  const cached = addonPriceCache.get(key)
  if (cached) return cached
  try {
    const stripeClient = getStripe()
    const id = EXTRA_AD_ACCOUNT_PRICE_IDS[annual ? "annual" : "monthly"]
    if (id) {
      const p = await stripeClient.prices.retrieve(id)
      if (matches(p)) { addonPriceCache.set(key, id); return id }
      console.error("[stripe] add-on env price does not match the site", annual ? "annual" : "monthly", id, p.unit_amount, p.recurring?.interval)
    }
    const list = await stripeClient.prices.list({ lookup_keys: [addonPriceLookupKey(annual)], active: true, limit: 1 })
    const p = list.data[0]
    if (p && matches(p)) { addonPriceCache.set(key, p.id); return p.id }
  } catch (e) {
    console.error("[stripe] add-on price lookup", e instanceof Error ? e.message : e)
  }
  return null
}

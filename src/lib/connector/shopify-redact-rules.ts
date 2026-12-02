// shop/redact (Shopify's mandatory privacy topic, sent 48 hours after an uninstall): what to erase
// for one account row. Pure: no database, tested in scripts/test-shopify-install.ts.
//
// What I hold for a store: the connection (tokens, blog id), the settings `shopifyShop` marker, and
// whatever the install copied from the store onto the profile (website address, store name, city,
// description). The account row itself is NEVER deleted, and an account that is paid some other
// way (Stripe, comped) keeps its profile: only the store's connection and markers go.
//
// Conservative on purpose: a profile field is cleared only when it still holds exactly what the
// install copied (settings `shopifyCopied`), so nothing the owner typed is lost. Rows connected
// before `shopifyCopied` existed (2026-12-02) only lose a website address that is the store's own
// myshopify.com address.

export type ShopifyCopied = { shop: string; websiteUrl?: string; businessName?: string; city?: string; businessType?: string }

export type RedactProfile = { websiteUrl: string | null; businessName: string | null; city: string | null; businessType: string | null }
export type RedactSettings = { shopifyShop?: string; shopifyCopied?: ShopifyCopied; site?: { platform?: string; config?: Record<string, string> } }
export type RedactPlan = {
  /** Profile columns to set to null. */
  profile: (keyof RedactProfile)[]
  /** Settings keys to remove. */
  settings: ("site" | "shopifyShop" | "shopifyCopied")[]
}

const PROFILE_KEYS = ["websiteUrl", "businessName", "city", "businessType"] as const

const host = (u: string | null | undefined) => (u ?? "").trim().replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "").replace(/^www\./i, "").toLowerCase()

/** Does this row hold anything of this store's at all? */
export function holdsShop(shop: string, profile: Pick<RedactProfile, "websiteUrl">, settings: RedactSettings): boolean {
  return (
    settings.shopifyShop === shop ||
    settings.shopifyCopied?.shop === shop ||
    (settings.site?.platform === "shopify" && settings.site.config?.shop === shop) ||
    host(profile.websiteUrl) === shop
  )
}

export function redactPlan(shop: string, profile: RedactProfile, settings: RedactSettings, o: { paidElsewhere: boolean }): RedactPlan {
  const plan: RedactPlan = { profile: [], settings: [] }
  if (settings.site?.platform === "shopify" && settings.site.config?.shop === shop) plan.settings.push("site")
  if (settings.shopifyShop === shop) plan.settings.push("shopifyShop")
  const copied = settings.shopifyCopied?.shop === shop ? settings.shopifyCopied : null
  if (copied) plan.settings.push("shopifyCopied")
  // Paid some other way: the profile is the account's own under that plan. Keep it.
  if (o.paidElsewhere) return plan

  for (const k of PROFILE_KEYS) {
    const now = profile[k]
    if (!now) continue
    const was = copied?.[k]
    if (was && now.trim() === was.trim()) plan.profile.push(k)
    else if (k === "websiteUrl" && host(now) === shop) plan.profile.push(k)
  }
  return plan
}

/** What the install just copied from the store, merged over what an earlier install of the same store copied. */
export function noteCopied(shop: string, before: ShopifyCopied | undefined, copied: Omit<ShopifyCopied, "shop">): ShopifyCopied | null {
  const base = before?.shop === shop ? before : { shop }
  const next: ShopifyCopied = { ...base }
  for (const k of PROFILE_KEYS) if (copied[k]) next[k] = copied[k]
  return Object.keys(next).length > 1 ? next : null
}

// Where a Shopify merchant installs Alphaa. App Store rule 2.3.1: the app never asks anyone to type
// a myshopify.com address; the install starts on Shopify's side, which already knows the store.
export const SHOPIFY_LISTING_URL = process.env.NEXT_PUBLIC_SHOPIFY_LISTING_URL || "https://apps.shopify.com/alphaa-ai-agent"

/** The plans Shopify's own plan page sells (Partner Dashboard). Growth joins once it is added there. */
export const SHOPIFY_PLAN_KEYS = (process.env.NEXT_PUBLIC_SHOPIFY_PLANS || "starter,pro").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean)

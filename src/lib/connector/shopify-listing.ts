// Where a Shopify merchant installs Alphaa. App Store rule 2.3.1: the app never asks anyone to type
// a myshopify.com address; the install starts on Shopify's side, which already knows the store.
export const SHOPIFY_LISTING_URL = process.env.NEXT_PUBLIC_SHOPIFY_LISTING_URL || "https://apps.shopify.com/alphaa-ai-agent"

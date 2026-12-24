// Can the connected site take a new search title and description for this address through its API?
// Pure and client-safe. Shopify takes them on blog articles and pages (metafields), never on the
// homepage (Online Store, Preferences) or on other addresses such as collections and products.
export const SHOPIFY_HOME_META_STEPS = "Open your Shopify admin, go to Online Store, then Preferences. Paste the new title and description into “Title” and “Meta description”, then save."

export function shopifyMetaTarget(url: string | null | undefined): "home" | "article" | "page" | "other" {
  if (!url) return "home"
  let path: string
  try { path = new URL(url, "https://x.invalid").pathname } catch { return "other" }
  const parts = path.split("/").filter(Boolean).map((p) => p.toLowerCase())
  if (parts[0] && /^[a-z]{2}(-[a-z]{2,4})?$/.test(parts[0]) && parts[0] !== "pages" && parts[0] !== "blogs") parts.shift()
  if (!parts.length) return "home"
  if (parts[0] === "pages" && parts.length === 2) return "page"
  if (parts[0] === "blogs" && parts.length === 3 && parts[2] !== "tagged") return "article"
  return "other"
}

/** false = the connector cannot apply a meta change here, so the chat must never offer to publish it. */
export function canPublishMeta(platform: string | null | undefined, url: string | null | undefined): boolean {
  if (platform === "shopify") { const t = shopifyMetaTarget(url); return t === "article" || t === "page" }
  return true
}

// Is the app listed on the Shopify App Store right now? While it is in review the listing URL is a
// 404, so nothing may send a merchant there. Server-only. Answer cached 30 minutes; any error or a
// 3 s timeout counts as NOT live (fails closed). SHOPIFY_LISTED=1 / 0 forces the answer.
import { shopifyAppHandle } from "@/lib/connector/shopify-billing"

const TTL_MS = 30 * 60 * 1000
const TIMEOUT_MS = 3000
let cache: { live: boolean; at: number } | null = null

export function resetShopifyListingCache() { cache = null }

export async function shopifyListingLive(): Promise<boolean> {
  const forced = process.env.SHOPIFY_LISTED?.trim()
  if (forced === "1") return true
  if (forced === "0") return false
  if (cache && Date.now() - cache.at < TTL_MS) return cache.live
  let live = false
  try {
    const res = await fetch(`https://apps.shopify.com/${encodeURIComponent(shopifyAppHandle())}`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    })
    live = res.status === 200
    await res.body?.cancel().catch(() => {})
  } catch {
    live = false
  }
  cache = { live, at: Date.now() }
  return live
}

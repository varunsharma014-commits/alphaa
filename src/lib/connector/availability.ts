// Which website platforms can actually be connected right now. A platform is
// "available" only when its app credentials are set; everything else shows as
// "Coming soon". Server-only (reads env); the UI gets this via the API.
import type { Availability } from "./platforms"
import { isReviewer } from "@/lib/email-gate"
import { shopifyListingLive } from "./shopify-listing-live"

export function platformAvailability(): Availability {
  const has = (...keys: string[]) => keys.every((k) => !!process.env[k])
  return {
    wordpress: true, // the plugin needs no app registration
    webflow: has("WEBFLOW_CLIENT_ID", "WEBFLOW_CLIENT_SECRET"),
    shopify: has("SHOPIFY_API_KEY", "SHOPIFY_API_SECRET"),
    wix: has("WIX_APP_ID", "WIX_APP_SECRET"),
  }
}

/** For what people SEE (tiles, pickers): Shopify also needs its App Store listing to be live, or the tile would
 *  send merchants to a 404. Webflow says "Coming soon" until its Marketplace review passes: set WEBFLOW_LISTED=1
 *  then. Reviewer logins still see Webflow, so the review can be done. Install and callback routes keep using
 *  platformAvailability(): they start on the platform's side. */
export async function platformAvailabilityLive(email?: string | null): Promise<Availability> {
  const a = platformAvailability()
  if (a.webflow && process.env.WEBFLOW_LISTED?.trim() !== "1" && !isReviewer(email)) a.webflow = false
  if (a.shopify && !(await shopifyListingLive())) a.shopify = false
  return a
}

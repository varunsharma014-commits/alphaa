// The host every OAuth redirect_uri is built on. The rename to agentwinnie.ai (2026-12-09) left the
// callback addresses registered with Google, Meta, LinkedIn, Canva, Shopify, Wix, Webflow and the
// email providers on alphaa.app, so OAUTH_BASE_URL keeps them there; middleware forwards those
// callback GETs to the canonical host, where the session cookie lives. Move a provider by
// registering the new address in its console first, then dropping OAUTH_BASE_URL once all are moved.
export const oauthBase = () =>
  (process.env.OAUTH_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai").replace(/\/$/, "")

/**
 * GETs that must run on the canonical host even when a console still points at alphaa.app: OAuth
 * callbacks, and the store apps' entry points. A /start served on alphaa.app set its state cookie
 * there, while the callback is handled on agentwinnie.ai, so the first authorization from the
 * Shopify admin or the Webflow Marketplace was thrown away and the merchant had to approve twice.
 */
export const needsCanonicalHost = (pathname: string) =>
  /^\/api\/(.*callback|connect\/(shopify|webflow|wix|wp)\/start(\/|$))/.test(pathname)

// Google's OAuth client already has the agentwinnie.ai callbacks registered (checked 2026-12-16), and
// Google's verification review wants the redirect domain to match the app's home page, so Google
// sign ins (Ads, Analytics/Search Console, Drive) use the canonical host, not OAUTH_BASE_URL.
export const googleOAuthBase = () =>
  (process.env.GOOGLE_OAUTH_BASE_URL || "https://agentwinnie.ai").replace(/\/$/, "")

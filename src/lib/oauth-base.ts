// The host every OAuth redirect_uri is built on. The rename to agentwinnie.ai (2026-12-09) left the
// callback addresses registered with Google, Meta, LinkedIn, Canva, Shopify, Wix, Webflow and the
// email providers on alphaa.app, so OAUTH_BASE_URL keeps them there; middleware forwards those
// callback GETs to the canonical host, where the session cookie lives. Move a provider by
// registering the new address in its console first, then dropping OAUTH_BASE_URL once all are moved.
export const oauthBase = () =>
  (process.env.OAUTH_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai").replace(/\/$/, "")

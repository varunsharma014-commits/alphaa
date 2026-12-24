// A Shopify store that is password protected (every development and review store is) answers every
// public visit with Shopify's password page: "Opening soon", "Enter store password". That page is
// not the business's website. Nothing here reads it as content or as facts about the business.
// The detector is pure and conservative: a normal page that merely has a login form never matches.

const TEXT_MARKERS: RegExp[] = [/enter\s+store\s+password/i, /opening\s+soon/i, /are\s+you\s+the\s+store\s+owner/i]

export { LOCKED_STORE_NOTE } from "@/lib/locked-note"

/** The line handed to the blog writer as a fact. Not a rewrite of any prompt. */
export const LOCKED_STORE_FACT = "Storefront note: the store is not open to the public yet. Do not write about passwords, access, the store being locked or opening soon."

/** Added when the store is locked and the owner has not said what it sells yet. A writer line, shown with the facts. */
export const TYPE_UNKNOWN_FACT = "Not known yet: what the business sells. Do not guess or name any product, service, material, price or claim. Write only about how a shopper can choose well and what to look for before buying online."

/** The placeholder rule for that same case: the draft is general guidance, so there is nothing for the owner to fill in. */
export const NO_BRACKETS_RULE = "Never write [bracketed placeholders]. This is general shopper guidance with no business facts to fill in: if something is not given, leave it out and write around it."

/** The topic used when there is nothing to base one on (a locked store whose owner has not said what it sells). Never names a product. */
export const typeUnknownTopic = (name: string | null | undefined) => `What to look for before you buy from ${name?.trim() || "a new online shop"}`

/**
 * Is this the Shopify storefront password page? True only on strong evidence:
 *  - Shopify's own form marker (form_type=storefront_password), or
 *  - a form posting to /password (or a password field) together with two of the password page's phrases,
 *    or, at the /password path, that form with one of them.
 */
export function isShopifyPasswordPage(html: string | null | undefined, finalUrl?: string | null): boolean {
  if (!html || html.length > 400_000) return false
  if (/name=["']form_type["'][^>]*value=["']storefront_password["']|value=["']storefront_password["'][^>]*name=["']form_type["']/i.test(html)) return true
  let path = ""
  try { path = new URL(finalUrl || "", "https://x.invalid").pathname.replace(/\/+$/, "") } catch { /* no url */ }
  const postsToPassword = /<form[^>]+action=["'][^"']*\/password\/?["']/i.test(html)
  const passwordField = /<input[^>]+(?:name|id)=["']password["']/i.test(html)
  const phrases = TEXT_MARKERS.filter((re) => re.test(html)).length
  if (!postsToPassword && !passwordField) return false
  if (path === "/password") return (postsToPassword && phrases >= 1) || phrases >= 2
  return postsToPassword && phrases >= 2
}

const cache = new Map<string, { at: number; locked: boolean }>()

/** Is this site a locked Shopify storefront right now? One public read of its homepage, cached 10 minutes. Never throws. */
export async function isLockedStorefront(site: string | null | undefined): Promise<boolean> {
  if (!site?.trim()) return false
  const url = /^https?:\/\//i.test(site.trim()) ? site.trim() : `https://${site.trim()}`
  let key: string
  try { key = new URL(url).hostname.toLowerCase() } catch { return false }
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 600_000) return hit.locked
  let locked = false
  try {
    const { safeFetch } = await import("@/lib/safe-fetch")
    const res = await safeFetch(`https://${key}/`, { headers: { "User-Agent": "AgentWinnieBot/1.0 (+https://agentwinnie.ai)", Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(6000) })
    if (res.ok) locked = isShopifyPasswordPage((await res.text()).slice(0, 400_000), res.url)
  } catch { /* unreachable is not locked */ }
  if (cache.size > 300) cache.clear()
  cache.set(key, { at: Date.now(), locked })
  return locked
}

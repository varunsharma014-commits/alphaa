// Which Google permissions each button asks for (pure; lib/google.ts builds the URL).
// A button asks only for what it promises: the listing button asks for the Business Profile,
// "show me my searches" adds Search Console, Analytics is added only where it is allowed
// (GA_SCOPE_ENABLED / founders). Whatever the owner already granted rides along, because Google
// issues a token for exactly the scopes of the latest request (include_granted_scopes is off on
// purpose, see lib/google.ts).
export const LISTING_SCOPE = "https://www.googleapis.com/auth/business.manage"
export const SEARCH_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
export const GA_SCOPE = "https://www.googleapis.com/auth/analytics.readonly"
export const BASE_SCOPES = ["openid", "email"]

export type GoogleWant = "listing" | "search" | "analytics"
export const WANT_SCOPE: Record<GoogleWant, string> = { listing: LISTING_SCOPE, search: SEARCH_SCOPE, analytics: GA_SCOPE }
const DATA_SCOPES = [SEARCH_SCOPE, LISTING_SCOPE, GA_SCOPE]

export function parseWants(raw: string | null | undefined): GoogleWant[] {
  const out = (raw ?? "").split(",").map((x) => x.trim()).filter((x): x is GoogleWant => x === "listing" || x === "search" || x === "analytics")
  return Array.from(new Set(out))
}

/**
 * The scopes for one consent screen. `wants` empty = the classic "Connect Google" (listing +
 * searches). Analytics is only ever asked when `gaAllowed`, even if it was granted long ago.
 */
export function scopesFor(wants: GoogleWant[], granted: string[] = [], opts: { gaAllowed?: boolean } = {}): string[] {
  const asked = wants.length ? wants.map((w) => WANT_SCOPE[w]) : [SEARCH_SCOPE, LISTING_SCOPE]
  const all = new Set([...asked, ...granted.filter((s) => DATA_SCOPES.includes(s))])
  if (!opts.gaAllowed) all.delete(GA_SCOPE)
  return [...DATA_SCOPES.filter((s) => all.has(s)), ...BASE_SCOPES]
}

/** What an existing connection holds. Connections made before scopes were recorded had listing + searches (and Analytics when a property is picked). */
export function grantedScopes(recorded: string[] | undefined, integ: { gaPropertyId?: string | null } | null): string[] {
  if (recorded) return recorded.filter((s) => DATA_SCOPES.includes(s))
  if (!integ) return []
  return [SEARCH_SCOPE, LISTING_SCOPE, ...(integ.gaPropertyId ? [GA_SCOPE] : [])]
}

export const hasScope = (scopes: string[], want: GoogleWant) => scopes.includes(WANT_SCOPE[want])

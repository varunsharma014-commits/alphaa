// "Back to where I was": a page that sends the owner somewhere to connect something adds
// ?from=<its own path>. Only app pages count (the same rule as lib/connect-return.ts, client-safe).

/** A /dashboard path (with its query), or null. Never another site, never an API route. */
export function safeFrom(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 300 || !raw.startsWith("/") || raw.startsWith("//")) return null
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null
  const path = raw.split(/[?#]/)[0]
  if (path.includes("//") || path.includes("..")) return null
  return path === "/dashboard" || path.startsWith("/dashboard/") ? raw.split("#")[0] : null
}

const PAYOFF_KEYS = ["google", "gsc", "site", "social", "email"]
/** Payoff keys from a list or a "?payoff=google,gsc" value: known keys only, in order, no repeats. Pure. */
export function cleanPayoffKeys(raw: string | string[] | null | undefined): string[] {
  const list = Array.isArray(raw) ? raw : (raw ?? "").split(",")
  return Array.from(new Set(list.map((k) => k.trim()).filter((k) => PAYOFF_KEYS.includes(k))))
}

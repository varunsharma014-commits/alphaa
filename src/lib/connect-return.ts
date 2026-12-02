// "Return to where they were": every connect round trip (Google, a website builder, a social
// account, an email platform) lands back on the page that started it, with the result.
//
//   start route     ?return=/dashboard/tracking  (or nothing: the Referer, else /dashboard)
//                   → safeReturnPath() (same-origin app paths only) → sealReturn() (signed, this
//                   brand only, 1 hour) → carried in the OAuth state or the httpOnly RETURN_COOKIE
//   callback route  openReturn() (signature, brand, expiry, and the path checked again)
//                   → landing(path, { connected, payoff }) → redirect
//
// Pure (no DB, no Next imports) so scripts/test-setup-order.ts can run every case.
import { createHmac, timingSafeEqual } from "crypto"

export const RETURN_COOKIE = "alphaa_return"
export const RETURN_MAX_AGE = 3600
/** App pages a connect can come back to. Never an API route, never another site. */
const ALLOWED = ["/dashboard", "/onboarding"]
/** Result params a landing adds; stripped from a return path so an old result never rides along. */
const RESULT_PARAMS = ["connected", "connect_error", "connect_note", "site_pick", "connect", "payoff", "gsc", "gbp", "error"]

const secret = () => process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || "dev"
const ORIGIN = "https://return.invalid"

/** A same-origin app path (with its query), or null. Rejects other hosts, //host, backslashes, control characters, /api and dot-segment tricks. */
export function safeReturnPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw || raw.length > 400) return null
  if (!raw.startsWith("/") || raw.startsWith("//")) return null
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null
  let u: URL
  try {
    u = new URL(raw, ORIGIN)
  } catch {
    return null
  }
  if (u.origin !== ORIGIN || u.username || u.password) return null
  const path = u.pathname
  if (path.includes("//")) return null
  if (!ALLOWED.some((p) => path === p || path.startsWith(`${p}/`))) return null
  for (const k of RESULT_PARAMS) u.searchParams.delete(k)
  const q = u.searchParams.toString()
  return `${path}${q ? `?${q}` : ""}`
}

/** The page a link was tapped on (Referer), when it is one of ours. */
export function returnFromReferer(referer: string | null | undefined, appUrl: string | null | undefined): string | null {
  if (!referer || !appUrl) return null
  try {
    const r = new URL(referer)
    if (r.origin !== new URL(appUrl).origin) return null
    return safeReturnPath(`${r.pathname}${r.search}`)
  } catch {
    return null
  }
}

const sign = (body: string) => createHmac("sha256", secret()).update(`return:${body}`).digest("base64url")

/** Signed token for a return path, bound to this brand and good for an hour. Null when the path isn't allowed. */
export function sealReturn(userId: string, path: unknown, now = Date.now()): string | null {
  const p = safeReturnPath(path)
  if (!p || !userId) return null
  const body = Buffer.from(JSON.stringify({ p, u: userId, e: now + RETURN_MAX_AGE * 1000 })).toString("base64url")
  return `${body}.${sign(body)}`
}

/** The path inside a token, if the signature, the brand and the expiry hold (and the path is still allowed). */
export function openReturn(token: string | null | undefined, userId: string, now = Date.now()): string | null {
  if (!token || !userId) return null
  const [body, sig, extra] = token.split(".")
  if (!body || !sig || extra !== undefined) return null
  const want = Buffer.from(sign(body))
  const got = Buffer.from(sig)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString()) as { p?: string; u?: string; e?: number }
    if (d.u !== userId || typeof d.e !== "number" || d.e < now) return null
    return safeReturnPath(d.p)
  } catch {
    return null
  }
}

/** What a start route does with ?return= (a path, or a token I sealed earlier) and the Referer. */
export function pickReturn(o: { param?: string | null; referer?: string | null; appUrl?: string | null; userId: string; now?: number }): string | null {
  const fromToken = o.param && o.param.includes(".") && !o.param.startsWith("/") ? openReturn(o.param, o.userId, o.now) : null
  const path = fromToken ?? safeReturnPath(o.param) ?? returnFromReferer(o.referer, o.appUrl)
  return path ? sealReturn(o.userId, path, o.now) : null
}

/** The return path with the result on it: /dashboard?ask=site + { connected: "webflow" }. */
export function landing(path: string | null, fallback: string, params: Record<string, string | null | undefined>): string {
  const u = new URL(safeReturnPath(path) ?? fallback, ORIGIN)
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v)
  return `${u.pathname}${u.search}`
}

type CookieJar = { get(name: string): { value: string } | undefined }
type CookieSetter = { cookies: { set(name: string, value: string, opts: Record<string, unknown>): unknown } }

/** Start route: remember where to come back to while the owner is away at the provider. */
export function rememberReturn<T extends CookieSetter>(res: T, token: string | null): T {
  if (token) res.cookies.set(RETURN_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api", maxAge: RETURN_MAX_AGE })
  return res
}

/** Callback route: where this brand's round trip started (null = use the route's own default). */
export function recallReturn(cookies: CookieJar, userId: string): string | null {
  return openReturn(cookies.get(RETURN_COOKIE)?.value, userId)
}

/** One use. */
export function forgetReturn<T extends CookieSetter>(res: T): T {
  res.cookies.set(RETURN_COOKIE, "", { path: "/api", maxAge: 0 })
  return res
}

import { createHash, createHmac, timingSafeEqual } from "crypto"

// Connection keys are derived, not stored: key = "<userId>.<hmac(userId)>".
// Rotating CONNECTOR_SECRET (or CLERK_SECRET_KEY, the fallback) disconnects
// every site, so set CONNECTOR_SECRET once and leave it.
function secret(): string {
  const s = process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY
  if (!s) throw new Error("CONNECTOR_SECRET is not set")
  return s
}

const mac = (purpose: string, userId: string) => createHmac("sha256", secret()).update(`${purpose}:${userId}`).digest("hex")

export function connectionKey(userId: string): string {
  return `${userId}.${mac("wp", userId).slice(0, 40)}`
}

/** Returns the userId when the key is genuine, otherwise null. */
export function verifyConnectionKey(key: string): string | null {
  const [userId, sig] = key.trim().split(".")
  if (!userId || !sig || !/^[a-z0-9]{10,40}$/i.test(userId)) return null
  const want = Buffer.from(mac("wp", userId).slice(0, 40))
  const got = Buffer.from(sig)
  return want.length === got.length && timingSafeEqual(want, got) ? userId : null
}

// Connect codes (WordPress plugin 1.7.0+): a short-lived stand-in for the key, safe to put in a
// link. "Connect my site" opens the owner's own wp-admin with ?alphaa_code=…; the plugin sends the
// code to /api/connect/wp/hello and gets the real key back, so nobody copies or pastes anything.
// Format: c1.<userId>.<expiry, base 36 ms>.<hmac>. Good for 10 minutes and for ONE connect:
// /api/connect/wp/hello records the hash of a used code (codeHash) and refuses it a second time.
export const CONNECT_CODE_MS = 10 * 60_000
export const CONNECT_CODE_RE = /^c1\.[a-z0-9]{10,40}\.[a-z0-9]{6,12}\.[a-f0-9]{40}$/i

export function connectCode(userId: string, now = Date.now()): string {
  const exp = (now + CONNECT_CODE_MS).toString(36)
  return `c1.${userId}.${exp}.${mac("wp-code", `${userId}.${exp}`).slice(0, 40)}`
}

/** The userId when the code is genuine and not expired, otherwise null. */
export function verifyConnectCode(code: unknown, now = Date.now()): string | null {
  if (typeof code !== "string" || !CONNECT_CODE_RE.test(code.trim())) return null
  const [, userId, exp, sig] = code.trim().split(".")
  const want = Buffer.from(mac("wp-code", `${userId}.${exp}`).slice(0, 40))
  const got = Buffer.from(sig.toLowerCase())
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  const until = parseInt(exp, 36)
  return Number.isFinite(until) && until >= now ? userId : null
}

/** What is stored for a used connect code (never the code itself). */
export function codeHash(code: string): string {
  return createHash("sha256").update(`wp-code-used:${code.trim().toLowerCase()}`).digest("hex").slice(0, 40)
}

/** IndexNow key the plugin serves at /<key>.txt on the customer's own domain. */
export function indexNowKey(userId: string): string {
  return mac("indexnow", userId).slice(0, 32)
}

/** Requests to the plugin are signed: HMAC-SHA256(key, timestamp + "." + body). */
export function sign(key: string, ts: string, body: string): string {
  return createHmac("sha256", key).update(`${ts}.${body}`).digest("hex")
}

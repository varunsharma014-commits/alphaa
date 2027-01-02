import { createHash, createHmac, timingSafeEqual } from "crypto"

// Connection keys are derived, not stored: key = "<userId>.<hmac(userId)>".
//
// Per-site reset (2026-12-02): each brand has a key version (agent settings `wpKey.v`, 0 until the
// owner taps "Reset the connection key"). Version 0 is the derivation every connected site already
// holds, so nothing changes for them; a reset moves the brand to the next version and the old key
// stops matching.
//
// Moving secrets: the server secret is CONNECTOR_SECRET, else CLERK_SECRET_KEY (the old fallback).
// Once CONNECTOR_SECRET is set, a key made from CLERK_SECRET_KEY is still ACCEPTED ("legacy"), and
// the site gets its new key on its next hello (plugin 1.8.1+), so setting CONNECTOR_SECRET
// disconnects nobody. CONNECTOR_ACCEPT_OLD=0 ends that once every site has moved.
function secret(): string {
  const s = process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY
  if (!s) throw new Error("CONNECTOR_SECRET is not set")
  return s
}

/** The secret keys were made from before CONNECTOR_SECRET was set, while it is still accepted. */
function oldSecret(): string | null {
  const now = process.env.CONNECTOR_SECRET
  const old = process.env.CLERK_SECRET_KEY
  if (!now || !old || old === now || process.env.CONNECTOR_ACCEPT_OLD === "0") return null
  return old
}

/** True while keys made from the earlier secret are still accepted. */
export const acceptsOldKeys = () => oldSecret() !== null

const hmac = (s: string, purpose: string, value: string) => createHmac("sha256", s).update(`${purpose}:${value}`).digest("hex")
const mac = (purpose: string, userId: string) => hmac(secret(), purpose, userId)
const keyVersion = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v < 1_000_000 ? v : 0)
const keySig = (s: string, userId: string, v: number) => hmac(s, "wp", v > 0 ? `${userId}:${v}` : userId).slice(0, 40)

/**
 * The site's key at this brand's key version (0 or none = the key every site got before resets
 * existed). `legacy` = made from the earlier secret: only for signing to a site that still holds one.
 */
export function connectionKey(userId: string, version?: number, legacy = false): string {
  const s = legacy ? oldSecret() : secret()
  if (!s) throw new Error("There is no earlier secret to make that key from")
  return `${userId}.${keySig(s, userId, keyVersion(version))}`
}

/** The brand id a key claims to be for (its shape only: nothing is proven yet). */
export function keyUserId(key: unknown): string | null {
  if (typeof key !== "string") return null
  const [userId, sig, more] = key.trim().split(".")
  return userId && sig && more === undefined && /^[a-z0-9]{10,40}$/i.test(userId) && /^[a-f0-9]{40}$/.test(sig) ? userId : null
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/**
 * Is this the brand's key at its current version? `legacy: false` = made from today's secret,
 * `legacy: true` = made from the earlier one (accepted, and replaced on the next hello).
 * null = no: a wrong key, or the one from before the owner reset it.
 */
export function matchConnectionKey(key: unknown, version?: number): { userId: string; legacy: boolean } | null {
  const userId = keyUserId(key)
  if (!userId) return null
  const sig = (key as string).trim().split(".")[1]
  const v = keyVersion(version)
  if (same(keySig(secret(), userId, v), sig)) return { userId, legacy: false }
  const old = oldSecret()
  if (old && same(keySig(old, userId, v), sig)) return { userId, legacy: true }
  return null
}

/**
 * The key(s) to sign a request to a connected site with, most likely first. `held` is what the
 * connection recorded (settings `wp.keyV`, `wp.legacy`). A site connected before those were
 * recorded may hold either secret's key, so both are offered and the caller remembers which worked.
 */
export function signingKeys(userId: string, held: { keyV?: number; legacy?: boolean }): { key: string; legacy: boolean }[] {
  const now = { key: connectionKey(userId, held.keyV), legacy: false }
  if (!oldSecret() || held.legacy === false) return [now]
  const old = { key: connectionKey(userId, held.keyV, true), legacy: true }
  return held.legacy === true ? [old] : [now, old]
}

/** The userId when the key is genuine for a brand that never reset its key, otherwise null. */
export function verifyConnectionKey(key: string): string | null {
  return matchConnectionKey(key, 0)?.userId ?? null
}

/** Plugin versions: is `version` at least `min` ("1.10.0" is newer than "1.8.1")? Anything unreadable is not. */
export function versionAtLeast(version: unknown, min: string): boolean {
  if (typeof version !== "string" || !/^\d+(\.\d+){0,3}$/.test(version.trim())) return false
  const a = version.trim().split(".").map(Number)
  const b = min.split(".").map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return true
}
/** The first plugin version that saves a key sent back on a pasted-key hello, and has the `forget` route. */
export const REKEY_PLUGIN = "1.8.1"

// Connect codes (WordPress plugin 1.7.0+): a short-lived stand-in for the key, safe to put in a
// link. "Connect my site" opens the owner's own wp-admin with ?agent_winnie_code=…; the plugin sends the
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

/**
 * A pasted key arriving at /api/connect/wp/hello. null = refused (wrong, or from before a reset).
 * Otherwise what the site holds from now on (`held`, saved on settings `wp`) and `send`: the new
 * key to hand back when the site came with one from the earlier secret and its plugin can save it.
 * An older plugin keeps its earlier-secret key, and requests to it go on being signed with that.
 */
export function helloKey(key: unknown, keyV: number | undefined, pluginVersion: unknown): { userId: string; held: { keyV: number; legacy: boolean }; send: string | null } | null {
  const m = matchConnectionKey(key, keyV)
  if (!m) return null
  const v = keyVersion(keyV)
  const swap = m.legacy && versionAtLeast(pluginVersion, REKEY_PLUGIN)
  return { userId: m.userId, held: { keyV: v, legacy: m.legacy && !swap }, send: swap ? connectionKey(m.userId, v) : null }
}

/** IndexNow key the plugin serves at /<key>.txt on the customer's own domain. `legacy` = the one a site connected under the earlier secret still serves. */
export function indexNowKey(userId: string, legacy = false): string {
  const old = legacy ? oldSecret() : null
  return (old ? hmac(old, "indexnow", userId) : mac("indexnow", userId)).slice(0, 32)
}

/**
 * Requests to plugin 1.9.1+ are signed for one endpoint and carry a one-time number, so a captured
 * request can't be sent to another endpoint or used twice (WordPress.org review, 2027-01-02).
 * `route` is the last part of the address: "post", "undo", …
 */
export function signRoute(key: string, ts: string, nonce: string, route: string, body: string): string {
  return createHmac("sha256", key).update(["v2", ts, nonce, route, body].join("\n")).digest("hex")
}

/** The signature plugin 1.9.0 and earlier checks: HMAC-SHA256(key, timestamp + "." + body). Sent beside signRoute() until every site has updated. */
export function sign(key: string, ts: string, body: string): string {
  return createHmac("sha256", key).update(`${ts}.${body}`).digest("hex")
}

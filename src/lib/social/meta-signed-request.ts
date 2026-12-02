// Meta's `signed_request` (deauthorize + data deletion callbacks): "<signature>.<payload>", both
// base64url; the signature is HMAC-SHA256 of the payload STRING with the app secret. Pure.
// https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback
import { createHash, createHmac, timingSafeEqual } from "crypto"

export type SignedRequest = { user_id: string; algorithm: string; issued_at?: number; [k: string]: unknown }

/** The verified payload, or null (bad shape, wrong algorithm, bad signature, no user id, no secret). */
export function parseSignedRequest(raw: unknown, appSecret: string | null | undefined): SignedRequest | null {
  if (typeof raw !== "string" || !appSecret || raw.length > 8192) return null
  const parts = raw.split(".")
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null
  const [sig, payload] = parts
  if (!/^[A-Za-z0-9_-]+=*$/.test(sig) || !/^[A-Za-z0-9_-]+=*$/.test(payload)) return null
  const want = createHmac("sha256", appSecret).update(payload).digest()
  const got = Buffer.from(sig, "base64url")
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>
    if (!d || typeof d !== "object" || Array.isArray(d)) return null
    if (String(d.algorithm ?? "").toUpperCase() !== "HMAC-SHA256") return null
    const uid = typeof d.user_id === "string" ? d.user_id : typeof d.user_id === "number" ? String(d.user_id) : ""
    if (!/^\d{1,32}$/.test(uid)) return null
    return { ...d, user_id: uid, algorithm: "HMAC-SHA256" }
  } catch { return null }
}

/** For tests and local checks: what Meta would send for this payload. */
export function signRequest(payload: Record<string, unknown>, appSecret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  return `${createHmac("sha256", appSecret).update(body).digest("base64url")}.${body}`
}

// ── Confirmation code for a data deletion request ────────────────────────────────────────────────
// Stateless: "d1.<time, base36>.<12 hex of a keyed hash of the Meta user id>.<signature>". Nothing
// about the person is kept to answer the status page; the code proves I issued it and when.
const tag = (secret: string, s: string) => createHmac("sha256", secret).update(`meta-deletion:${s}`).digest("hex")

export function deletionCode(metaUserId: string, secret: string, now = Date.now()): string {
  const t = Math.floor(now / 1000).toString(36)
  const who = createHash("sha256").update(`${secret}:${metaUserId}`).digest("hex").slice(0, 12)
  return `d1.${t}.${who}.${tag(secret, `${t}.${who}`).slice(0, 24)}`
}

/** When the request behind this code was handled, or null when the code isn't one of mine. */
export function readDeletionCode(code: unknown, secret: string | null | undefined): { at: Date } | null {
  if (typeof code !== "string" || !secret || code.length > 80) return null
  const m = /^d1\.([0-9a-z]{1,9})\.([0-9a-f]{12})\.([0-9a-f]{24})$/.exec(code)
  if (!m) return null
  const want = Buffer.from(tag(secret, `${m[1]}.${m[2]}`).slice(0, 24))
  const got = Buffer.from(m[3])
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  const at = new Date(parseInt(m[1], 36) * 1000)
  return Number.isNaN(at.getTime()) ? null : { at }
}

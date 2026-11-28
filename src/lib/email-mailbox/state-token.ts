// The signed state on a mailbox sign-in link (pure, no db): bound to the brand, 1 hour.
import { createHmac, randomBytes, timingSafeEqual } from "crypto"

// ── Connect state: HMAC-signed, bound to the brand, 1 hour ─────────────────
const secret = () => process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || "dev"
export type MailboxState = { u: string; n: string; t: number }

export function signMailboxState(userId: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ u: userId, n: randomBytes(8).toString("hex"), t: now } satisfies MailboxState)).toString("base64url")
  return `mb.${body}.${createHmac("sha256", secret()).update(`email-mailbox:${body}`).digest("base64url")}`
}

export function readMailboxState(raw: string | null | undefined, now = Date.now()): MailboxState | null {
  const [tag, body, sig] = (raw ?? "").split(".")
  if (tag !== "mb" || !body || !sig) return null
  const want = createHmac("sha256", secret()).update(`email-mailbox:${body}`).digest("base64url")
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as MailboxState
    return typeof s.u === "string" && now - s.t <= 60 * 60_000 && s.t <= now + 60_000 ? s : null
  } catch {
    return null
  }
}

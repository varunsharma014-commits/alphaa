// The chat never publishes, schedules or remembers from free text. A tool that would do one of
// those returns a CONFIRM CHIP instead ("Post it now?", "Remember this?"). The chip carries a
// signed token that names exactly one action for one brand and one signed-in person, valid for
// 30 minutes. Only the tap (POST /api/agent/chat/confirm) runs it, through the same helpers the
// page buttons use (lib/workspace/approve-item.ts), with that person's role checked again.
//
// The model cannot make a token: it never sees the signing key, and tokens are built in code from
// validated tool input (lib/chat/exec.ts). Pure apart from reading the key from the environment.
import { createHmac, timingSafeEqual } from "crypto"

export const CONFIRM_TTL_MS = 30 * 60_000

export type ConfirmAction =
  /** Approve one finished item (optionally at a time the owner picked). */
  | { do: "approve"; kind: "social" | "gbp" | "site" | "review" | "email"; id: string; at?: string | null; /** Website post: take out the sentences with [blanks] first. The chip says so. */ trim?: true }
  /** Move an item Autopilot scheduled to an earlier time (the calendar asks for an explicit OK). */
  | { do: "move"; kind: "social" | "gbp" | "site"; id: string; at: string }
  /** Save a business fact or a standing preference the owner stated. */
  | { do: "remember"; kind: "fact" | "preference"; text: string; replaces?: string | null }

type Claim = { u: string; p: string; a: ConfirmAction; e: number }

function key(): string | null {
  const s = process.env.CRON_SECRET || process.env.CLERK_SECRET_KEY
  return s && s.length >= 16 ? s : null
}
const sign = (k: string, payload: string) => createHmac("sha256", k).update(`chat-confirm:${payload}`).digest("base64url").slice(0, 43)

/** `userId` = the brand, `person` = the real login acting on it (so a chip can't be replayed by someone else). */
export function makeConfirmToken(userId: string, person: string, action: ConfirmAction, now = Date.now()): string | null {
  const k = key()
  if (!k) return null
  const payload = Buffer.from(JSON.stringify({ u: userId, p: person, a: action, e: now + CONFIRM_TTL_MS } satisfies Claim)).toString("base64url")
  return `${payload}.${sign(k, payload)}`
}

const KINDS = ["social", "gbp", "site", "review", "email"]
function validAction(a: unknown): a is ConfirmAction {
  if (!a || typeof a !== "object") return false
  const x = a as Record<string, unknown>
  const idOk = typeof x.id === "string" && /^[A-Za-z0-9_-]{5,64}$/.test(x.id)
  if (x.do === "approve") return idOk && KINDS.includes(x.kind as string) && (x.at == null || (typeof x.at === "string" && !Number.isNaN(Date.parse(x.at)))) && (x.trim === undefined || (x.trim === true && x.kind === "site"))
  if (x.do === "move") return idOk && ["social", "gbp", "site"].includes(x.kind as string) && typeof x.at === "string" && !Number.isNaN(Date.parse(x.at))
  if (x.do === "remember") return (x.kind === "fact" || x.kind === "preference") && typeof x.text === "string" && x.text.length >= 4 && x.text.length <= 300 && (x.replaces == null || typeof x.replaces === "string")
  return false
}

export function readConfirmToken(token: string, now = Date.now()): { userId: string; person: string; action: ConfirmAction } | null {
  const k = key()
  const [payload, mac] = String(token ?? "").split(".")
  if (!k || !payload || !mac) return null
  const want = Buffer.from(sign(k, payload))
  const got = Buffer.from(mac)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const c = JSON.parse(Buffer.from(payload, "base64url").toString()) as Claim
    if (typeof c.e !== "number" || c.e < now) return null
    if (typeof c.u !== "string" || typeof c.p !== "string" || !validAction(c.a)) return null
    return { userId: c.u, person: c.p, action: c.a }
  } catch {
    return null
  }
}

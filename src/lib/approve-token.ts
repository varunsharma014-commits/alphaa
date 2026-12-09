import { createHmac, timingSafeEqual } from "crypto"

// Signed one-item approval links for the weekly briefing email, so an owner
// can approve from their inbox without logging in. A token names exactly one
// item (user + kind + id) and expires; it can only publish that item. Signed
// with CRON_SECRET like the unsubscribe links; without it, no links are issued.
//
// Teams (2026-11-28): a link in a MEMBER's copy of the briefing also names the member (`m`). The
// /approve step then re-reads that member's CURRENT role: publisher/admin publish, a reviewer
// only approves for a publisher, a creator or a removed member can't use it. A link without `m`
// is the owner's and keeps the owner's rights.

// 2026-11-30: links also name a social post ("social"), a customer email ("email": it goes into
// their own email platform as a draft, I never send it) and the week's plan ("plan", i = the week
// run's id). Same rules: one thing per link, 14 days, a second tap on /approve.
export const LINK_KINDS = ["review", "gbp", "post", "social", "email", "plan"] as const
export type LinkKind = (typeof LINK_KINDS)[number]

const TTL_MS = 14 * 86_400_000
type Claim = { u: string; k: LinkKind; i: string; e: number; m?: string }

function key(): string | null {
  const s = process.env.CRON_SECRET
  return s && s.length >= 16 ? s : null
}
const sign = (k: string, payload: string) => createHmac("sha256", k).update(`approve:${payload}`).digest("base64url").slice(0, 43)

export function makeApproveToken(userId: string, kind: LinkKind, id: string, memberId?: string): string | null {
  const k = key()
  if (!k) return null
  const claim: Claim = { u: userId, k: kind, i: id, e: Date.now() + TTL_MS, ...(memberId ? { m: memberId } : {}) }
  const payload = Buffer.from(JSON.stringify(claim)).toString("base64url")
  return `${payload}.${sign(k, payload)}`
}

export function readApproveToken(token: string): Claim | null {
  const k = key()
  const [payload, mac] = token.split(".")
  if (!k || !payload || !mac) return null
  const want = Buffer.from(sign(k, payload))
  const got = Buffer.from(mac)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const c = JSON.parse(Buffer.from(payload, "base64url").toString()) as Claim
    if (typeof c.e !== "number" || c.e < Date.now()) return null
    if (!(LINK_KINDS as readonly string[]).includes(c.k) || typeof c.u !== "string" || typeof c.i !== "string") return null
    if (c.m !== undefined && typeof c.m !== "string") return null
    return c
  } catch {
    return null
  }
}

export function approveUrl(userId: string, kind: LinkKind, id: string, memberId?: string): string | null {
  const t = makeApproveToken(userId, kind, id, memberId)
  return t ? `${process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"}/approve?t=${t}` : null
}

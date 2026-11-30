// Resend's webhook events for OUR email (pure parser; the route is /api/webhooks/resend).
// Each event becomes one EmailLog row with status delivered | opened | clicked | bounced |
// complained (the "sent" row is written by the gate at send time), so per-email stats are one
// group-by, and a hard bounce or a spam complaint stops future sends to that inbox
// (lib/email-gate.ts reads those two statuses).

export type ResendStatus = "delivered" | "opened" | "clicked" | "bounced" | "soft_bounced" | "complained"
export type ResendEvent = { status: ResendStatus; emailId: string; to: string[]; subject: string | null; at: string | null; detail: string | null }

const TYPES: Record<string, ResendStatus> = {
  "email.delivered": "delivered",
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.bounced": "bounced",
  "email.complained": "complained",
}

/** null = an event we don't keep (email.sent, delivery_delayed, anything malformed). */
export function parseResendEvent(payload: unknown): ResendEvent | null {
  const p = payload as { type?: unknown; created_at?: unknown; data?: { email_id?: unknown; to?: unknown; subject?: unknown; bounce?: { type?: unknown; subType?: unknown; message?: unknown }; click?: { link?: unknown } } } | null
  if (!p || typeof p.type !== "string" || !p.data) return null
  let status = TYPES[p.type]
  if (!status) return null
  const emailId = typeof p.data.email_id === "string" ? p.data.email_id : ""
  const to = (Array.isArray(p.data.to) ? p.data.to : typeof p.data.to === "string" ? [p.data.to] : []).filter((t): t is string => typeof t === "string" && t.includes("@"))
  if (!emailId || !to.length) return null
  let detail: string | null = null
  if (status === "bounced") {
    const kind = typeof p.data.bounce?.type === "string" ? p.data.bounce.type : ""
    // Only a permanent bounce means the address is dead; a full mailbox or a slow server is not.
    if (kind && !/^permanent$/i.test(kind)) status = "soft_bounced"
    detail = [kind, typeof p.data.bounce?.subType === "string" ? p.data.bounce.subType : "", typeof p.data.bounce?.message === "string" ? p.data.bounce.message : ""].filter(Boolean).join(": ").slice(0, 280) || null
  }
  if (status === "clicked" && typeof p.data.click?.link === "string") detail = p.data.click.link.slice(0, 280)
  return { status, emailId, to, subject: typeof p.data.subject === "string" ? p.data.subject.slice(0, 300) : null, at: typeof p.created_at === "string" ? p.created_at : null, detail }
}

/** Does a recorded bounce / complaint stop this kind of email? A dead address gets nothing; a complaint stops everything but billing and security mail. */
export function suppressedReason(status: string | null | undefined, transactional: boolean): string | null {
  if (status === "bounced") return "suppressed: the address bounced"
  if (status === "complained" && !transactional) return "suppressed: marked as spam"
  return null
}

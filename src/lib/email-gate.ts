import { db } from "@/lib/db"
import { ADMIN_EMAILS, FOUNDER_EMAILS } from "@/lib/billing"
import { realEmail } from "@/lib/sites"
import { GATE_LOOKBACK_MS, gateDecision, inboxKey, isReviewerAddress, isTransactional, type EmailKind, type GateDecision } from "@/lib/email-rules"
import { suppressedReason } from "@/lib/retention/resend-events"

// THE gate every email we send goes through (owner decision 2026-11-30, rules in lib/email-rules.ts):
//   - NO_EMAIL: reviewer / test accounts and test brands get transactional email only.
//   - One non-transactional email per inbox per 20h across ALL kinds (briefing, lifecycle, convert,
//     nurture, recap, ad report, win, alert), never two of one kind in a day, one briefing per 5 days.
//   - Transactional (welcome, payment, invite, security, a report someone asked for, hand-offs the
//     owner sends) always goes out; it is logged but never counted.
// History = the EmailLog table. Skips are logged (console + one "skipped" row per inbox+kind per 20h).
// The low-level senders (lib/resend.ts, lib/email.ts, lib/marketing-email.ts, lib/connector/mail.ts)
// call `gated()`, so a new email can't be added without naming its kind.

export class EmailSkipped extends Error {
  constructor(public reason: string, public kind: EmailKind) {
    super(`email skipped (${kind}): ${reason}`)
    this.name = "EmailSkipped"
  }
}

const extraNoEmail = () => (process.env.NO_EMAIL_ADDRESSES ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)

/**
 * A reviewer / test login: the address pattern (meta-review@, +appreview, webflow-review@ …),
 * NO_EMAIL_ADDRESSES, or a comp-access login that is not a founder (COMP_ACCESS_EMAILS holds the
 * app-store reviewer logins).
 */
export function isReviewer(email: string | null | undefined): boolean {
  if (!email) return false
  const real = realEmail(email).trim().toLowerCase()
  if (isReviewerAddress(real, extraNoEmail())) return true
  return FOUNDER_EMAILS.includes(real) && !ADMIN_EMAILS.includes(real)
}

export type GateCtx = {
  /** The brand (User.id) this email is about, when the caller knows it. */
  userId?: string | null
  subject?: string
  meta?: Record<string, unknown>
}

async function brandFor(to: string, userId?: string | null): Promise<{ id: string; name: string | null; url: string | null } | null> {
  const row = userId
    ? await db.user.findUnique({ where: { id: userId }, select: { id: true, businessName: true, websiteUrl: true } })
    : await db.user.findFirst({ where: { email: { equals: to.trim(), mode: "insensitive" } }, select: { id: true, businessName: true, websiteUrl: true } })
  return row ? { id: row.id, name: row.businessName, url: row.websiteUrl } : null
}

/**
 * Resend told us this address hard-bounced or marked our mail as spam (/api/webhooks/resend writes
 * those rows): a dead address gets nothing more, a complaint stops everything but transactional mail.
 */
async function suppression(inbox: string): Promise<"bounced" | "complained" | null> {
  try {
    const rows = await db.emailLog.findMany({ where: { inbox, status: { in: ["bounced", "complained"] } }, select: { status: true }, take: 5 })
    return rows.some((r) => r.status === "bounced") ? "bounced" : rows.length ? "complained" : null
  } catch {
    return null
  }
}

async function decide(to: string, kind: EmailKind, ctx: GateCtx): Promise<{ decision: GateDecision; inbox: string; userId: string | null }> {
  const inbox = inboxKey(to)
  const stopped = suppressedReason(await suppression(inbox), isTransactional(kind))
  if (stopped) return { decision: { ok: false, reason: stopped }, inbox, userId: ctx.userId ?? null }
  if (isTransactional(kind)) return { decision: { ok: true }, inbox, userId: ctx.userId ?? null }
  try {
    const [brand, rows] = await Promise.all([
      brandFor(to, ctx.userId),
      db.emailLog.findMany({ where: { inbox, status: "sent", createdAt: { gte: new Date(Date.now() - GATE_LOOKBACK_MS) } }, select: { kind: true, createdAt: true } }),
    ])
    const decision = gateDecision({ to, kind, now: Date.now(), brand, reviewer: isReviewer(to), history: rows.map((r) => ({ kind: r.kind, at: r.createdAt.getTime() })) })
    return { decision, inbox, userId: ctx.userId ?? brand?.id ?? null }
  } catch (e) {
    // Can't read the history = can't promise the cap. Hold the email (crons retry); never guess.
    console.error("[email-gate] history unreadable, holding the email:", e instanceof Error ? e.message : e)
    return { decision: { ok: false, reason: "gate unavailable" }, inbox, userId: ctx.userId ?? null }
  }
}

/** Read-only: may this inbox get this kind of email right now? Use before expensive work (AI copy). */
export async function canEmail(to: string, kind: EmailKind, ctx: GateCtx = {}): Promise<GateDecision> {
  return (await decide(to, kind, ctx)).decision
}

async function logSkip(inbox: string, kind: EmailKind, reason: string, ctx: GateCtx, userId: string | null) {
  console.log(`[email-gate] skipped ${kind} to ${inbox}: ${reason}`)
  try {
    const recent = await db.emailLog.findFirst({ where: { inbox, kind, status: "skipped", createdAt: { gte: new Date(Date.now() - 20 * 3_600_000) } }, select: { id: true } })
    if (!recent) await db.emailLog.create({ data: { inbox, kind, status: "skipped", reason: reason.slice(0, 300), subject: ctx.subject?.slice(0, 300) ?? null, userId } })
  } catch { /* the console line is the record */ }
}

// One decision at a time per inbox in this process, so two sends can't both pass the cap.
const chain = new Map<string, Promise<unknown>>()
function locked<T>(inbox: string, fn: () => Promise<T>): Promise<T> {
  const run = (chain.get(inbox) ?? Promise.resolve()).catch(() => undefined).then(fn)
  const tail = run.catch(() => undefined).finally(() => { if (chain.get(inbox) === tail) chain.delete(inbox) })
  chain.set(inbox, tail)
  return run
}

/**
 * Send through the gate: decide, record the send (so a concurrent send sees it), run `send`, and
 * take the record back if the send fails. Throws EmailSkipped when the gate says no.
 */
export async function gated<T>(to: string, kind: EmailKind, ctx: GateCtx, send: () => Promise<T>): Promise<T> {
  return locked(inboxKey(to), async () => {
    const { decision, inbox, userId } = await decide(to, kind, ctx)
    if (!decision.ok) {
      await logSkip(inbox, kind, decision.reason, ctx, userId)
      throw new EmailSkipped(decision.reason, kind)
    }
    let rowId: string | null = null
    try {
      rowId = (await db.emailLog.create({ data: { inbox, kind, status: "sent", subject: ctx.subject?.slice(0, 300) ?? null, userId, ...(ctx.meta ? { meta: ctx.meta as object } : {}) }, select: { id: true } })).id
    } catch (e) {
      // Transactional email must not depend on the log; anything capped must.
      if (!isTransactional(kind)) throw new EmailSkipped("gate unavailable", kind)
      console.error("[email-gate] log write failed:", e instanceof Error ? e.message : e)
    }
    try {
      return await send()
    } catch (e) {
      if (rowId) await db.emailLog.delete({ where: { id: rowId } }).catch(() => undefined)
      throw e
    }
  })
}

/** Our own notices to founders / support (usage, data source, waitlist): logged, never capped. */
export async function noteInternal(to: string | string[], subject: string): Promise<void> {
  const list = Array.isArray(to) ? to : [to]
  await db.emailLog.createMany({ data: list.map((a) => ({ inbox: inboxKey(a), kind: "internal", status: "sent", subject: subject.slice(0, 300) })) }).catch(() => undefined)
}

/** When this inbox last got a "quiet week" briefing note, or null. */
export async function lastQuietBriefing(to: string): Promise<number | null> {
  const row = await db.emailLog.findFirst({ where: { inbox: inboxKey(to), kind: "briefing", status: "sent", meta: { path: ["quiet"], equals: true } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }).catch(() => null)
  return row ? row.createdAt.getTime() : null
}

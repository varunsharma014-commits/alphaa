import { db } from "@/lib/db"
import type { User } from "@prisma/client"
import { compedEmailWhere, isComped, shopifyBilledShop } from "@/lib/billing"
import { isReviewer } from "@/lib/email-gate"
import { isTestBrand } from "@/lib/email-rules"
import type { AgentSettings } from "@/lib/agent/settings"
import { EVENT_TYPE } from "@/lib/track"
import { allRetention } from "./store"
import { subFacts } from "./stripe"
import { answerTrend } from "./loss"
import { cancelScheduled, dunningOpen, pauseState, reasonLabel, risksOf, DAY, REASONS, type Risk, type RetentionState } from "./rules"

// The founders' view of every customer (retention audit #4): one row per paying or comped-real
// brand with what decides whether it stays, and an at-risk flag with the reason. Feeds the daily
// digest email (/api/cron/retention) and /dashboard/admin/health. Test brands and reviewer logins
// are left out. Everything is read from rows that exist; a number that isn't known is null.

export type HealthRow = {
  id: string
  name: string
  email: string
  plan: string
  billing: "stripe" | "shopify" | "comped"
  daysIn: number
  /** Days to the next charge (Stripe only), or null. */
  renewsIn: number | null
  connections: string[]
  lastApprovalAt: string | null
  lastPublishAt: string | null
  approvals14: number
  draftsWaiting: number
  /** "2 of 40 → 5 of 40 (6 checks)" from the weekly question checks, or null. */
  trend: string | null
  trendDir: "up" | "down" | "flat" | null
  payment: "ok" | "failed" | "none"
  state: string | null
  autopilot: boolean
  risks: Risk[]
}

const PUBLISH_TYPES = ["review_reply", "gbp_post", "social_published", "site_change"]
const LIVE = ["active", "trialing", "past_due", "unpaid", "paused"]

export async function healthBrands(): Promise<User[]> {
  const users = await db.user.findMany({
    where: { onboardingCompleted: true, OR: [{ stripeSubscriptionId: { not: null }, subscriptionStatus: { in: LIVE } }, ...compedEmailWhere()] },
    orderBy: { createdAt: "asc" },
    take: 400,
  })
  return users.filter((u) => !isReviewer(u.email) && !isTestBrand({ name: u.businessName, url: u.websiteUrl }))
}

async function rowFor(u: User, s: RetentionState, now: number, withStripe: boolean): Promise<HealthRow> {
  const userId = u.id
  const since14 = new Date(now - 14 * DAY)
  const [integ, social, settingsRow, emailInteg, lastApprove, approvals14, lastPublishRow, lastPublishEvent, gbpDrafts, socialDrafts, siteDrafts, decisions, trend, facts] = await Promise.all([
    db.integration.findUnique({ where: { userId }, select: { gmbLocationId: true, gscSiteUrl: true, gaPropertyId: true } }),
    db.mockActivity.count({ where: { userId, type: "social_account" } }),
    db.mockActivity.findFirst({ where: { userId, type: "agent_settings" }, orderBy: { createdAt: "desc" }, select: { metadata: true } }),
    db.mockActivity.count({ where: { userId, type: "email_integration" } }),
    db.mockActivity.findFirst({ where: { userId, type: EVENT_TYPE, title: "draft_approved" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.mockActivity.count({ where: { userId, type: EVENT_TYPE, title: "draft_approved", createdAt: { gte: since14 } } }),
    db.mockActivity.findFirst({ where: { userId, type: { in: PUBLISH_TYPES } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.mockActivity.findFirst({ where: { userId, type: EVENT_TYPE, title: "published" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    db.gbpPost.count({ where: { userId, status: "draft" } }),
    db.mockActivity.count({ where: { userId, type: "social_post", metadata: { path: ["status"], equals: "draft" } } }),
    db.mockActivity.count({ where: { userId, type: "post_draft", createdAt: { gte: new Date(now - 60 * DAY) }, NOT: { metadata: { path: ["status"], equals: "published" } } } }),
    db.mockActivity.findMany({ where: { userId, type: EVENT_TYPE, title: { in: ["draft_approved", "draft_edited", "draft_deleted"] } }, orderBy: { createdAt: "desc" }, take: 6, select: { title: true } }),
    answerTrend(userId).catch(() => null),
    withStripe && u.stripeSubscriptionId?.startsWith("sub_") ? subFacts(u.stripeSubscriptionId) : Promise.resolve(null),
  ])
  const settings = (settingsRow?.metadata ?? {}) as AgentSettings
  const connections = [
    integ?.gmbLocationId ? "Google listing" : null,
    integ?.gscSiteUrl ? "Search Console" : null,
    integ?.gaPropertyId ? "Analytics" : null,
    settings.wp || settings.site?.platform ? "Website" : settings.tagSeen ? "Site script" : null,
    social ? "Social" : null,
    emailInteg ? "Email platform" : null,
  ].filter((x): x is string => !!x)
  const lastPublish = Math.max(lastPublishRow?.createdAt.getTime() ?? 0, lastPublishEvent?.createdAt.getTime() ?? 0) || null
  const daysIn = (now - u.createdAt.getTime()) / DAY
  const failed = ["past_due", "unpaid"].includes(u.subscriptionStatus) || dunningOpen(s.dunning)
  const cancelling = cancelScheduled(s.cancel, now) || !!facts?.cancelAtPeriodEnd
  const ps = pauseState(s.pause, now)
  const autopilot = !!settings.autoApprove
  const billing = isComped(u.email) ? "comped" : shopifyBilledShop(u) ? "shopify" : "stripe"
  const risks = risksOf({
    daysSinceSignup: daysIn, connections: connections.length, lastApprovalAt: lastApprove?.createdAt.getTime() ?? null, lastPublishAt: lastPublish, autopilot,
    paymentFailed: failed, cancelScheduled: cancelling, paused: ps === "paused",
    recentDecisions: decisions.map((d) => d.title.replace("draft_", "")), now,
  })
  const endsAt = s.cancel?.endsAt ?? (facts?.endsAt ? new Date(facts.endsAt).toISOString() : null)
  const short = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
  const state = cancelling ? `Cancels${endsAt ? ` ${short(endsAt)}` : ""}${s.cancel?.reason ? `: ${reasonLabel(s.cancel.reason)}` : ""}`
    : ps === "paused" ? `Paused until ${short(s.pause!.resumesAt)}`
    : ps === "scheduled" ? `Pause starts ${short(s.pause!.startsAt)}`
    : null
  return {
    id: u.id,
    name: u.businessName?.trim() || u.websiteUrl || u.email,
    email: u.email,
    plan: billing === "comped" ? `${u.plan === "none" ? "full access" : u.plan} (no charge)` : u.plan,
    billing,
    daysIn: Math.floor(daysIn),
    renewsIn: facts?.periodEnd && !cancelling && ps !== "paused" ? Math.max(0, Math.ceil((facts.periodEnd - now) / DAY)) : null,
    connections,
    lastApprovalAt: lastApprove?.createdAt.toISOString() ?? null,
    lastPublishAt: lastPublish ? new Date(lastPublish).toISOString() : null,
    approvals14,
    draftsWaiting: gbpDrafts + socialDrafts + siteDrafts,
    trend: trend ? (trend.checks > 1 ? `${trend.first.named} of ${trend.first.answers} → ${trend.latest.named} of ${trend.latest.answers} (${trend.checks} checks)` : `${trend.latest.named} of ${trend.latest.answers} (1 check)`) : null,
    trendDir: trend && trend.checks > 1 ? (rate(trend.latest) > rate(trend.first) ? "up" : rate(trend.latest) < rate(trend.first) ? "down" : "flat") : null,
    payment: billing === "comped" ? "none" : failed ? "failed" : "ok",
    state,
    autopilot,
    risks,
  }
}
const rate = (p: { named: number; answers: number }) => (p.answers ? p.named / p.answers : 0)

export async function healthRows(o: { withStripe?: boolean } = {}): Promise<HealthRow[]> {
  const [brands, states] = await Promise.all([healthBrands(), allRetention()])
  const now = Date.now()
  const out: HealthRow[] = []
  for (let i = 0; i < brands.length; i += 5) {
    out.push(...(await Promise.all(brands.slice(i, i + 5).map((u) => rowFor(u, states.get(u.id) ?? {}, now, o.withStripe ?? true)))))
  }
  // At risk first, then the newest customers.
  return out.sort((a, b) => b.risks.length - a.risks.length || a.daysIn - b.daysIn)
}

// ── Funnel, cancel reasons, email stats (the admin page) ─────────────────────

export type Funnel = { paying: number; connected: number; approved: number; published: number }

/** How many of today's brands reached each activation step (events since 2026-11-30, older work from its own rows). */
export async function activationFunnel(rows: HealthRow[]): Promise<Funnel> {
  const ids = rows.map((r) => r.id)
  if (!ids.length) return { paying: 0, connected: 0, approved: 0, published: 0 }
  const [approved, published] = await Promise.all([
    db.mockActivity.findMany({ where: { userId: { in: ids }, type: EVENT_TYPE, title: "draft_approved" }, distinct: ["userId"], select: { userId: true } }),
    db.mockActivity.findMany({ where: { userId: { in: ids }, OR: [{ type: EVENT_TYPE, title: "published" }, { type: { in: PUBLISH_TYPES } }] }, distinct: ["userId"], select: { userId: true } }),
  ])
  return { paying: rows.length, connected: rows.filter((r) => r.connections.length > 0).length, approved: approved.length, published: published.length }
}

export type EventCount = { name: string; count: number; brands: number }
export async function eventCounts(days = 30): Promise<EventCount[]> {
  const rows = await db.mockActivity.groupBy({ by: ["title", "userId"], where: { type: EVENT_TYPE, createdAt: { gte: new Date(Date.now() - days * DAY) } }, _count: { _all: true } })
  const by = new Map<string, EventCount>()
  for (const r of rows) {
    const e = by.get(r.title) ?? { name: r.title, count: 0, brands: 0 }
    e.count += r._count._all
    e.brands += 1
    by.set(r.title, e)
  }
  return [...by.values()].sort((a, b) => b.count - a.count)
}

export type ReasonCount = { reason: string; label: string; count: number; stayed: number; cancelled: number }
export function reasonCounts(states: Map<string, RetentionState>, days = 90): ReasonCount[] {
  const since = Date.now() - days * DAY
  const out = new Map<string, ReasonCount>(REASONS.map((r) => [r.key, { reason: r.key, label: r.label, count: 0, stayed: 0, cancelled: 0 }]))
  for (const s of states.values()) {
    for (const r of s.reasons ?? []) {
      if (Date.parse(r.at) < since) continue
      const c = out.get(r.reason)
      if (!c) continue
      c.count++
      if (r.outcome === "cancelled") c.cancelled++
      else if (r.outcome) c.stayed++
    }
  }
  return [...out.values()].filter((c) => c.count > 0).sort((a, b) => b.count - a.count)
}

export type EmailStat = { kind: string; sent: number; delivered: number; opened: number; clicked: number; bounced: number; complained: number; skipped: number }
const STATUSES = ["sent", "delivered", "opened", "clicked", "bounced", "complained", "skipped"] as const

/** Per kind of email in the last N days: sends from the gate's log, the rest from Resend's webhook. Opens and clicks count each email once. */
export async function emailStats(days = 30): Promise<EmailStat[]> {
  const rows = await db.emailLog.groupBy({ by: ["kind", "status"], where: { createdAt: { gte: new Date(Date.now() - days * DAY) } }, _count: { _all: true } })
  const by = new Map<string, EmailStat>()
  for (const r of rows) {
    if (!(STATUSES as readonly string[]).includes(r.status)) continue
    const e = by.get(r.kind) ?? { kind: r.kind, sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, complained: 0, skipped: 0 }
    e[r.status as (typeof STATUSES)[number]] += r._count._all
    by.set(r.kind, e)
  }
  return [...by.values()].sort((a, b) => b.sent - a.sent)
}

/** Addresses that will not be emailed again (hard bounce or spam complaint). */
export async function suppressedCount(): Promise<number> {
  const rows = await db.emailLog.findMany({ where: { status: { in: ["bounced", "complained"] } }, distinct: ["inbox"], select: { inbox: true } })
  return rows.length
}

// ── The daily digest ─────────────────────────────────────────────────────────

const ago = (iso: string | null, now: number) => (iso ? `${Math.floor((now - Date.parse(iso)) / DAY)}d ago` : "never")

export function digestCopy(rows: HealthRow[], now = Date.now()): { subject: string; lines: string[] } {
  const risky = rows.filter((r) => r.risks.length)
  const line = (r: HealthRow) =>
    `- ${r.name} · ${r.plan} · day ${r.daysIn}${r.renewsIn !== null ? ` · renews in ${r.renewsIn}d` : ""} · ${r.connections.length} connected · approved ${ago(r.lastApprovalAt, now)} · published ${ago(r.lastPublishAt, now)} · ${r.draftsWaiting} waiting${r.trend ? ` · AI answers ${r.trend}` : ""}${r.state ? ` · ${r.state}` : ""}${r.risks.length ? ` · AT RISK: ${r.risks.map((x) => x.text).join("; ")}` : ""}`
  const lines = [
    `${rows.length} brand${rows.length === 1 ? "" : "s"}, ${risky.length} at risk.`,
    ...(risky.length ? ["At risk:"] : []),
    ...risky.map(line),
    ...(rows.length > risky.length ? ["Doing fine:"] : []),
    ...rows.filter((r) => !r.risks.length).map(line),
  ]
  return { subject: `Customer health: ${risky.length} at risk of ${rows.length}`, lines }
}

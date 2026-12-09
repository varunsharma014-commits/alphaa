import { createHmac, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import { logActivity } from "@/lib/activity"
import type { Prisma } from "@prisma/client"

// One-click unsubscribe for marketing email (scan-lead nurture, abandoned
// checkout). No schema change: suppression lives in ScanLead.ogData.nurture
// for leads, and as a MockActivity row (type "email_unsubscribed") for users.
//
// A link identifies a *subject*: "l_<scanLeadId>" or "u_<userId>". The email
// address never appears in the URL; the token is an HMAC over the subject and
// the address it was sent to, so a link can't be forged or replayed for
// someone else. Same signing key as scan-token.ts (CRON_SECRET); without it we
// fail closed and issue no links (and the senders then send nothing).

const UNSUB_TYPE = "email_unsubscribed"

function key(): string | null {
  const s = process.env.CRON_SECRET
  return s && s.length >= 16 ? s : null
}

const base = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"

export function makeUnsubToken(subject: string, email: string): string | null {
  const k = key()
  if (!k) return null
  return createHmac("sha256", k)
    .update(`unsub:${subject}:${email.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 32)
}

function verify(subject: string, email: string, token: string): boolean {
  const expected = makeUnsubToken(subject, email)
  if (!expected) return false
  const a = Buffer.from(expected)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export interface UnsubLinks {
  /** Human link for the email footer: a page that confirms in plain words. */
  pageUrl: string
  /** RFC 8058 one-click target for the List-Unsubscribe header (POST). */
  oneClickUrl: string
}

/**
 * Review-request recipients (a business's own customer) have no lead or
 * account with us; only a one-way fingerprint of their address is kept. Their
 * subject is "r_<userId>.<fingerprint>", signed over a fixed marker.
 */
const REVIEW_MARK = "review-request"
const REVIEW_OPTOUT = "review_request_optout"
export function reviewRequestUnsubLinks(userId: string, fingerprint: string): UnsubLinks | null {
  return unsubscribeLinks(`r_${userId}.${fingerprint}`, REVIEW_MARK)
}

/** True when this person (by fingerprint) opted out of review requests sent through Agent Winnie, for any business. */
export async function reviewRequestOptedOut(fingerprint: string): Promise<boolean> {
  const hit = await db.mockActivity.findFirst({ where: { type: REVIEW_OPTOUT, metadata: { path: ["to"], equals: fingerprint } }, select: { id: true } })
  return Boolean(hit)
}

/**
 * Email outreach recipients (a business's own customers, lib/email-campaigns): subject
 * "c_<userId>.<fingerprint>", signed over a fixed marker. Opting out is per business.
 */
const CAMPAIGN_MARK = "email-campaign"
export function campaignUnsubLinks(userId: string, fingerprint: string): UnsubLinks | null {
  return unsubscribeLinks(`c_${userId}.${fingerprint}`, CAMPAIGN_MARK)
}

/** The business name behind a campaign unsubscribe link, for the confirmation page. Null if it isn't one. */
export async function campaignUnsubBusiness(subject: string): Promise<string | null> {
  const c = /^c_([a-z0-9]{10,64})\.[a-f0-9]{64}$/i.exec(subject)
  if (!c) return null
  const u = await db.user.findUnique({ where: { id: c[1] }, select: { businessName: true } })
  return u?.businessName?.trim() || "this business"
}

/**
 * A team member's own copy of the Monday report: subject "m_<TeamMember.id>", signed over the
 * member's address. Unsubscribing switches the report off for that person on every brand they
 * help with (TeamMember.briefing); the owner's own emails are untouched.
 */
export function memberUnsubLinks(memberId: string, email: string): UnsubLinks | null {
  return unsubscribeLinks(`m_${memberId}`, email)
}

/**
 * The extra address an owner typed for the monthly ad report: subject "a_<userId>", signed over
 * that address. Unsubscribing removes the address from that business's report.
 */
export function adReportUnsubLinks(userId: string, email: string): UnsubLinks | null {
  return unsubscribeLinks(`a_${userId}`, email)
}

/** What a signed link stops, for the confirmation page. */
export function unsubKind(subject: string): "campaign" | "review" | "member" | "ad_report" | "account" {
  return subject.startsWith("c_") ? "campaign" : subject.startsWith("r_") ? "review" : subject.startsWith("m_") ? "member" : subject.startsWith("a_") ? "ad_report" : "account"
}

export function unsubscribeLinks(subject: string, email: string): UnsubLinks | null {
  const t = makeUnsubToken(subject, email)
  if (!t) return null
  const q = `s=${encodeURIComponent(subject)}&t=${t}`
  return { pageUrl: `${base()}/unsubscribe?${q}`, oneClickUrl: `${base()}/api/unsubscribe?${q}` }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

/** Merge a patch into ogData.nurture without touching any other key. */
export function mergeNurture(ogData: unknown, patch: Record<string, unknown>): Prisma.InputJsonValue {
  const og = isRecord(ogData) ? { ...ogData } : {}
  const prev = isRecord(og.nurture) ? og.nurture : {}
  return { ...og, nurture: { ...prev, ...patch } } as Prisma.InputJsonValue
}

export function leadIsUnsubscribed(ogData: unknown): boolean {
  return isRecord(ogData) && isRecord(ogData.nurture) && ogData.nurture.unsubscribed === true
}

/** Resolve a signed link to the address it was sent to, or null if invalid. */
async function resolve(subject: string, token: string): Promise<string | null> {
  if (!/^[lu]_[a-z0-9]{10,64}$/i.test(subject) || !/^[a-f0-9]{32}$/.test(token)) return null
  const id = subject.slice(2)
  const email =
    subject[0] === "l"
      ? (await db.scanLead.findUnique({ where: { id }, select: { email: true } }))?.email
      : (await db.user.findUnique({ where: { id }, select: { email: true } }))?.email
  if (!email) return null
  return verify(subject, email, token) ? email.trim().toLowerCase() : null
}

/**
 * Suppress every marketing email to the address behind a signed link: all of
 * its scan leads (read-modify-write per row so other ogData keys survive) and
 * any account with that address. Idempotent. Returns false for a bad link.
 */
export async function unsubscribeBySignedLink(subject: string, token: string): Promise<boolean> {
  const c = /^c_([a-z0-9]{10,64})\.([a-f0-9]{64})$/i.exec(subject)
  if (c) {
    if (!/^[a-f0-9]{32}$/.test(token) || !verify(subject, CAMPAIGN_MARK, token)) return false
    const owner = await db.user.findUnique({ where: { id: c[1] }, select: { id: true } })
    if (!owner) return false
    const { optOut } = await import("@/lib/email-campaigns/store")
    await optOut(owner.id, c[2])
    return true
  }
  const r = /^r_([a-z0-9]{10,64})\.([a-f0-9]{64})$/i.exec(subject)
  if (r) {
    if (!/^[a-f0-9]{32}$/.test(token) || !verify(subject, REVIEW_MARK, token)) return false
    const [, userId, to] = r
    if (await reviewRequestOptedOut(to)) return true
    const owner = await db.user.findUnique({ where: { id: userId }, select: { id: true } })
    if (!owner) return false
    await db.mockActivity.create({ data: { userId, type: REVIEW_OPTOUT, title: "A customer opted out of review request emails", metadata: { to } } })
    return true
  }
  const m = /^m_([a-z0-9]{10,64})$/i.exec(subject)
  if (m) {
    if (!/^[a-f0-9]{32}$/.test(token)) return false
    const member = await db.teamMember.findUnique({ where: { id: m[1] }, select: { email: true } })
    if (!member?.email || !verify(subject, member.email, token)) return false
    await db.teamMember.updateMany({ where: { email: member.email }, data: { briefing: false } })
    return true
  }
  const a = /^a_([a-z0-9]{10,64})$/i.exec(subject)
  if (a) {
    if (!/^[a-f0-9]{32}$/.test(token)) return false
    const { getAgentSettings, saveAgentSettings } = await import("@/lib/agent/settings")
    const mail = (await getAgentSettings(a[1])).adReportMail
    // Already removed (or replaced by another address): the link has done its job.
    if (!mail?.to) return true
    if (!verify(subject, mail.to, token)) return false
    await saveAgentSettings(a[1], { adReportMail: { ...mail, to: null } })
    return true
  }
  const email = await resolve(subject, token)
  if (!email) return false
  const now = new Date().toISOString()

  const leads = await db.scanLead.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, ogData: true },
  })
  for (const lead of leads) {
    if (leadIsUnsubscribed(lead.ogData)) continue
    await db.scanLead
      .update({ where: { id: lead.id }, data: { ogData: mergeNurture(lead.ogData, { unsubscribed: true, unsubscribedAt: now }) } })
      .catch((e) => console.error("[unsubscribe] lead update failed", lead.id, e))
  }

  const users = await db.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  })
  for (const u of users) {
    const already = await db.mockActivity.findFirst({ where: { userId: u.id, type: UNSUB_TYPE }, select: { id: true } })
    if (!already) {
      await logActivity(u.id, UNSUB_TYPE, "You unsubscribed from marketing email", "Account and billing email still arrives.")
    }
  }
  return true
}

/** True when this address opted out anywhere (any lead or any account). */
export async function isEmailSuppressed(email: string): Promise<boolean> {
  const address = email.trim().toLowerCase()
  const leads = await db.scanLead.findMany({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { ogData: true },
  })
  if (leads.some((l) => leadIsUnsubscribed(l.ogData))) return true
  const hit = await db.mockActivity.findFirst({
    where: { type: UNSUB_TYPE, user: { email: { equals: address, mode: "insensitive" } } },
    select: { id: true },
  })
  return Boolean(hit)
}

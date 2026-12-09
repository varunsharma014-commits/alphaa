import React from "react"
import { db } from "@/lib/db"
import { ADMIN_EMAILS } from "@/lib/billing"
import { sendEmail } from "@/lib/resend"
import { mailingAddress, sendMarketingEmail } from "@/lib/marketing-email"
import { isEmailSuppressed, unsubscribeLinks } from "@/lib/unsubscribe"
import { EmailSkipped } from "@/lib/email-gate"
import type { EmailKind } from "@/lib/email-rules"
import NoticeEmail from "@/emails/NoticeEmail"
import NurtureEmail from "@/emails/NurtureEmail"
import { changesSince } from "@/lib/product-changes"
import { founderCopy, winbackCopy, type AccountLine, type Notice } from "./copy"
import { lossFor, lossLines } from "./loss"
import { DAY, type Churn } from "./rules"

// Sends for the retention emails. Everything goes through the shared gate (lib/email-gate.ts) by
// way of the gated senders: billing notices are transactional (`payment`, `billing_notice`), the
// win-back series is capped marketing email (`winback`, footer + one-click unsubscribe), and notes
// to the founders are `internal`.

type Owner = { id: string; email: string; fullName: string | null }
const firstName = (u: Owner) => u.fullName?.trim().split(/\s+/)[0] || null
export const appBase = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
export const billingUrl = () => `${appBase()}/dashboard/settings/billing`

/** A billing notice to the owner. True when it was handed to Resend. */
export async function sendNotice(user: Owner, kind: Extract<EmailKind, "payment" | "billing_notice">, n: Notice): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) return false
  const sent = await sendEmail({ to: user.email, subject: n.subject, kind, userId: user.id, react: React.createElement(NoticeEmail, { preview: n.preview, firstName: firstName(user), paragraphs: n.paragraphs, bullets: n.bullets, button: n.button, after: n.after }) })
  return !!sent
}

/** A note to the founders (ADMIN_EMAILS only, never the comp list). Never throws. */
export async function notifyFounders(note: { subject: string; lines: string[] }): Promise<void> {
  if (!process.env.RESEND_API_KEY) return
  for (const to of ADMIN_EMAILS) {
    await sendEmail({ to, subject: note.subject, kind: "internal", react: React.createElement(NoticeEmail, { preview: note.lines[0] ?? note.subject, plain: true, paragraphs: note.lines.filter(Boolean).map((l) => (l.startsWith("- ") ? `• ${l.slice(2)}` : l)), button: { label: "Open the health page", url: `${appBase()}/dashboard/admin/health` } }) }).catch(() => undefined)
  }
}

export async function accountLine(userId: string): Promise<AccountLine | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, businessName: true, websiteUrl: true, plan: true, createdAt: true } })
  if (!u) return null
  return { business: u.businessName?.trim() || null, email: u.email, website: u.websiteUrl, plan: u.plan, daysIn: Math.floor((Date.now() - u.createdAt.getTime()) / DAY) }
}

/** Tell the founders about something on an account, with the account's real numbers when asked. */
export async function founderNote(userId: string, kind: Parameters<typeof founderCopy>[0], o: Parameters<typeof founderCopy>[2] & { withSummary?: boolean } = {}): Promise<void> {
  try {
    const a = await accountLine(userId)
    if (!a) return
    let summary: string[] | undefined
    if (o.withSummary) {
      const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, createdAt: true } })
      if (u) summary = lossLines(await lossFor(u))
    }
    await notifyFounders(founderCopy(kind, a, { ...o, summary }))
  } catch (e) {
    console.error("[retention] founder note", kind, e instanceof Error ? e.message : e)
  }
}

export type WinbackResult = "sent" | "held" | "no_address" | "unsubscribed" | "failed"

/** One win-back email (day 30, 60 or 90). Held by the cap = try again tomorrow. */
export async function sendWinback(user: Owner & { businessName: string | null; createdAt: Date }, churn: Churn, step: number, dryRun = false): Promise<WinbackResult> {
  const address = mailingAddress()
  if (!address || !process.env.RESEND_API_KEY) return "no_address"
  if (await isEmailSuppressed(user.email)) return "unsubscribed"
  const unsub = unsubscribeLinks(`u_${user.id}`, user.email)
  if (!unsub) return "no_address"
  const plan = /growth/i.test(churn.plan ?? "") ? "growth" : /pro|full/i.test(churn.plan ?? "") ? "pro" : "starter"
  const loss = await lossFor(user)
  const copy = winbackCopy(step, {
    business: user.businessName,
    plan,
    changes: changesSince(Date.parse(churn.at), churn.plan),
    saved: lossLines({ ...loss, waiting: null }),
    backUrl: `${appBase()}/onboarding?plan=${plan === "growth" ? "pro" : plan}`,
  })
  if (dryRun) return "sent"
  try {
    await sendMarketingEmail({
      kind: "winback", userId: user.id, to: user.email, subject: copy.subject, unsub, meta: { step },
      react: React.createElement(NurtureEmail, { preview: copy.preview, blocks: copy.blocks, cta: copy.cta, after: copy.after, footer: { reason: "You’re getting this because you had an Agent Winnie plan.", address, unsubscribeUrl: unsub.pageUrl } }),
    })
    return "sent"
  } catch (e) {
    if (e instanceof EmailSkipped) return "held"
    console.error("[retention] win-back", user.id, e instanceof Error ? e.message : e)
    return "failed"
  }
}

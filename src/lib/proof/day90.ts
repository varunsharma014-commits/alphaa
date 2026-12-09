// The day-90 report: EVERY customer gets one, whether or not the guarantee applies. Before and after
// from the signup baseline, how often AI named them across the 90 days, whether the guarantee
// applies (the credit is issued automatically, lib/guarantee.ts) and what is next. One MockActivity
// row (type "day90_report") per brand = the in-app card (Briefing for 30 days, Reports for good)
// and the email (emails/Day90Email.tsx). Run daily from /api/cron/guarantee; idempotent.
import React from "react"
import { db } from "@/lib/db"
import { applyGuarantee, guaranteeVerdict, type GuaranteeFacts } from "@/lib/guarantee"
import { isComped } from "@/lib/billing"
import { ensureBaseline, sinceJoined } from "./baseline"
import { answersBetween, upcomingCounts } from "./measure"
import { GUARANTEE_DAYS, guaranteeRule, guaranteeWindow } from "./rules"
import { nextLines } from "./recap-rules"
import { day90Subject, guaranteeText, type Day90 } from "./day90-rules"

export type { Day90 }

export const DAY90 = "day90_report"
const DAY = 86_400_000
/** How long I keep trying to send the email when the shared gate holds it (one email per inbox per 20h). */
const EMAIL_RETRY_DAYS = 10

const dollars = (cents: number) => (cents / 100).toFixed(2).replace(/\.00$/, "")

export async function getDay90(userId: string): Promise<{ id: string; report: Day90 } | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: DAY90 }, orderBy: { createdAt: "asc" }, select: { id: true, metadata: true } })
  return row?.metadata ? { id: row.id, report: row.metadata as unknown as Day90 } : null
}

export type Day90Result = { userId: string; status: "early" | "late" | "none" | "made" | "emailed" | "held" | "done" | "error"; credited?: boolean; reason?: string }

/**
 * One brand's day-90 pass. Makes the report once the first 90 days are over (applying the guarantee
 * credit when the rule says so), then sends the email; a held email is retried on later days.
 * `dryRun`: decides and reports, writes and sends nothing (and never credits).
 */
export async function runDay90(userId: string, opts: { dryRun?: boolean } = {}): Promise<Day90Result> {
  try {
    let have = await getDay90(userId)
    if (have?.report.emailed) return { userId, status: "done" }
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, fullName: true, businessName: true, websiteUrl: true, stripeSubscriptionId: true } })
    if (!user) return { userId, status: "none", reason: "no user" }

    if (!have) {
      // Where are they against day 90? Paid plans: the subscription's own start. Comped: the baseline's.
      const paid = !!user.stripeSubscriptionId
      let facts: GuaranteeFacts | null = null
      let guarantee: Day90["guarantee"] = null
      let credited = false
      if (paid) {
        const v = await guaranteeVerdict(userId)
        if (!v.eligible && v.stage !== "due") return { userId, status: v.stage === "early" ? "early" : v.stage === "late" ? "late" : "none", reason: v.reason }
        if (opts.dryRun) return { userId, status: "made", credited: v.eligible, reason: `dry run: ${v.eligible ? "the guarantee applies" : v.reason}` }
        if (v.eligible) {
          const done = await applyGuarantee(userId)
          if (!done.eligible) return { userId, status: "error", reason: `credit not applied: ${done.reason}` }
          facts = done
          credited = true
          const via = done.shop ? "shopify" as const : done.wix ? "wix" as const : "stripe" as const
          guarantee = { applies: true, credited: dollars(done.amountCents), via, text: guaranteeText({ applies: true, credited: dollars(done.amountCents), via }) }
        } else {
          facts = v.facts ?? null
          if (!facts) return { userId, status: "none", reason: v.reason }
          // Credited before this report existed (the daily cron, or the older rule): say so.
          const c = v.credited ? { credited: dollars(v.credited.amountCents), via: v.credited.via } : null
          const applies = !!c || guaranteeRule(facts).applies
          guarantee = { applies, credited: c?.credited ?? null, via: c?.via ?? null, text: guaranteeText({ applies, credited: c?.credited ?? null, via: c?.via ?? null }) }
        }
      } else {
        if (!isComped(user.email)) return { userId, status: "none", reason: "no subscription" }
        const base = await ensureBaseline(userId)
        if (!base) return { userId, status: "none", reason: "no baseline" }
        const stage = guaranteeWindow(new Date(base.startedAt))
        if (stage !== "due") return { userId, status: stage }
        if (opts.dryRun) return { userId, status: "made", reason: "dry run: comped, no guarantee" }
        const start = new Date(base.startedAt)
        const t = await answersBetween(userId, start, new Date(start.getTime() + GUARANTEE_DAYS * DAY))
        facts = { start, ...t }
      }
      await ensureBaseline(userId)
      const [since, up] = await Promise.all([sinceJoined(userId, { fresh: true }), upcomingCounts(userId)])
      const report: Day90 = {
        at: new Date().toISOString(),
        startedAt: facts.start.toISOString(),
        rows: since?.rows ?? [],
        engines: (since?.engines ?? []).map((e) => ({ name: e.name, before: e.before, now: e.now })),
        named: facts.named,
        asked: facts.asked,
        line: guaranteeRule(facts).line,
        guarantee,
        next: nextLines({ ...up, nextCheckDay: "Wednesday" }),
        emailed: false,
      }
      const row = await db.mockActivity.create({ data: { userId, type: DAY90, title: "Your first 90 days", metadata: report as unknown as object } })
      have = { id: row.id, report }
      if (opts.dryRun) return { userId, status: "made", credited }
    }

    // The email. A credit is a billing notice (always sent); the plain report goes through the cap.
    if (opts.dryRun) return { userId, status: "held", reason: "dry run" }
    if (Date.now() - Date.parse(have.report.at) > EMAIL_RETRY_DAYS * DAY) return { userId, status: "done", reason: "email window passed" }
    const sent = await sendDay90(user, have.report)
    if (!sent.ok) return { userId, status: "held", reason: sent.reason }
    await db.mockActivity.update({ where: { id: have.id }, data: { metadata: { ...have.report, emailed: true } as unknown as object } })
    return { userId, status: "emailed", credited: !!have.report.guarantee?.credited }
  } catch (e) {
    console.error("[day90]", userId, e instanceof Error ? e.message : e)
    return { userId, status: "error", reason: e instanceof Error ? e.message : String(e) }
  }
}

async function sendDay90(user: { id: string; email: string; fullName: string | null; businessName: string | null; websiteUrl: string | null }, report: Day90): Promise<{ ok: true } | { ok: false; reason: string }> {
  const [{ footerAddress, sendMarketingEmail }, { isEmailSuppressed, unsubscribeLinks }, { EmailSkipped }, { brandLabel }, { default: Day90Email }] = await Promise.all([
    import("@/lib/marketing-email"), import("@/lib/unsubscribe"), import("@/lib/email-gate"), import("@/lib/email-rules"), import("@/emails/Day90Email"),
  ])
  const credit = !!report.guarantee?.credited
  // An unsubscribed owner still gets the billing notice about their credit, not the plain report.
  if (!credit && (await isEmailSuppressed(user.email))) return { ok: false, reason: "unsubscribed" }
  const unsub = unsubscribeLinks(`u_${user.id}`, user.email)
  if (!unsub) return { ok: false, reason: "no signing key" }
  const base = process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
  const react = React.createElement(Day90Email, {
    firstName: user.fullName?.trim().split(/\s+/)[0] || null,
    brand: brandLabel(user.businessName, user.websiteUrl),
    report,
    reportUrl: `${base}/dashboard/reports#day90`,
    footer: { address: footerAddress(), unsubscribeUrl: unsub.pageUrl },
  })
  try {
    await sendMarketingEmail({ kind: credit ? "billing_notice" : "day90_report", userId: user.id, to: user.email, subject: day90Subject(report), react, unsub })
    return { ok: true }
  } catch (e) {
    if (e instanceof EmailSkipped) return { ok: false, reason: e.reason }
    throw e
  }
}

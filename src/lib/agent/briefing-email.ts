import { buildBriefing } from "@/lib/agent/briefing"
import { approveUrl } from "@/lib/approve-token"
import { getHero } from "@/lib/agent/hero"
import type { BriefingEmailProps } from "@/emails/BriefingEmail"
import { db } from "@/lib/db"
import { brandLabel, didLine, previewLine, standingLine, type BrandWeek } from "@/lib/email-rules"
import { emailExtras, emailPlan } from "@/lib/approve-links"

// Turns the dashboard briefing into the weekly email: each item waiting for the
// owner gets a signed no-login "Approve & publish" link (lib/approve-token.ts).
// One email per PERSON per week: lib/agent/briefing-send.ts groups brands by inbox and uses
// `week` (what was done, what needs an OK) to pick single / digest / quiet week / nothing.

const base = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
const weekday = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })

export type BriefingBuilt = Omit<BriefingEmailProps, "footer"> & { week: BrandWeek }

/**
 * `member`: a team member's copy (lib/team). Their approve links name them, so /approve uses
 * their current role; a creator's copy has no approve links (they can't approve).
 * `extra.delta`: this week's change per AI name (from WeeklyReport.visibilityDelta), for the
 * "started / stopped this week" part of the standing line.
 */
export async function briefingEmailProps(userId: string, firstName: string | null, member?: { id: string; canApprove: boolean }, extra?: { delta?: Record<string, number> | null }): Promise<BriefingBuilt | null> {
  const b = await buildBriefing(userId)
  if (!b) return null
  const row = await db.user.findUnique({ where: { id: userId }, select: { id: true, plan: true, email: true, businessName: true, websiteUrl: true } })
  const brand = brandLabel(row?.businessName, row?.websiteUrl)
  // Finished work waiting for a yes (a reply, a Google post, a website post). Setup steps and
  // fixes are listed too, but they are not "needs your OK".
  // Social posts and the customer email can be approved from the email too (2026-11-30), and a
  // week's plan with 2+ pieces waiting gets ONE "Approve this week's plan" link (owner copies and
  // people who may publish only: the plan publishes several things at once).
  const mayApprove = !member || member.canApprove
  const [extras, planRow] = row ? await Promise.all([emailExtras(row).catch(() => []), emailPlan(userId).catch(() => null)]) : [[], null]
  const plan = planRow && !member ? { url: approveUrl(userId, "plan", planRow.runId), count: planRow.count, summary: planRow.summary } : null
  const needsOk = b.inbox.filter((it) => (it.kind === "review" || it.kind === "gbp" || it.kind === "post") && !!it.text).length + extras.length
  const week: BrandWeek = { brandId: userId, brand, done: b.ledger.length, needsOk, everChecked: b.lights.some((l) => l.light !== "unknown") }
  const standing = standingLine(b.lights.map((l) => ({ name: l.name, light: l.light })), extra?.delta ?? null)
  const dashboardUrl = `${base()}/briefing`
  // Same top number as the dashboard: people AI sent them in the last 30 days, and what one customer is worth.
  const hero = await Promise.race([getHero(userId).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 20_000))])
  const v = hero?.visitors
  // Growth with ads: what the ads brought in last week, tracked sales only (lib/roas).
  const roas = await import("@/lib/roas/sources").then((m) => m.roasEmailLine(userId)).catch(() => null)
  // Proof of value (lib/proof): milestones reached in the last 7 days (each with its share card) and
  // the honest hours line for the week (minutes per job x what the ledger shows; never revenue).
  const [milestones, hoursLine] = await Promise.all([
    import("@/lib/wins").then((m) => m.recentMilestones(userId, 7, 2)).then((list) => list.map((x) => ({ title: x.title, shareUrl: x.shareUrl }))).catch(() => []),
    Promise.all([import("@/lib/proof/measure"), import("@/lib/proof/rules")]).then(async ([m, r]) => r.hoursOf(await m.jobCounts(userId, new Date(Date.now() - 7 * 86_400_000), new Date()), { period: "this week" }).line).catch(() => null),
  ])
  const isQuiet = week.done === 0 && needsOk === 0
  const quietNote = isQuiet
    ? await Promise.all([import("@/lib/agent/weekly-note"), import("@/lib/agent/weekly-note-data")]).then(async ([w, d]) => {
        const f = await d.quietFacts(userId, { out: 0, checked: false, named: [] })
        if (f) week.next = w.quietSubjectLine(f) // the subject says the same next step (lib/email-rules.ts briefingSubject)
        return f ? w.quietAction(f) : null
      }).catch(() => null)
    : null
  const result = [
    v && v.total > 0 ? `${v.total} ${v.total === 1 ? "person" : "people"} found you through AI in the last 30 days${v.prev !== null && v.total > v.prev ? `, up ${v.total - v.prev} from the month before` : ""}.` : null,
    hero?.value && hero.paysFor && hero.paysFor >= 1 ? `One new customer is worth about $${hero.value.amount.toLocaleString("en-US")} to you, so just one pays for ${hero.paysFor > 24 ? "Agent Winnie for years" : hero.paysFor === 1 ? "a month of Agent Winnie" : `${hero.paysFor} months of Agent Winnie`}.` : null,
    roas,
  ].filter(Boolean).join(" ") || null
  return {
    week,
    brand,
    lead: didLine(week),
    standing,
    preview: previewLine({ firstDone: b.ledger[0]?.text ?? null, done: week.done, needsOk, standing }),
    quiet: isQuiet,
    quietNote,
    firstName: firstName ?? b.firstName,
    headline: b.headline,
    lights: b.lights.map((l) => ({ name: l.name, light: l.light })),
    plan: [b.rivalLine, b.planLine].filter(Boolean).join(" ") || null,
    seo: await import("@/lib/agent/seo-notes").then((m) => m.seoNotes(userId)).catch(() => [] as string[]),
    result,
    asOf: `${b.asOf ? `As of ${weekday(b.asOf)}’s check. ` : ""}I check all four again ${weekday(b.nextCheck)}.`,
    weekPlan: plan?.url ? { url: plan.url, count: plan.count, summary: plan.summary } : null,
    inbox: [...b.inbox.map((it) => {
      if (it.kind === "review" || it.kind === "gbp" || it.kind === "post") {
        return {
          needsOk: !!it.text,
          title: it.title,
          quote: it.kind === "review" ? it.quote : null,
          text: it.text,
          approveUrl: it.text && (!member || member.canApprove) ? approveUrl(userId, it.kind, it.id, member?.id) : null,
          openUrl: dashboardUrl,
          openLabel: "Open Agent Winnie",
        }
      }
      if (it.kind === "connect") return { title: it.title, text: it.text, openUrl: `${base()}${it.href}`, openLabel: it.cta }
      return { title: it.title, text: it.text, openUrl: `${dashboardUrl}?ask=${it.topic}`, openLabel: it.cta ?? "Show me the fix" }
    }), ...extras.map((x) => ({
      needsOk: true,
      title: x.title,
      text: x.text,
      approveUrl: mayApprove ? approveUrl(userId, x.kind, x.id, member?.id) : null,
      approveLabel: x.kind === "email" ? "Put it in my email platform" : "Approve it",
      openUrl: `${base()}/dashboard/${x.kind === "email" ? "email" : "social"}`,
      openLabel: "Open Agent Winnie",
    }))],
    ledger: b.ledger.map((l) => ({ day: weekday(l.at), text: l.text })),
    dashboardUrl,
    milestones,
    hoursLine,
  }
}

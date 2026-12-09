import type { BriefingEmailProps } from "@/emails/BriefingEmail"
import type { BriefingDigestEmailProps, DigestSection } from "@/emails/BriefingDigestEmail"
import type { BrandWeek } from "@/lib/email-rules"

// Pure: several brands' briefings → ONE digest email's props (emails/BriefingDigestEmail.tsx).
// `built` is already in the order the email shows (lib/email-rules.ts orderSections).

export type Built = Omit<BriefingEmailProps, "footer"> & { week: BrandWeek }

const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`

export function digestIntro(weeks: Pick<BrandWeek, "done" | "needsOk">[], quiet: boolean): string {
  const n = weeks.length
  const needs = weeks.reduce((t, w) => t + w.needsOk, 0)
  const done = weeks.reduce((t, w) => t + w.done, 0)
  if (quiet) return `Here’s the one step that moves each of your ${n} brands forward this week.`
  if (needs && done) return `${needs === 1 ? "One thing needs" : `${things(needs)} need`} your OK, and I got ${things(done)} done across your ${n} brands this week.`
  if (needs) return `${needs === 1 ? "One thing is" : `${things(needs)} are`} ready for your OK across your ${n} brands.`
  return `I got ${things(done)} done across your ${n} brands this week. Nothing needs you.`
}

export function digestSection(b: Built): DigestSection {
  const waiting = b.inbox.filter((it) => it.needsOk)
  return {
    brand: b.week.brand,
    lead: b.lead ?? "",
    next: b.quietNote ?? null,
    top: waiting[0] ?? null,
    moreWaiting: Math.max(0, waiting.length - 1),
    done: b.ledger.slice(0, 3).map((l) => l.text),
    moreDone: Math.max(0, b.ledger.length - 3),
    standing: b.standing ?? null,
    milestones: b.milestones ?? [],
    hoursLine: b.hoursLine ?? null,
    weekPlan: b.weekPlan ?? null,
    openUrl: b.dashboardUrl,
  }
}

export function digestProps(o: { firstName: string | null; built: Built[]; quietBrands?: string[]; quiet?: boolean }): Omit<BriefingDigestEmailProps, "footer"> {
  const weeks = o.built.map((b) => b.week)
  const intro = digestIntro(weeks, !!o.quiet)
  const top = o.built[0]
  const needsTop = top?.week.needsOk ?? 0
  const preview = o.quiet
    ? `Your next step for ${weeks.map((w) => w.brand).join(", ")}.`
    : `${top.week.brand}: ${needsTop ? `${needsTop === 1 ? "one thing is" : `${things(needsTop)} are`} ready for your OK` : `${things(top.week.done)} done`}. ${intro}`
  return {
    firstName: o.firstName,
    preview,
    intro,
    sections: o.built.map(digestSection),
    quietBrands: o.quietBrands ?? [],
    quiet: !!o.quiet,
    dashboardUrl: top?.dashboardUrl ?? "https://agentwinnie.ai/briefing",
  }
}

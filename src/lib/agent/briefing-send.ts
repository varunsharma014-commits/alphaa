import React from "react"
import { db } from "@/lib/db"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { isSiteClerkId, realEmail } from "@/lib/sites"
import { getAgentSettings } from "@/lib/agent/settings"
import { briefingMembers } from "@/lib/team/store"
import { can } from "@/lib/team/permissions"
import { asUser } from "@/lib/usage"
import { briefingEmailProps } from "@/lib/agent/briefing-email"
import { digestProps, type Built } from "@/lib/agent/briefing-digest"
import { canEmail, EmailSkipped, isReviewer, lastQuietBriefing } from "@/lib/email-gate"
import { briefingBrandBlock, briefingSubject, inboxKey, planPerson, type BriefingBrand } from "@/lib/email-rules"
import { mailingAddress, sendMarketingEmail } from "@/lib/marketing-email"
import { sendEmail } from "@/lib/resend"
import { isEmailSuppressed, memberUnsubLinks, unsubscribeLinks } from "@/lib/unsubscribe"
import BriefingEmail from "@/emails/BriefingEmail"
import BriefingDigestEmail from "@/emails/BriefingDigestEmail"

// The weekly briefing EMAIL step (owner decision 2026-11-30). /api/cron/weekly saves one
// WeeklyReport per brand as before; this turns the week's unsent reports into at most ONE email
// per person:
//   - brands are grouped by the inbox they land in (an owner's extra brands share one inbox;
//     team members who opted in are people too);
//   - reviewer / test accounts, test brands, unpaid brands and a founder's extra brands that are
//     not switched on get no email (lib/email-rules.ts briefingBrandBlock);
//   - one active brand = the normal briefing, several = one digest, only quiet brands = a short
//     note at most every other week, nothing at all = no email;
//   - the shared gate (lib/email-gate.ts) has the last word (one briefing per inbox per 5 days).
// `dryRun` sends and writes nothing; `all` (dry run only) also looks at reports already emailed and
// ignores the gate's history, to answer "who would have got what this week".

const ENGINE_NAME: Record<string, string> = { chatgpt: "ChatGPT", gemini: "Gemini", perplexity: "Perplexity", google_ai: "Claude", claude: "Claude" }
const FIVE_DAYS = 5 * 86_400_000
// Reports from before this step existed were emailed (one per brand) by the old sender, to owners
// and members alike, with no record per person: never pick them up again.
const PER_PERSON_SINCE = Date.parse("2026-11-30T16:00:00Z")
const first = (name: string | null | undefined) => name?.trim().split(/\s+/)[0] || null

export type BriefingOutcome = {
  to: string
  send: "single" | "digest" | "quiet" | "none"
  subject?: string
  brands: string[]
  quietBrands?: string[]
  reason?: string
  sent?: boolean
}
export type BriefingRunResult = { people: BriefingOutcome[]; brandsSkipped: { brand: string; reason: string }[] }

// Reports whose person got "no email this week" in this process: not rebuilt on every hourly re-hit.
const settled = new Set<string>()

type Entry = { to: string; reportId: string; brandId: string; rowEmail: string; firstName: string | null; delta: Record<string, number>; member?: { id: string; canApprove: boolean }; extra: boolean }

export async function sendWeeklyBriefings(opts: { dryRun?: boolean; all?: boolean } = {}): Promise<BriefingRunResult> {
  const all = !!opts.dryRun && !!opts.all
  const since = new Date(Date.now() - FIVE_DAYS)
  const reports = await db.weeklyReport.findMany({
    where: all ? { createdAt: { gte: since } } : { createdAt: { gte: new Date(Math.max(since.getTime(), PER_PERSON_SINCE)) }, emailSent: false },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, userId: true, visibilityDelta: true,
      user: { select: { id: true, clerkId: true, email: true, fullName: true, businessName: true, websiteUrl: true, subscriptionStatus: true, stripeSubscriptionId: true } },
    },
  })
  const brandsSkipped: BriefingRunResult["brandsSkipped"] = []
  const entries: Entry[] = []
  const seen = new Set<string>()
  for (const r of reports) {
    if (seen.has(r.userId)) continue // newest report per brand
    seen.add(r.userId)
    if (!all && settled.has(r.id)) continue
    const u = r.user
    const label = u.businessName?.trim() || u.websiteUrl || u.id
    const settings = await getAgentSettings(u.id)
    const brand: BriefingBrand = {
      id: u.id, email: u.email, name: u.businessName, url: u.websiteUrl,
      paid: hasPaidPlan(u), comped: isComped(u.email), reviewer: isReviewer(u.email), extra: isSiteClerkId(u.clerkId), weeklyEmail: settings.weeklyEmail,
    }
    const block = briefingBrandBlock(brand)
    if (block) {
      brandsSkipped.push({ brand: label, reason: block })
      console.log(`[briefing] no email for ${label}: ${block}`)
      if (!opts.dryRun) settled.add(r.id)
      continue
    }
    const delta: Record<string, number> = {}
    for (const [k, v] of Object.entries((r.visibilityDelta ?? {}) as Record<string, unknown>)) if (typeof v === "number" && ENGINE_NAME[k]) delta[ENGINE_NAME[k]] = v
    entries.push({ to: realEmail(u.email).trim(), reportId: r.id, brandId: u.id, rowEmail: u.email, firstName: first(u.fullName), delta, extra: brand.extra })
    // Team members who asked for a copy are people too: their brands are grouped the same way.
    for (const m of await briefingMembers(u.id).catch(() => [])) {
      if (isReviewer(m.email)) continue
      entries.push({ to: m.email, reportId: r.id, brandId: u.id, rowEmail: u.email, firstName: first(m.name), delta, member: { id: m.id, canApprove: can(m.role, "review") }, extra: brand.extra })
    }
  }

  const byPerson = new Map<string, Entry[]>()
  for (const e of entries) {
    const k = inboxKey(e.to)
    const list = byPerson.get(k) ?? []
    // One section per brand per person (the owner's own copy wins over a member copy).
    const dup = list.findIndex((x) => x.brandId === e.brandId)
    if (dup >= 0) { if (list[dup].member && !e.member) list[dup] = e }
    else list.push(e)
    byPerson.set(k, list)
  }

  const address = mailingAddress()
  const people: BriefingOutcome[] = []
  for (const list of byPerson.values()) {
    // The address to write to: their own (untagged) one; the main brand's row first.
    list.sort((a, b) => Number(!!a.member) - Number(!!b.member) || Number(a.extra) - Number(b.extra))
    const main = list[0]
    const to = main.to
    const settle = (reason: string): BriefingOutcome => {
      if (!opts.dryRun) for (const e of list) settled.add(e.reportId)
      console.log(`[briefing] no email to ${inboxKey(to)}: ${reason}`)
      return { to, send: "none", brands: [], reason }
    }
    try {
      // Unsubscribed on any of their own brands (or as a member) = no briefing at all.
      const addresses = [...new Set([to, ...list.filter((e) => !e.member).map((e) => e.rowEmail)])]
      let suppressed = false
      for (const a of addresses) if (await isEmailSuppressed(a)) { suppressed = true; break }
      if (suppressed) { people.push(settle("unsubscribed")); continue }
      if (!all) {
        // Already briefed this week (also covers briefings sent before the gate existed).
        const already = await db.weeklyReport.findFirst({ where: { userId: { in: list.filter((e) => !e.member).map((e) => e.brandId) }, emailSent: true, createdAt: { gte: since } }, select: { id: true } })
        if (already) { people.push(settle("already got this week’s briefing")); continue }
        const gate = await canEmail(to, "briefing")
        if (!gate.ok) { people.push({ to, send: "none", brands: [], reason: gate.reason }); console.log(`[briefing] held for ${inboxKey(to)}: ${gate.reason}`); continue }
      }

      const built: (Built & { entry: Entry })[] = []
      for (const e of list) {
        asUser(e.brandId)
        const props = await briefingEmailProps(e.brandId, e.firstName, e.member, { delta: e.delta })
        if (props) built.push({ ...props, entry: e })
      }
      const plan = planPerson(built.map((b) => ({ ...b.week, brandId: b.entry.brandId })), { lastQuietAt: all ? null : await lastQuietBriefing(to), now: Date.now() })
      if (plan.send === "none") { people.push(settle(plan.reason)); continue }

      const pick = (ids: string[]) => ids.map((id) => built.find((b) => b.entry.brandId === id)!).filter(Boolean)
      const sections = pick(plan.sections.map((s) => s.brandId))
      const quietBrands = plan.send === "quiet" ? [] : plan.quiet.map((q) => q.brand)
      const subject = briefingSubject({ send: plan.send, sections: plan.sections })
      const outcome: BriefingOutcome = { to, send: plan.send, subject, brands: sections.map((s) => s.week.brand), quietBrands }
      if (opts.dryRun) { people.push(outcome); continue }

      // Unsubscribe link: signed for one of their own brand rows (lib/unsubscribe.ts); the check
      // above looks at all of their brands, so one unsubscribe stops the whole briefing. Someone who
      // only gets it as a team member gets their OWN link (it switches their copy off on every brand
      // they help with), never one that would unsubscribe the owner.
      const own = sections.find((s) => !s.entry.member)?.entry ?? list.find((e) => !e.member)
      const unsub = own ? unsubscribeLinks(`u_${own.brandId}`, own.rowEmail) : main.member ? memberUnsubLinks(main.member.id, to) : null
      const footer = { address, unsubscribeUrl: unsub?.pageUrl ?? null }
      const strip = (b: Built & { entry: Entry }) => {
        const { week, entry, ...rest } = b
        void week
        void entry
        return rest
      }
      const react =
        sections.length === 1
          ? React.createElement(BriefingEmail, { ...strip(sections[0]), quiet: plan.send === "quiet", firstName: main.firstName ?? sections[0].firstName, footer })
          : React.createElement(BriefingDigestEmail, { ...digestProps({ firstName: main.firstName, built: sections, quietBrands, quiet: plan.send === "quiet" }), footer })
      const meta = { quiet: plan.send === "quiet", brands: sections.map((s) => s.entry.brandId), shape: plan.send }
      let sent = false
      try {
        if (unsub) { await sendMarketingEmail({ kind: "briefing", to, subject, react, unsub, meta }); sent = true }
        else sent = !!(await sendEmail({ kind: "briefing", to, subject, react }))
      } catch (err) {
        if (!(err instanceof EmailSkipped)) throw err
        outcome.reason = err.reason
      }
      if (sent) {
        // Every brand of their OWN this email covered (shown, or named as quiet) is done for the
        // week. A member's copy never marks the report: the owner's email is still to come.
        const covered = new Set([...sections, ...pick(plan.quiet.map((q) => q.brandId))].filter((s) => !s.entry.member).map((s) => s.entry.reportId))
        if (covered.size) await db.weeklyReport.updateMany({ where: { id: { in: [...covered] } }, data: { emailSent: true } })
        console.log(`[briefing] sent ${plan.send} to ${inboxKey(to)}: "${subject}" (${sections.length} brand${sections.length === 1 ? "" : "s"})`)
      }
      people.push({ ...outcome, sent })
    } catch (err) {
      console.error(`[briefing] email failed for ${inboxKey(to)}:`, err)
      people.push({ to, send: "none", brands: [], reason: err instanceof Error ? err.message : String(err) })
    }
  }
  return { people, brandsSkipped }
}

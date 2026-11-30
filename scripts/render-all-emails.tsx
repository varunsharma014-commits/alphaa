// Renders EVERY email Alphaa can send, with realistic sample data, into one self-contained page
// for the owner to review: docs/email-gallery.html (index first, then each email at 600px), and
// writes docs/email-map.md (every email → trigger, audience, cadence, cap, unsubscribe).
// Nothing is sent and no database or API is touched.
//   npx tsx scripts/render-all-emails.tsx
// Add a new email here when you add one to the app: the map and the gallery come from this list.
import { mkdirSync, writeFileSync } from "fs"
import React from "react"
import { render } from "@react-email/render"

// tsx compiles JSX with the classic runtime; the email components expect a global React.
;(globalThis as { React?: typeof React }).React = React
// Some imported libs reach lib/auth, which uses React's server-only cache(); outside Next a pass-through is enough.
const react = ((React as unknown as { default?: object }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f
process.env.RESEND_API_KEY ||= "re_render_only"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none" // imported modules never connect
process.env.NEXT_PUBLIC_APP_URL ||= "https://alphaa.app"
process.env.CRON_SECRET ||= "render-only-render-only-123456"

type Kind = import("../src/lib/email-rules").EmailKind
type Entry = {
  group: string
  name: string
  /** What triggers it. */
  when: string
  to: string
  cadence: string
  kind: Kind
  unsub: string
  subject: string
  /** Where the code lives. */
  source: string
  note?: string
  html: string
}

const ADDRESS = "9629033 Canada INC, 1000 Innovation Drive, Suite 500, Kanata, ON K2K 3E7, Canada"
const UNSUB = "https://alphaa.app/unsubscribe?s=u_sample&t=sample"
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const plain = (text: string) => `<!doctype html><html><body style="margin:0;background:#f5f5f7;font-family:ui-monospace,SFMono-Regular,Menlo,monospace"><pre style="white-space:pre-wrap;word-break:break-word;font-size:13px;line-height:1.5;color:#1d1d1f;background:#fff;margin:24px auto;max-width:520px;padding:24px;border-radius:14px">${esc(text)}</pre></body></html>`

async function main() {
  const rules = await import("../src/lib/email-rules")
  const { subjects } = await import("../src/lib/email")
  const { default: WelcomeEmail } = await import("../src/emails/WelcomeEmail")
  const { default: BriefingEmail } = await import("../src/emails/BriefingEmail")
  const { default: BriefingDigestEmail } = await import("../src/emails/BriefingDigestEmail")
  const { default: ConnectGoogleNudgeEmail } = await import("../src/emails/ConnectGoogleNudgeEmail")
  const { default: WeekOneRecapEmail } = await import("../src/emails/WeekOneRecapEmail")
  const { default: NurtureEmail } = await import("../src/emails/NurtureEmail")
  const { default: MonthlyRecapEmail } = await import("../src/emails/MonthlyRecapEmail")
  const { default: AdReportEmail } = await import("../src/emails/AdReportEmail")
  const { default: TeamInviteEmail } = await import("../src/emails/TeamInviteEmail")
  const { default: PaymentFailureEmail } = await import("../src/emails/PaymentFailureEmail")
  const { default: ReconnectEmail } = await import("../src/emails/ReconnectEmail")
  const { default: WinEmail } = await import("../src/emails/WinEmail")
  const { default: AuditResultsEmail } = await import("../src/emails/AuditResultsEmail")
  const { digestProps } = await import("../src/lib/agent/briefing-digest")
  const { buildNurtureCopy, NURTURE_DAYS } = await import("../src/lib/nurture")
  const { buildConvertFallback, CONVERT_DAYS } = await import("../src/lib/personal/briefs")
  const { abandonedCheckoutCopy } = await import("../src/lib/abandoned-checkout")
  const { connectEmail, CONNECT_STEPS, HANDOFF_WHO } = await import("../src/lib/connect-handoff")
  const { partnerEmail } = await import("../src/lib/metaads/partner-rules")
  const { shell, codeBox } = await import("../src/lib/connector/mail")
  const { reviewRequestEmail } = await import("../src/lib/review-request-email")
  const { adReportSubject } = await import("../src/emails/AdReportEmail")

  const { buildHandoffEmail } = await import("../src/lib/connector/handoff")

  const el = React.createElement as (c: unknown, p: unknown) => React.ReactElement
  const r = (c: unknown, p: unknown) => render(el(c, p))
  const out: Entry[] = []
  const capOf = (k: Kind) => (rules.isTransactional(k) ? "None: transactional, always sent" : k === "briefing" ? "Capped: 1 per person per 5 days, and 1 email of any kind per 20h" : "Capped: 1 email of any kind per 20h, never 2 of this kind in a day")
  void capOf

  // ── Weekly briefing ────────────────────────────────────────────────────────
  type Built = import("../src/lib/agent/briefing-digest").Built
  const lights = (a: string) => ["ChatGPT", "Gemini", "Claude", "Perplexity"].map((name, i) => ({ name, light: (a[i] === "y" ? "yes" : a[i] === "n" ? "no" : "unknown") as "yes" | "no" | "unknown" }))
  const mk = (brand: string, o: { ledger: string[]; reply?: boolean; post?: boolean; lights: string; delta?: Record<string, number>; plan?: string; result?: string; setup?: boolean }): Built => {
    const inbox = [
      ...(o.reply ? [{ needsOk: true, title: "Dan left you a 5-star review. Here’s my reply:", quote: "Fast and friendly, sorted us out the same day.", text: "Thank you, Dan! We’re glad we could help the same day.", approveUrl: "https://alphaa.app/approve?t=sample", openUrl: "https://alphaa.app/briefing", openLabel: "Open Alphaa" }] : []),
      ...(o.post ? [{ needsOk: true, title: "I wrote this week’s Google post:", text: "Wondering how long a furnace should last? Most run 15 to 20 years. Here are three signs yours is near the end, and what a check-up costs.", approveUrl: "https://alphaa.app/approve?t=sample2", openUrl: "https://alphaa.app/briefing", openLabel: "Open Alphaa" }] : []),
      ...(o.setup ? [{ title: "Connect your Google listing", text: "So I can post updates and reply to reviews for you.", openUrl: "https://alphaa.app/dashboard/tracking", openLabel: "Connect Google" }] : []),
    ]
    const week = { brandId: slug(brand), brand, done: o.ledger.length, needsOk: inbox.filter((i) => i.needsOk).length, everChecked: true }
    const L = lights(o.lights)
    const standing = rules.standingLine(L, o.delta ?? { ChatGPT: 0, Gemini: 0, Claude: 0, Perplexity: 0 })
    const days = ["Friday", "Thursday", "Wednesday", "Tuesday", "Monday"]
    return {
      week, brand, lead: rules.didLine(week), standing,
      preview: rules.previewLine({ firstDone: o.ledger[0] ?? null, done: week.done, needsOk: week.needsOk, standing }),
      quiet: week.done === 0 && week.needsOk === 0,
      firstName: "Maria",
      headline: "I’m working on getting all four AIs to name you.",
      lights: L,
      plan: o.plan ?? "When they don’t name you, they name Smith Heating instead. I’m writing pages that answer the questions your customers ask them.",
      result: o.result ?? null,
      asOf: "As of Wednesday’s check. I check all four again Wednesday.",
      inbox,
      ledger: o.ledger.map((text, i) => ({ day: days[i % days.length], text })),
      dashboardUrl: "https://alphaa.app/briefing",
    }
  }
  const strip = (b: Built) => { const { week, ...rest } = b; void week; return rest }
  const footer = { address: ADDRESS, unsubscribeUrl: UNSUB }
  const A = mk("CoolAir Pro", { ledger: ["Posted an update to your Google listing", "Wrote a page that answers “How much does a new furnace cost in Austin?”", "Replied to 2 Google reviews", "Published 3 social posts", "Checked the links on your site: 1 fixed", "Asked the four AIs 10 of your customers’ questions"], reply: true, lights: "ynyn", delta: { Claude: 1 }, result: "14 people found you through AI in the last 30 days, up 5 from the month before." })
  const B = mk("CoolAir Plumbing", { ledger: ["Published 2 social posts", "Wrote the background file AI assistants read about you and added it to your site", "Asked the four AIs 10 of your customers’ questions"], lights: "nnnn" })
  const C = mk("CoolAir Electric", { ledger: ["Posted an update to your Google listing"], post: true, lights: "ynnn" })
  const Q = mk("CoolAir Pro", { ledger: [], lights: "ynnn", setup: true })
  const Q2 = mk("CoolAir Plumbing", { ledger: [], lights: "nnnn" })
  const none0 = mk("CoolAir Pro", { ledger: ["Asked the four AIs 10 of your customers’ questions", "Wrote a page that answers “Who fixes AC on a Sunday in Austin?”", "Added the behind-the-scenes code AI uses to confirm who you are and where you are"], post: true, lights: "nnnn" })

  const briefing = (name: string, when: string, cadence: string, plan: { send: "single" | "digest" | "quiet"; sections: Built[] }, html: Promise<string>, note?: string) =>
    html.then((h) => out.push({ group: "Weekly briefing", name, when, to: "The owner (one email per PERSON, all their brands) and team members who switched it on", cadence, kind: "briefing", unsub: "One-click + footer link (the owner’s is signed for the account; a team member’s copy carries the member’s own link, which switches off their copy only); per-brand switch in Settings → Your business", subject: rules.briefingSubject({ send: plan.send, sections: plan.sections.map((s) => s.week) }), source: "api/cron/weekly → lib/agent/briefing-send.ts → emails/BriefingEmail.tsx / BriefingDigestEmail.tsx", note, html: h }))
  // Proof of value (lib/proof): a milestone reached this week and the hours line, as the real email carries them.
  Object.assign(A, { milestones: [{ title: "10 review replies posted", shareUrl: "https://alphaa.app/w/sample" }], hoursLine: "About 4 hours of work this week" })
  await briefing("Briefing: one brand", "Monday 13:00 UTC, when the person has exactly one brand with something to show", "Weekly", { send: "single", sections: [A] }, r(BriefingEmail, { ...strip(A), footer }))
  await briefing("Briefing: one brand, no AI names it yet", "Same email when none of the four AIs names the business: the subject and first lines are still the work done, the honest numbers sit lower with what I’m doing about it", "Weekly", { send: "single", sections: [none0] }, r(BriefingEmail, { ...strip(none0), footer }), "This is the case that used to arrive as “0 of 4 AIs recommend you”.")
  await briefing("Briefing: digest for several brands", "Monday 13:00 UTC, when the person has 2 or more brands with something to show. ONE email, the brand that needs attention first", "Weekly", { send: "digest", sections: [A, C, B] }, r(BriefingDigestEmail, { ...digestProps({ firstName: "Maria", built: [A, C, B], quietBrands: ["CoolAir Solar"] }), footer }))
  await briefing("Briefing: quiet week (one brand)", "Nothing new went out and nothing needs an OK. Sent at most every other week; otherwise no email that week", "At most every 2 weeks", { send: "quiet", sections: [Q] }, r(BriefingEmail, { ...strip(Q), quiet: true, footer }))
  await briefing("Briefing: quiet week (several brands)", "Every brand had a quiet week. One short note, at most every other week", "At most every 2 weeks", { send: "quiet", sections: [Q, Q2] }, r(BriefingDigestEmail, { ...digestProps({ firstName: "Maria", built: [Q, Q2], quiet: true }), footer }))

  // ── Welcome ────────────────────────────────────────────────────────────────
  for (const plan of ["starter", "pro", "growth", "comped"] as const) {
    const props = { firstName: "James", businessName: "CoolAir Pro", plan, footer: { address: ADDRESS } }
    out.push({ group: "Welcome", name: `Welcome: ${plan === "comped" ? "comped account" : `${plan[0].toUpperCase()}${plan.slice(1)} plan`}`, when: plan === "comped" ? "A comped (founder / partner) account finishes setup, within 7 days of creation" : "The plan turns on (Stripe checkout or Shopify billing)", to: "The account owner", cadence: "Once per brand, ever", kind: "welcome", unsub: "None (confirms a purchase)", subject: subjects.welcome(props), source: "lib/welcome.ts → emails/WelcomeEmail.tsx", html: await r(WelcomeEmail, props) })
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  const acctUnsub = "One-click + footer link (signed for the account; the postal address is in the footer)"
  for (const second of [false, true]) {
    const props = { firstName: "James", businessName: "CoolAir Pro", isSecondNudge: second, listing: true, postsWaiting: second ? 4 : 0, footer }
    out.push({ group: "Lifecycle (setup)", name: `Connect your Google listing: reminder ${second ? "2" : "1"}`, when: second ? "Days 4-6 after signup, the Google listing still not connected AND Google posts I wrote are waiting for it (no posts waiting = no email)" : "Days 1-3 after signup, the Google listing not connected", to: "Pro and Growth owners with a live plan, and comped accounts. Never Starter (AI search works without Google), unpaid signups, reviewer logins or test brands", cadence: "Once each", kind: "lifecycle", unsub: acctUnsub, subject: subjects.connectNudge(props), source: "api/cron/lifecycle → emails/ConnectGoogleNudgeEmail.tsx", html: await r(ConnectGoogleNudgeEmail, props) })
  }
  for (const empty of [false, true]) {
    const P = (WeekOneRecapEmail as unknown as { PreviewProps: Record<string, unknown> }).PreviewProps
    const props = (empty ? { firstName: "James", businessName: "CoolAir Pro", postsPublished: 0, competitorRuns: 0, contentGapRuns: 0, newReviewAlerts: 0, gbpConnected: false, footer } : { ...P, footer }) as unknown as Parameters<typeof subjects.weekOneRecap>[0]
    out.push({ group: "Lifecycle (setup)", name: empty ? "Week-one recap (nothing in the ledger yet)" : "Week-one recap", when: "Days 7-10 after signup. Every line is a real count from the last 7 days; a zero is left out", to: "Owners with a live plan or comped access, on every plan, with or without Google connected", cadence: "Once", kind: "lifecycle", unsub: acctUnsub, subject: subjects.weekOneRecap(props), source: "api/cron/lifecycle → emails/WeekOneRecapEmail.tsx", html: await r(WeekOneRecapEmail, props) })
  }

  // ── Convert (signed up, hasn't paid) ───────────────────────────────────────
  const leadFacts = { leadId: "sample", name: "CoolAir Pro", nameIsGeneric: false, city: "Austin", checked: 4, named: ["ChatGPT"], rivals: ["Smith Heating", "Austin Air Experts"], gaps: ["a page of customer questions with answers", "reviews AI can read on the site", "prices for common jobs"], draft: { question: "How much does a new furnace cost in Austin?", answer: "Most homes pay between two prices that depend on size and efficiency. We give a fixed quote after a free visit." } }
  const dossier = { kind: "account", id: "sample", leadId: "sample", business: { name: "CoolAir Pro", nameIsGeneric: false, domain: "coolairpro.com", city: "Austin", industry: "HVAC" }, question: "Who is the best HVAC company in Austin?", rivals: [{ name: "Smith Heating", domain: "smithheating.com", aiMentions: 3, googleRank: 2 }, { name: "Austin Air Experts", domain: "austinair.com", aiMentions: 2, googleRank: 4 }], facts: [], fresh: null, leadFacts }
  for (const day of CONVERT_DAYS) {
    const cta = { label: day === 45 ? "Pick up where you left off" : "Start your Pro plan", href: "https://alphaa.app/onboarding?plan=pro_monthly" }
    const copy = buildConvertFallback(day, dossier as never, cta)
    out.push({ group: "Convert (account, no plan yet)", name: `Convert day ${day}`, when: `Day ${day} after signup: setup finished, no paid plan`, to: "People who created an account and have not paid (never comped, reviewer or test accounts, never an existing customer’s extra brand)", cadence: "Once per step; steps on days 1, 3, 5, 8, 12, 17, 24, 31, 45", kind: "convert", unsub: "One-click + footer link", subject: copy.subject, source: "api/cron/convert → lib/personal (AI-written per person) → emails/NurtureEmail.tsx", note: "The real email is written per person from their own scan facts; this is the template it falls back to.", html: await r(NurtureEmail, { preview: copy.preview, blocks: copy.blocks, cta: copy.cta, after: copy.after, footer: { reason: "You’re getting this because you created an Alphaa account.", address: ADDRESS, unsubscribeUrl: UNSUB } }) })
  }

  // ── Nurture (free check, no account) ───────────────────────────────────────
  for (const day of NURTURE_DAYS) {
    const copy = buildNurtureCopy(day, leadFacts, { report: "https://alphaa.app/scan/results?id=sample", signup: "https://alphaa.app/signup?plan=pro_monthly&scan=sample", start: "https://alphaa.app/start" })
    out.push({ group: "Nurture (free AI check, no account)", name: `Nurture day ${day}`, when: `Day ${day} after a free AI check whose report was emailed`, to: "People who ran the free check and gave their email (consent rules by country; stops on unsubscribe, signup or purchase)", cadence: "Once per step; days 1-4 daily, then weekly to day 53, day 60 is the last", kind: "nurture", unsub: "One-click + footer link", subject: copy.subject, source: "api/cron/nurture → lib/nurture.ts + lib/personal → emails/NurtureEmail.tsx", note: "The real email is written per person from their own scan facts; this is the template it falls back to.", html: await r(NurtureEmail, { preview: copy.preview, blocks: copy.blocks, cta: copy.cta, after: copy.after, footer: { reason: "You’re getting this because you ran a free AI check at alphaa.app.", address: ADDRESS, unsubscribeUrl: UNSUB } }) })
  }

  // ── Abandoned checkout ─────────────────────────────────────────────────────
  {
    const copy = abandonedCheckoutCopy({ plan: "Pro", business: "CoolAir Pro", back: "https://alphaa.app/onboarding?plan=pro_monthly" })
    out.push({ group: "Checkout", name: "Abandoned checkout", when: "A Stripe checkout for a plan expires unpaid", to: "The account that started checkout (not if already subscribed or unsubscribed)", cadence: "Once per account, ever", kind: "abandoned_checkout", unsub: "One-click + footer link", subject: copy.subject, source: "webhooks/stripe (checkout.session.expired) → lib/abandoned-checkout.ts", html: await r(NurtureEmail, { preview: copy.preview, blocks: copy.blocks, cta: copy.cta, footer: { reason: "You’re getting this because you started checkout at alphaa.app.", address: ADDRESS, unsubscribeUrl: UNSUB } }) })
  }
  {
    const props = { ...(PaymentFailureEmail as unknown as { PreviewProps: Record<string, unknown> }).PreviewProps, footer: { address: ADDRESS } }
    out.push({ group: "Checkout", name: "Payment failed", when: "Stripe could not charge the card (invoice.payment_failed)", to: "The account owner", cadence: "Each failed attempt", kind: "payment", unsub: "None (billing); postal address in the footer", subject: subjects.paymentFailure(), source: "webhooks/stripe → emails/PaymentFailureEmail.tsx", html: await r(PaymentFailureEmail, props) })
  }
  {
    // Day 90: every customer gets the report; the guarantee result is part of it (lib/proof/day90.ts).
    const { default: Day90Email } = await import("../src/emails/Day90Email")
    const { guaranteeText, day90Subject } = await import("../src/lib/proof/day90-rules")
    const base = (Day90Email as unknown as { PreviewProps: { report: import("../src/lib/proof/day90-rules").Day90 } & Record<string, unknown> }).PreviewProps
    const when = "Day 90 of a paid plan (daily 15:00 UTC, catch-up to 20:00). Before and after from the signup baseline, how often AI named them, whether the guarantee applies, what is next"
    out.push({ group: "Checkout", name: "Day-90 report", when, to: "Every paying account at day 90 (no reviewer logins or test brands)", cadence: "Once per account, ever", kind: "day90_report", unsub: "One-click + footer link", subject: day90Subject(base.report), source: "api/cron/guarantee → lib/proof/day90.ts → emails/Day90Email.tsx", note: "Held by the shared cap = retried daily for 10 days.", html: await r(Day90Email, { ...base, footer }) })
    const credited = { ...base.report, named: 9, asked: 480, line: "AI named you in 9 of the 480 answers I checked in your first 90 days.", guarantee: { applies: true, credited: "499", via: "stripe" as const, text: guaranteeText({ applies: true, credited: "499", via: "stripe" }) } }
    out.push({ group: "Checkout", name: "Day-90 report: the guarantee applies, next month free", when: "Day 90, named in fewer than 1 in 10 of the tracked answers: the credit is applied automatically and this email says so", to: "The account owner", cadence: "Once per account, ever", kind: "billing_notice", unsub: "One-click + footer link (always sent: it is a billing notice)", subject: day90Subject(credited), source: "lib/guarantee.ts (credit) + lib/proof/day90.ts → emails/Day90Email.tsx", html: await r(Day90Email, { ...base, report: credited, footer }) })
  }
  // ── Keeping customers (lib/retention): reminders, pause, cancel, win-back ──
  {
    const { default: NoticeEmail } = await import("../src/emails/NoticeEmail")
    const rc = await import("../src/lib/retention/copy")
    const B = "https://alphaa.app/dashboard/settings/billing"
    const notice = (n: { preview: string; paragraphs: string[]; button?: { label: string; url: string } | null; after?: string | null }) => r(NoticeEmail, { preview: n.preview, firstName: "James", paragraphs: n.paragraphs, button: n.button, after: n.after })
    for (const step of [3, 7]) {
      const n = rc.dunningCopy(step, { business: "CoolAir Pro", amount: "$499.00", updateUrl: B })
      out.push({ group: "Billing and keeping customers", name: `Payment reminder: day ${step}`, when: `${step} days after a failed payment that is still unpaid (hourly retention cron). Day 0 is the "Payment failed" email above`, to: "The account owner", cadence: "Once per failed payment", kind: "payment", unsub: "None (billing)", subject: n.subject, source: "api/cron/retention → lib/retention/run.ts → emails/NoticeEmail.tsx", html: await notice(n) })
    }
    {
      const n = rc.cardCopy({ business: "CoolAir Pro", brand: "visa", last4: "4242", expMonth: 12, expYear: 2026, updateUrl: B })
      out.push({ group: "Billing and keeping customers", name: "Card ending soon", when: "The card on file expires this month or next (checked weekly per paying account)", to: "The account owner", cadence: "Once per card", kind: "billing_notice", unsub: "None (billing)", subject: n.subject, source: "api/cron/retention → lib/retention/run.ts", html: await notice(n) })
    }
    {
      const n = rc.pauseReminderCopy({ business: "CoolAir Pro", resumesAt: Date.parse("2027-01-14T22:00:00Z"), billingUrl: B })
      out.push({ group: "Billing and keeping customers", name: "Pause ends in 3 days", when: "3 days before a paused plan starts again", to: "The account owner", cadence: "Once per pause", kind: "billing_notice", unsub: "None (billing)", subject: n.subject, source: "api/cron/retention → lib/retention/run.ts", html: await notice(n) })
    }
    {
      const n = rc.cancelConfirmCopy({ business: "CoolAir Pro", endsAt: Date.parse("2026-12-15T10:00:00Z"), billingUrl: B })
      out.push({ group: "Billing and keeping customers", name: "Cancel confirmed", when: "The owner finishes the cancel flow in Plan & billing", to: "The account owner", cadence: "Once per cancel", kind: "billing_notice", unsub: "None (billing)", subject: n.subject, source: "lib/retention/flow.ts confirmCancel", html: await notice(n) })
    }
    for (const step of [30, 60, 90]) {
      const w = rc.winbackCopy(step, { business: "CoolAir Pro", plan: "pro", changes: ["A content calendar where you see and move every post by day.", "You can pause your plan for a month or two instead of cancelling, and I keep everything."], saved: ["41 posts written for you", "12 AI checks run across ChatGPT, Gemini, Claude and Perplexity"], backUrl: "https://alphaa.app/onboarding?plan=pro" })
      out.push({ group: "Billing and keeping customers", name: `Win-back: day ${step}`, when: `${step} days after a plan ended (the changes list is lib/product-changes.ts; the saved-work lines are the account's own counts)`, to: "Former customers (never reviewer logins or test brands)", cadence: "Once per step; stops when they come back or unsubscribe", kind: "winback", unsub: "One-click + footer link", subject: w.subject, source: "api/cron/retention → lib/retention/emails.ts sendWinback → emails/NurtureEmail.tsx", html: await r(NurtureEmail, { preview: w.preview, blocks: w.blocks, cta: w.cta, after: w.after, footer: { reason: "You’re getting this because you had an Alphaa plan.", address: ADDRESS, unsubscribeUrl: UNSUB } }) })
    }
  }

  // ── Monthly ────────────────────────────────────────────────────────────────
  {
    const props = { ...(MonthlyRecapEmail as unknown as { PreviewProps: Record<string, unknown> }).PreviewProps, footer }
    const recap = (props as unknown as { recap: import("../src/lib/proof/recap-rules").Recap }).recap
    out.push({ group: "Monthly", name: "Monthly recap", when: "1st of the month 18:00 UTC, re-tried every hour through the 3rd (a deploy or the email cap can't lose it). Outcomes first: calls, leads, review replies, posts live, rating, AI answers, rankings, each vs last month and vs day 1; then what I did, the hours line and what is next", to: "Paying accounts and comped founder brands (no reviewer logins or test brands)", cadence: "Once a month per brand", kind: "monthly_recap", unsub: "One-click + footer link", subject: recap.subject, source: "api/cron/monthly-recap → lib/agent/recap.ts → emails/MonthlyRecapEmail.tsx", html: await r(MonthlyRecapEmail, props) })
    const quiet = { ...recap, quiet: true, subject: "Your October: a quiet month, and what I do next", summary: "Nothing new went out and nothing I measure moved. I kept checking the four AIs and your site. Here’s what I do next.", lines: recap.lines.filter((l) => l.key === "rating" || l.key === "ai").map((l) => ({ ...l, dir: "flat" as const, vsPrev: l.key === "rating" ? "Same as September" : "September: 11 of 40" })), changing: false, jobs: 0, milestones: [], hours: { ...recap.hours, minutes: 0, hours: 0, line: null, valueLine: null, jobs: [] }, next: ["Nothing is scheduled yet. Ask me to run your marketing for the week and I’ll plan it.", "I ask the four AIs your customers’ questions again on Wednesday."] }
    out.push({ group: "Monthly", name: "Monthly recap: a quiet month", when: "Same email when nothing went out and nothing moved: the short version, still sent", to: "Same as the monthly recap", cadence: "Once a month per brand", kind: "monthly_recap", unsub: "One-click + footer link", subject: quiet.subject, source: "api/cron/monthly-recap → emails/MonthlyRecapEmail.tsx", html: await r(MonthlyRecapEmail, { ...props, recap: quiet }) })
  }
  for (const shared of [false, true]) {
    const summary = ["In October 2026, your ads spent $1,240 and brought 31 leads, $40 each.", "People clicked 2.4% of the times they saw an ad: 912 clicks from 38,000 views, $1.36 a click.", "I made 4 changes to your ads in this period. Each one is listed below."]
    const props = { firstName: "James", businessName: "CoolAir Pro", period: "October 2026", summary, url: "https://alphaa.app/w/ads/sample", expires: "Jan 30, 2027", shared, footer }
    out.push({ group: "Monthly", name: shared ? "Monthly ad report (the extra address the owner typed)" : "Monthly ad report", when: "1st of the month 15:00 UTC, only for owners who switched it on (Ads → Share a report). Skipped when no ads ran", to: shared ? "The one extra address the owner typed" : "The owner", cadence: "Once a month", kind: "ad_report", unsub: shared ? "One-click + footer link of their own: it removes that address from this business’s report" : "One-click + footer link (signed for the account); or switch it off in Ads → Share a report", subject: adReportSubject({ business: "CoolAir Pro", period: "October 2026", roas: null, leads: 31 }), source: "api/cron/ad-report → lib/ad-report/links.ts → emails/AdReportEmail.tsx", html: await r(AdReportEmail, props) })
  }

  // ── Wins + alerts ──────────────────────────────────────────────────────────
  {
    const P = (WinEmail as unknown as { PreviewProps: Record<string, unknown> }).PreviewProps
    const a = { ...P, winUrl: "https://alphaa.app/w/sample", footer }
    const b = { ...P, engine: null, winUrl: "https://alphaa.app/w/sample", footer }
    const winUnsub = "One-click + footer link (signed for the account; the postal address is in the footer)"
    out.push({ group: "Wins and alerts", name: "Win: an AI started naming you", when: "The weekly AI check finds an AI naming the business for the first time", to: "The account owner", cadence: "At most one win email per 7 days", kind: "win", unsub: winUnsub, subject: subjects.win(a as never), source: "lib/wins.ts → emails/WinEmail.tsx", html: await r(WinEmail, a) })
    out.push({ group: "Wins and alerts", name: "Win: AI search score rose", when: "The weekly AI check shows a clear score rise (no new AI)", to: "The account owner", cadence: "At most one win email per 7 days", kind: "win", unsub: winUnsub, subject: subjects.win(b as never), source: "lib/wins.ts → emails/WinEmail.tsx", html: await r(WinEmail, b) })
  }
  {
    const props = { ...(ReconnectEmail as unknown as { PreviewProps: Record<string, unknown> }).PreviewProps, footer }
    out.push({ group: "Wins and alerts", name: "Google access lost", when: "The daily Google sync is refused (the owner’s Google sign-in expired or was revoked)", to: "The account owner", cadence: "At most once per 72h while it stays broken", kind: "alert", unsub: "One-click + footer link (signed for the account; the postal address is in the footer)", subject: subjects.reconnect(), source: "api/integrations/sync → emails/ReconnectEmail.tsx", html: await r(ReconnectEmail, props) })
  }

  // ── Asked for by a person ──────────────────────────────────────────────────
  {
    const props = { ...(AuditResultsEmail as unknown as { PreviewProps: Parameters<typeof subjects.auditResults>[0] & Record<string, unknown> }).PreviewProps, address: ADDRESS, unsubscribeUrl: UNSUB }
    out.push({ group: "Asked for by a person", name: "Free AI check report", when: "Someone runs the free AI check and gives their email (or taps “Email me this report”)", to: "The address they typed", cadence: "Once per check", kind: "report_requested", unsub: "Footer link (signed for the lead) + postal address; it is the report they asked for, so it is always sent", subject: subjects.auditResults(props), source: "lib/scan-email.ts, api/scan/email-report → emails/AuditResultsEmail.tsx", html: await r(AuditResultsEmail, props) })
  }
  {
    const props = (TeamInviteEmail as unknown as { PreviewProps: { inviter: string; brand: string } & Record<string, unknown> }).PreviewProps
    out.push({ group: "Asked for by a person", name: "Team invite", when: "An owner or admin invites someone to a brand (or taps Resend)", to: "The invited address", cadence: "Per invite", kind: "invite", unsub: "None (an invitation); postal address in the email", subject: subjects.teamInvite(props), source: "lib/team/store.ts → emails/TeamInviteEmail.tsx", html: await r(TeamInviteEmail, props) })
  }
  for (const step of CONNECT_STEPS) {
    const mail = connectEmail({ step, business: "CoolAir Pro", owner: "James Carter", site: "coolairpro.com", snippet: step === "site" || step === "tracking" ? `<script async src="https://alphaa.app/tag.js?id=sample"></script>` : null, ownerEmail: "james@coolairpro.com", managerId: "664-083-6362", requestedFor: null })
    const html = shell(`<p style="margin:0 0 16px">Hi,</p><p style="margin:0 0 16px">${esc(mail.intro)}</p><ol style="margin:0 0 16px;padding-left:20px">${mail.lines.map((l) => `<li style="margin:0 0 8px">${esc(l)}</li>`).join("")}</ol>${mail.code ? codeBox(mail.code) : ""}<p style="margin:0">${esc(mail.outro)}</p>`, "Sent by CoolAir Pro through Alphaa. Replies go to CoolAir Pro.")
    out.push({ group: "Hand-offs the owner sends", name: `Steps for the ${HANDOFF_WHO[step]}: ${step === "site" ? "connect the website" : step === "tracking" ? "lead tracking line" : step === "search" ? "Search Console" : "Google Ads access"}`, when: "The owner taps “Send the steps to my web / ads person” and types the address", to: "The address the owner typed (their web or ads person). From “<Business> via Alphaa”, replies go to the owner", cadence: "Each time the owner sends it (max 20 hand-offs a day per brand)", kind: "handoff", unsub: "None (a one-off message the owner sent)", subject: mail.subject, source: "api/workspace/needs → lib/connect-handoff.ts", html })
  }
  {
    const mail = partnerEmail({ business: "CoolAir Pro", businessId: "574311160209067", businessName: "GT" })
    const [intro, , ...rest] = mail.text.split("\n")
    const html = shell(`<p style="margin:0 0 16px">${esc(intro)}</p><ol style="margin:0 0 16px;padding-left:20px">${mail.lines.map((l) => `<li style="margin:0 0 8px">${esc(l)}</li>`).join("")}</ol><p style="margin:0">${esc(rest[rest.length - 1])}</p>`, "Sent by CoolAir Pro through Alphaa. Replies go to CoolAir Pro.")
    out.push({ group: "Hand-offs the owner sends", name: "Steps for the ads person: Meta partner access", when: "The owner taps “Send it to my ads person” on the Meta partner card", to: "The address the owner typed", cadence: "Each time the owner sends it", kind: "handoff", unsub: "None (a one-off message the owner sent)", subject: mail.subject, source: "api/workspace/meta-partner → lib/metaads/partner-rules.ts", html })
  }
  for (const what of ["robots", "sitemap", "headers", "tag"] as const) {
    try {
      const mail = await buildHandoffEmail({ id: "sample", businessName: "CoolAir Pro", websiteUrl: "https://coolairpro.com", city: "Austin", fullName: "James Carter", email: "james@coolairpro.com" } as never, { what })
      if ("error" in mail) continue
      out.push({ group: "Hand-offs the owner sends", name: `A fix for the web person: ${what === "robots" ? "let AI crawlers in (robots.txt)" : what === "sitemap" ? "turn on the sitemap" : what === "headers" ? "security headers" : "add the Alphaa script"}`, when: "The owner taps “Email it to my web person” on a fix I prepared (also: structured data, llms.txt, a page or post, page titles, a page refresh)", to: "The address the owner typed. From “<Business> via Alphaa”, replies go to the owner", cadence: "Each time the owner sends it (max 20 a day per brand)", kind: "handoff", unsub: "None (a one-off message the owner sent)", subject: mail.subject, source: "api/agent/handoff → lib/connector/handoff.ts", html: mail.html })
    } catch (e) {
      console.log(`  (hand-off "${what}" needs the database, skipped: ${e instanceof Error ? e.message.slice(0, 60) : e})`)
    }
  }
  {
    const mail = reviewRequestEmail({ first: "Dan", business: "CoolAir Pro", owner: "James Carter", city: "Austin", link: "https://g.page/r/sample/review", address: ADDRESS, unsubscribeUrl: "https://alphaa.app/unsubscribe?s=r_sample&t=sample" })
    out.push({ group: "Hand-offs the owner sends", name: "Review request to a customer", when: "The owner types a customer’s name and email and taps Send (never automatic)", to: "The business’s own customer. From the business, replies go to the owner", cadence: "One per customer per 90 days, daily cap per brand", kind: "review_request", unsub: "Footer link (signed; only a fingerprint of the address is kept) + postal address", subject: mail.subject, source: "api/agent/review-request → lib/review-request-email.ts", note: "Rendered from the real builder. Written as the business, so it says “we”. This is the one email to a business’s own customer that goes out through Alphaa, and only when the owner sends it by hand.", html: mail.html })
  }

  // ── To us (never to a customer) ────────────────────────────────────────────
  const internal = (name: string, when: string, cadence: string, subject: string, source: string, text: string) =>
    out.push({ group: "Internal notices (to the founders only)", name, when, to: "ADMIN_EMAILS / hi@alphaa.app. Never a customer, never the reviewer logins", cadence, kind: "internal", unsub: "None (internal)", subject, source, html: plain(text) })
  internal("Customer health digest", "Daily from 12:00 UTC: one line per paying brand, at-risk ones first with the reason", "Once per UTC day", "Customer health: 1 at risk of 4", "api/cron/retention → lib/retention/health.ts", "4 brands, 1 at risk.\nAt risk:\n• CoolAir Pro · pro · day 44 · renews in 12d · 2 connected · approved 19d ago · published 16d ago · 5 waiting · AI answers 2 of 40 → 5 of 40 (6 checks) · AT RISK: No approval in 19 days")
  internal("Cancel flow notes", "An owner gives a cancel reason, takes an offer, cancels, undoes it; a plan ends; a payment has failed for 7 days; a former customer comes back", "Once per event", "Cancelled: CoolAir Pro (ends December 15, 2026)", "lib/retention/emails.ts founderNote", "CoolAir Pro (james@coolairpro.com), pro, day 44\nReason: It costs too much. \"tight month\"\nEnds December 15, 2026. They can undo it until then.\n\nAccount so far:\n• 41 posts written for you\n• 12 AI checks run")
  internal("AI usage alert", "A brand passes 80% of its daily AI ceiling, or the platform passes 80% of the daily budget (checked hourly)", "At most once per UTC day", "Alphaa AI usage at 80%+ (2026-11-30)", "api/cron/usage-alert", "Alphaa AI usage, 2026-11-30 (UTC), as of 14:00:\n\nPlatform: $16.40 of the $20 daily budget (AI_DAILY_BUDGET_USD).\n\nBrands at 80%+ of their daily AI ceiling:\n- CoolAir Pro (pro): $3.31 of its $4 daily AI ceiling\n\nDetails: https://alphaa.app/dashboard/admin/usage\nRaise a limit without a deploy: QUOTAS_JSON or AI_DAILY_BUDGET_USD on Railway.")
  internal("Data source failing (DataForSEO)", "DataForSEO refuses calls (no balance, payment, paused account)", "At most once per UTC day", "DataForSEO calls are failing (2026-11-30)", "lib/dataforseo.ts", "DataForSEO is refusing calls: 40200 Payment Required.\n\nUntil it's fixed: the free scan skips its Google results, the weekly AI Overview check, competitor discovery, Google ads of competitors, YouTube ideas and the ratings are skipped. Nothing breaks.\n\nYou get at most one of these emails a day.")
  internal("Growth early access request", "Someone joins the Growth early-access list (once per new address)", "Once per new address", "Growth early access: CoolAir Pro", "lib/growth-waitlist.ts", "james@coolairpro.com asked to join Growth early access (CoolAir Pro).\nFrom: pricing page, yearly billing\nAccount: sample\n\nNobody is charged until ads open. Reply to this email to answer them.")
  internal("First paying customer in a new market", "The first paid plan through a country page (e.g. alphaa.app/fr)", "Once per market", "First paying customer in France: time to translate", "webhooks/stripe", "CoolAir Pro (james@coolairpro.com) just became the first paying customer through alphaa.app/fr.\n\nReminder you asked for (2026-10-30): now translate the scan report, the weekly briefing and the customer emails for France. Until then this customer gets them in English.")
  internal("Setup fee paid (retired product)", "The old $149 setup fee is paid. Not on sale any more; the code path remains", "Per payment", "Setup PAID — CoolAir Pro", "webhooks/stripe", "CoolAir Pro (james@coolairpro.com) paid the setup fee.\n\nSLA: Install and verify within 2 business days.\nWebsite: coolairpro.com")
  internal("Guarantee credit to issue (Shopify)", "A Shopify-billed store qualifies for the 90-day guarantee", "Once per store", "Action: issue a $499 Shopify app credit to coolair.myshopify.com", "lib/guarantee.ts", "james@coolairpro.com (coolair.myshopify.com) qualified for the 90-day AI Visibility Guarantee. Issue a one-month app credit of $499 in the Shopify Partner Dashboard within 5 business days.")

  // ── Write the gallery ──────────────────────────────────────────────────────
  const capShort = (k: Kind) => (rules.isTransactional(k) ? (k === "internal" ? "Internal: not capped" : "Transactional: always sent") : k === "briefing" ? "1 per person per 5 days + shared 20h cap" : "Shared cap: 1 per inbox per 20h, 1 of this kind per day")
  const groups = [...new Set(out.map((e) => e.group))]
  const id = (e: Entry) => slug(`${e.group}-${e.name}`)
  const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Alphaa: every email we send</title>
<style>
:root{--bg:#f5f5f7;--card:#fff;--ink:#1d1d1f;--mute:#6e6e73;--line:#e5e5ea}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Helvetica,Arial,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:32px 16px 80px}
h1{font-size:30px;line-height:1.2;margin:0 0 8px}h2{font-size:21px;margin:44px 0 12px}h3{font-size:17px;margin:0 0 4px}
p.lede{color:var(--mute);max-width:72ch;margin:0 0 8px}
.rules{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 20px;margin:20px 0}
.rules li{margin:4px 0}
.scroll{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:14px}
table{border-collapse:collapse;width:100%;min-width:900px;font-size:13px}
th,td{text-align:left;vertical-align:top;padding:9px 12px;border-bottom:1px solid var(--line)}
th{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--mute);background:#fafafc;position:sticky;top:0}
tr.g td{background:#fafafc;font-weight:600}
a{color:#0066cc;text-decoration:none}a:hover{text-decoration:underline}
.mail{display:grid;grid-template-columns:minmax(0,1fr) 600px;gap:24px;align-items:start;margin:0 0 28px;padding:20px;background:var(--card);border:1px solid var(--line);border-radius:18px}
.meta dl{margin:10px 0 0;display:grid;grid-template-columns:92px minmax(0,1fr);gap:6px 12px;font-size:13px}
.meta dt{color:var(--mute)}.meta dd{margin:0;overflow-wrap:anywhere}
.subj{font-weight:600;font-size:14px;background:var(--bg);border-radius:10px;padding:8px 12px;margin:10px 0 0;overflow-wrap:anywhere}
.tag{display:inline-block;font-size:11px;font-weight:600;border-radius:980px;padding:2px 9px;background:#eef;color:#334}
.tag.t{background:#eaf7ef;color:#1a6b3c}.tag.i{background:#f2f2f4;color:#555}
iframe{width:600px;max-width:100%;height:640px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
.note{color:var(--mute);font-size:13px;margin:8px 0 0}
.top{font-size:13px}
@media (max-width:1040px){.mail{grid-template-columns:minmax(0,1fr)}iframe{width:100%}}
</style></head><body><div class="wrap">
<h1>Every email Alphaa sends</h1>
<p class="lede">${out.length} emails and variants, rendered from the real templates with sample data (a made-up business, “CoolAir Pro”). Nothing here was sent. Regenerate with <code>npx tsx scripts/render-all-emails.tsx</code>.</p>
<div class="rules"><b>The rules every email follows (since 2026-11-30)</b><ul>
<li><b>One weekly briefing per person</b>, however many brands they have: one brand = the briefing, several = one digest.</li>
<li><b>One shared cap per inbox:</b> at most 1 non-transactional email per 20 hours across every kind below, never 2 of the same kind in a day, one briefing per 5 days. Held emails are logged and retried by their own schedule.</li>
<li><b>No email to review or test accounts</b> (meta-review@, +appreview, webflow-review@ and the comp-access logins) or to <b>test brands</b> (the same ones the brand switcher hides), except transactional email.</li>
<li><b>Transactional email is always sent</b> and never counted: welcome, payment, team invite, a report someone asked for, and messages an owner sends through me.</li>
</ul></div>
<h2 id="index">Index</h2>
<div class="scroll"><table><thead><tr><th>Email</th><th>When it is sent</th><th>To whom</th><th>How often</th><th>Subject line</th><th>Cap</th></tr></thead><tbody>
${groups.map((g) => `<tr class="g"><td colspan="6">${esc(g)}</td></tr>\n${out.filter((e) => e.group === g).map((e) => `<tr><td><a href="#${id(e)}">${esc(e.name)}</a></td><td>${esc(e.when)}</td><td>${esc(e.to)}</td><td>${esc(e.cadence)}</td><td>${esc(e.subject)}</td><td>${esc(capShort(e.kind))}</td></tr>`).join("\n")}`).join("\n")}
</tbody></table></div>
${groups.map((g) => `<h2>${esc(g)}</h2>\n${out.filter((e) => e.group === g).map((e) => `<section class="mail" id="${id(e)}"><div class="meta"><h3>${esc(e.name)}</h3><span class="tag ${e.kind === "internal" ? "i" : rules.isTransactional(e.kind) ? "t" : ""}">${esc(capShort(e.kind))}</span><div class="subj">Subject: ${esc(e.subject)}</div><dl><dt>When</dt><dd>${esc(e.when)}</dd><dt>To</dt><dd>${esc(e.to)}</dd><dt>How often</dt><dd>${esc(e.cadence)}</dd><dt>Unsubscribe</dt><dd>${esc(e.unsub)}</dd><dt>Code</dt><dd><code>${esc(e.source)}</code></dd></dl>${e.note ? `<p class="note">${esc(e.note)}</p>` : ""}<p class="top"><a href="#index">Back to the index</a></p></div><iframe title="${esc(e.name)}" loading="lazy" sandbox="allow-same-origin" srcdoc="${esc(e.html)}"></iframe></section>`).join("\n")}`).join("\n")}
</div>
<script>
for (const f of document.querySelectorAll("iframe")) {
  const fit = () => { try { f.style.height = Math.min(6000, f.contentDocument.documentElement.scrollHeight + 4) + "px" } catch (e) {} }
  f.addEventListener("load", fit)
  if (f.contentDocument && f.contentDocument.readyState === "complete") fit()
}
</script>
</body></html>
`
  mkdirSync("docs", { recursive: true })
  writeFileSync("docs/email-gallery.html", page)

  // ── The map ────────────────────────────────────────────────────────────────
  const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ")
  const md = `# Email map: every email Alphaa sends

Generated by \`npx tsx scripts/render-all-emails.tsx\` (edit that script, not this file). See them all rendered: \`docs/email-gallery.html\`.

## The rules (lib/email-rules.ts, enforced by lib/email-gate.ts)

- **One weekly briefing per person.** Brands are grouped by the inbox they land in (an owner's extra brands share one inbox; team members who switched it on count as people). One brand with news = the briefing, several = one digest, only quiet brands = a short note at most every other week, nothing at all = no email. A WeeklyReport row is still saved per brand.
- **Which brands are in the briefing.** Paying brands: yes, unless switched off. A founder's comped brands: the first brand only; extra brands only when "Email me the weekly briefing for this brand" is on (Settings → Your business). Never: test brands, reviewer / test logins, brands with no plan.
- **NO_EMAIL.** Reviewer and test logins (address like \`meta-review@\`, \`+appreview\`, \`webflow-review@\`, \`reviewer@\`, \`qa@\`, \`test@\`; any COMP_ACCESS_EMAILS login that is not a founder; anything in \`NO_EMAIL_ADDRESSES\`) and test brands (name or address with test / testing / staging / sandbox / demo / dev, the same rule as the brand switcher) get **transactional email only**.
- **One shared frequency cap per inbox**, across every capped kind: at most 1 email per 20 hours, never 2 of the same kind within 24 hours, at most 1 briefing per 5 days. The inbox is the real address (the extra-brand tag and any other +tag removed, Gmail dots ignored).
- **Transactional email is exempt** (always sent, logged, never counted): welcome, payment, team invite, security, a report someone asked for, hand-offs and review requests an owner sends, billing notices. Internal notices go to the founders only.
- **Every send is logged** in the \`EmailLog\` table (inbox, kind, subject, brand); a held email is logged as \`skipped\` with the reason (once per inbox + kind per 20h) and in the server log as \`[email-gate] skipped …\`.
- **Held emails are retried by their own schedule:** lifecycle, convert and nurture run daily; the monthly recap and ad report are re-hit on the 2nd and 3rd; the briefing is re-hit hourly until Tuesday ends.

## Every email

| Email | Trigger | Audience | Cadence | Cap (gate kind) | Unsubscribe | Code |
|---|---|---|---|---|---|---|
${out.map((e) => `| ${cell(e.name)} | ${cell(e.when)} | ${cell(e.to)} | ${cell(e.cadence)} | ${cell(capShort(e.kind))} (\`${e.kind}\`) | ${cell(e.unsub)} | \`${cell(e.source)}\` |`).join("\n")}

## Legal footer (every email, since 2026-11-30)

- Every email carries the company postal address (\`COMPANY_MAILING_ADDRESS\`, else the registered address in \`emails/copy.ts\`).
- Every non-transactional email carries a signed unsubscribe link in the footer and the one-click \`List-Unsubscribe\` headers, and is not sent to someone who unsubscribed: briefing, connect reminders, week-one recap, convert, nurture, abandoned checkout, monthly recap, ad report, win, Google signed me out.
- The link belongs to the person it was sent to: an account's link stops tips, reminders and Monday reports for that account; a team member's link (\`m_\`) switches off only their own copy; the ad report's extra address (\`a_\`) removes only that address; a review-request or customer-email recipient opts out for themselves.
- Without the signing key (\`CRON_SECRET\`) the lifecycle, win, alert and ad report emails are not sent at all.

## Notes

- The nurture and convert emails are written per person by AI from their own check facts (rules in \`lib/personal/writer.ts\`); the gallery shows the template each one falls back to.
- The guarantee sentence in the nurture, convert and abandoned-checkout emails is \`GUARANTEE_LINE\` from \`lib/offer-copy.ts\`. A customer who qualifies is told in the day-90 report (there is no separate guarantee email any more).
- Customer emails (the monthly note to a business's own customers) are not in this list: Alphaa writes them and the business's own email platform sends them.
- The old weekly report template (\`WeeklyReportEmail.tsx\`) was deleted on 2026-11-30; the briefing replaced it.
`
  writeFileSync("docs/email-map.md", md)
  console.log(`wrote docs/email-gallery.html (${out.length} emails, ${(page.length / 1024).toFixed(0)} KB) and docs/email-map.md`)
  process.exit(0)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})

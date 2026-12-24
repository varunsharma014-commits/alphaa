// House rules for the words in our own emails (CLAUDE.md "Copy glossary"): "I" voice, no dashes,
// the glossary's names, nothing Pro promised beside the Starter price, the guarantee only as
// GUARANTEE_LINE, and a postal address + unsubscribe on every non-transactional email.
// Renders only: nothing is sent and no database is touched.
//   RESEND_API_KEY=re_test npx tsx scripts/test-email-copy.ts
import assert from "node:assert/strict"
import React from "react"
import { render } from "@react-email/render"

;(globalThis as { React?: typeof React }).React = React
// Some imported libs reach lib/auth, which uses React's server-only cache(); outside Next a pass-through is enough.
const react = ((React as unknown as { default?: object }).default ?? React) as { cache?: unknown }
if (typeof react.cache !== "function") react.cache = <T,>(f: T) => f
process.env.RESEND_API_KEY ||= "re_test"
process.env.DATABASE_URL ||= "postgresql://nobody@localhost:1/none"
process.env.NEXT_PUBLIC_APP_URL ||= "https://alphaa.app"

let passed = 0
const test = async (name: string, fn: () => void | Promise<void>) => {
  try { await fn(); passed++; console.log(`  ok  ${name}`) } catch (e) { console.error(`FAIL  ${name}`); throw e }
}
const el = React.createElement as (c: unknown, p: unknown) => React.ReactElement
const textOf = async (c: unknown, p: unknown) => (await render(el(c, p), { plainText: true })).replace(/https?:\/\/\S+/g, "")

const DASH = /[—–]|\S - \S/
const WE = /\b(we|we’ll|we'll|we’re|we're|our)\b/i
const RETIRED = /\b(rivals?|recommend(s|ed|ing)?|Business Profile|GBP|GMB|Google profile|visibility scan|AI engines?|free scan|trial|TikTok|autopilot is paused|I am paused|on autopilot|hire me)\b/i
// Pro-only since 2026-12-24: Google posts, review replies and social posts are in every paid plan.
const PRO_ONLY = /review requests?|customer emails|emails to past customers|lead tracking|Autopilot/i
/** Quoted example sentences ("Yes, we do same-day repairs…") are the customer's words, not mine. */
const unquote = (s: string) => s.replace(/"[^"]*"|“[^”]*”/g, "")
function houseRules(label: string, text: string, o: { we?: boolean } = {}) {
  const t = unquote(text)
  assert.ok(!DASH.test(t), `${label}: a dash used as punctuation: "${t.match(DASH)?.[0]}"`)
  assert.ok(!RETIRED.test(t), `${label}: retired term "${t.match(RETIRED)?.[0]}"`)
  if (!o.we) assert.ok(!WE.test(t), `${label}: "${t.match(WE)?.[0]}" (the agent says "I")`)
  assert.ok(!/!/.test(t), `${label}: exclamation mark`)
}

async function main() {
  const { GUARANTEE_LINE } = await import("../src/lib/offer-copy")
  const { buildNurtureCopy, NURTURE_DAYS } = await import("../src/lib/nurture")
  const { buildConvertFallback, CONVERT_DAYS, leadBrief, convertBrief, guaranteeSentence } = await import("../src/lib/personal/briefs")
  const { copyToText, bodyWords, validateDraft } = await import("../src/lib/personal/writer")
  const { abandonedCheckoutCopy } = await import("../src/lib/abandoned-checkout")
  const { subjects } = await import("../src/lib/email")
  const { COMPANY_POSTAL } = await import("../src/emails/copy")
  const { searchReminderDue } = await import("../src/lib/plan-activation-rules")
  const { readFileSync } = await import("node:fs")

  const links = { report: "https://alphaa.app/r", signup: "https://alphaa.app/signup?plan=pro_monthly&scan=x", start: "https://alphaa.app/start" }
  const facts = (o: Partial<import("../src/lib/nurture").LeadFacts> = {}) => ({ leadId: "x", name: "CoolAir Pro", nameIsGeneric: false, city: "Austin", checked: 4, named: ["ChatGPT"], rivals: ["Smith Heating", "Austin Air"], gaps: ["a page of customer questions with answers", "prices for common jobs"], draft: { question: "How much does a new furnace cost in Austin?", answer: "It depends on [your price range]." }, ...o })
  const variants = [facts(), facts({ named: [], rivals: [], gaps: [], draft: null }), facts({ name: "your business", nameIsGeneric: true, city: null, checked: 0, named: [], rivals: [], gaps: [], draft: null })]

  await test("nurture templates: house rules, short, one CTA, plan-accurate at $29", () => {
    for (const f of variants) for (const day of NURTURE_DAYS) {
      const c = buildNurtureCopy(day, f, links)
      const text = copyToText(c)
      houseRules(`nurture day ${day}`, text.replace(/\[.*→\].*$/m, ""))
      assert.ok(bodyWords(c) <= 135, `nurture day ${day}: ${bodyWords(c)} words`)
      assert.ok(c.subject.length <= 60, `nurture day ${day}: subject is ${c.subject.length} characters`)
      assert.ok(c.cta.label.split(/\s+/).length <= 6, `nurture day ${day}: CTA label too long`)
      // A sentence that carries $299 never carries a Pro feature; a Pro feature is always named as Pro.
      for (const b of c.blocks) {
        const lines = "items" in b ? b.items : [b.text]
        for (const l of lines) {
          if (/\$29/.test(l)) assert.ok(!PRO_ONLY.test(l), `nurture day ${day}: a Pro feature beside $29: ${l}`)
          if (PRO_ONLY.test(l)) assert.ok(/\bPro\b/.test(l), `nurture day ${day}: a Pro feature not named as Pro: ${l}`)
        }
      }
    }
    assert.ok(copyToText(buildNurtureCopy(3, variants[0], links)).includes(GUARANTEE_LINE), "day 3 states the guarantee from the constant")
    assert.ok(!/none of the 4|none of the four/i.test(copyToText(buildNurtureCopy(1, variants[2], links))), "no verdict = no 'none named you'")
  })

  const dossier = (generic = false) => ({ kind: "account", id: "x", leadId: "x", business: { name: generic ? "your business" : "CoolAir Pro", nameIsGeneric: generic, domain: "coolairpro.com", city: "Austin", industry: "HVAC" }, question: "Who fixes AC in Austin?", rivals: generic ? [] : [{ name: "Smith Heating", domain: "smith.com", aiMentions: 3 }], facts: [{ key: "scan:chatgpt", text: "ChatGPT named Smith Heating." }, { key: "rival:smith:ai", text: "Smith Heating was named by 3 of the 4 AIs." }], leadFacts: variants[generic ? 2 : 0], fresh: null }) as never

  await test("convert fallbacks: house rules, the guarantee from the constant", () => {
    for (const g of [false, true]) for (const day of CONVERT_DAYS) {
      const c = buildConvertFallback(day, dossier(g), { label: "Start your Pro plan", href: "https://alphaa.app/onboarding?plan=pro_monthly" })
      houseRules(`convert day ${day}`, copyToText(c).replace(/\[.*→\].*$/m, ""))
      assert.ok(c.subject.length <= 60)
    }
    assert.ok(copyToText(buildConvertFallback(8, dossier(), { label: "Start", href: "https://alphaa.app" })).includes(GUARANTEE_LINE))
    assert.equal(guaranteeSentence(), GUARANTEE_LINE)
  })

  await test("the personal writer's briefs require GUARANTEE_LINE verbatim, and the validator accepts it", () => {
    for (const b of [leadBrief(3, dossier()), convertBrief(8, dossier())]) assert.ok(b.required?.includes(GUARANTEE_LINE))
    const brief = leadBrief(3, dossier())
    const filler = "ChatGPT named Smith Heating when I asked who fixes AC in Austin. Nobody controls what an AI says, so nobody honest promises a spot. What I can do is fix the facts AI reads about CoolAir Pro and check every week whether it worked. Here is what I put in writing."
    const draft = { subject: "What I put in writing for CoolAir Pro", preview: "Nobody controls what ChatGPT says.", paragraphs: [filler, `${GUARANTEE_LINE} Once per customer.`], bullets: [], factKeys: ["scan:chatgpt"] }
    assert.deepEqual(validateDraft(draft, dossier(), brief).errors, [])
    const sys = readFileSync("src/lib/personal/writer.ts", "utf8")
    for (const rule of ["never \"recommends\"", "never \"rivals\"", "Never mention TikTok or X", "their own email platform sends them", "Email and ads are not part of $29"]) assert.ok(sys.includes(rule), `writer rule missing: ${rule}`)
  })

  await test("no email retypes the guarantee: only lib/offer-copy.ts holds the sentence", () => {
    for (const f of ["src/lib/nurture.ts", "src/lib/personal/briefs.ts", "src/lib/abandoned-checkout.ts", "src/emails/WelcomeEmail.tsx", "src/emails/AuditResultsEmail.tsx"]) {
      const src = readFileSync(f, "utf8").split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join("\n")
      assert.ok(!/next month is free\b[^`"]*["`]/.test(src.replace(/Your next month is free[.:]/g, "")) || src.includes("GUARANTEE_LINE"), `${f}: guarantee wording without GUARANTEE_LINE`)
      assert.ok(!/first 90 days/.test(src), `${f}: retypes the guarantee's conditions`)
    }
    const c = abandonedCheckoutCopy({ plan: "Pro", business: "CoolAir Pro", back: "https://alphaa.app/onboarding" })
    assert.ok(c.blocks.some((b) => (b as { items?: string[] }).items?.includes(GUARANTEE_LINE)))
    houseRules("abandoned checkout", copyToText(c as never).replace(/\[.*→\].*$/m, ""))
  })

  await test("templates: house rules, postal address everywhere, unsubscribe on every non-transactional one", async () => {
    const footer = { address: COMPANY_POSTAL, unsubscribeUrl: "https://alphaa.app/unsubscribe?s=u_x&t=y" }
    const load = async (n: string) => ((await import(`../src/emails/${n}`)) as { default: { PreviewProps?: object } }).default
    const cases: [string, object, boolean][] = [
      ["WelcomeEmail", { firstName: "James", businessName: "CoolAir Pro", plan: "starter", footer }, false],
      ["ConnectGoogleNudgeEmail", { firstName: "James", businessName: "CoolAir Pro", footer }, true],
      ["ConnectGoogleNudgeEmail", { firstName: "James", businessName: "CoolAir Pro", isSecondNudge: true, postsWaiting: 4, footer }, true],
      ["ConnectGoogleNudgeEmail", { firstName: "James", businessName: "CoolAir Pro", listing: false, footer }, true],
      ["WeekOneRecapEmail", { firstName: "James", businessName: "CoolAir Pro", postsPublished: 0, competitorRuns: 0, contentGapRuns: 0, newReviewAlerts: 0, footer }, true],
      ["WeekOneRecapEmail", { firstName: "James", businessName: "CoolAir Pro", aiChecks: 2, siteChecks: 1, postsPublished: 2, competitorRuns: 1, contentGapRuns: 1, newReviewAlerts: 3, gbpConnected: true, footer }, true],
      ["WinEmail", { firstName: "James", businessName: "CoolAir Pro", engine: "ChatGPT", city: "Austin", scoreRise: { from: 40, to: 52 }, measuredOn: "November 25, 2026", footer }, true],
      ["WinEmail", { firstName: "James", businessName: "CoolAir Pro", engine: null, scoreRise: { from: 40, to: 52 }, measuredOn: "November 25, 2026", footer }, true],
      ["ReconnectEmail", { firstName: "James", businessName: "CoolAir Pro", footer }, true],
      ["AdReportEmail", { firstName: "James", businessName: "CoolAir Pro", period: "October 2026", summary: ["In October 2026, your ads spent $1,240 and brought 31 leads, $40 each."], url: "https://alphaa.app/w/ads/x", expires: "Jan 30, 2027", footer }, true],
      ["PaymentFailureEmail", { firstName: "James", businessName: "CoolAir Pro", amount: "€459.00", retryDate: "December 3, 2026", updateUrl: "https://alphaa.app/dashboard/settings/billing", footer }, false],
      ["TeamInviteEmail", { inviter: "James", brand: "CoolAir Pro", role: "Reviewer", roleHint: "Writes and approves. A publisher puts it live.", acceptUrl: "https://alphaa.app/team/accept?t=x" }, false],
      ["AuditResultsEmail", { businessName: "CoolAir Pro", city: "Austin", overallScore: 31, engines: [{ name: "ChatGPT", status: "missing" }, { name: "Gemini", status: "missing" }, { name: "Claude", status: "missing" }, { name: "Perplexity", status: "missing" }], resultsUrl: "https://alphaa.app/scan/results?id=x", hireUrl: "https://alphaa.app/signup?plan=pro_monthly&scan=x", address: COMPANY_POSTAL, unsubscribeUrl: footer.unsubscribeUrl }, true],
    ]
    for (const [name, props, needsUnsub] of cases) {
      const C = await load(name)
      const html = await render(el(C, props))
      const text = await textOf(C, props)
      houseRules(name, text)
      assert.ok(html.includes("1000 Innovation Drive"), `${name}: postal address`)
      assert.equal(/Unsubscribe/.test(text), needsUnsub, `${name}: unsubscribe link ${needsUnsub ? "missing" : "on a transactional email"}`)
      assert.ok(!/\b[A-Z]{5,}\s[A-Z]{4,}\b/.test(text), `${name}: a label in capitals`)
    }
    // Starter (social, Google posts and review replies included since 2026-12-24) promises no Pro-only tools, and the Day 0 report promises nothing from Pro; at zero the report says what comes next.
    const starter = await textOf(await load("WelcomeEmail"), { businessName: "CoolAir Pro", plan: "starter" })
    assert.ok(!/customer emails|emails to past customers|lead tracking|Autopilot/i.test(starter) && !/\$\s?\d/.test(starter), "Starter welcome: nothing from Pro (emails, lead tracking, Autopilot), no price")
    const day0 = await textOf(await load("AuditResultsEmail"), cases[12][1])
    assert.ok(!PRO_ONLY.test(day0) && !/\$\s?\d/.test(day0), "Day 0 report: no Pro features, no price")
    assert.ok(/None named you yet, and I can see why\./.test(day0) && !/\b0 of\b|0\/4/.test(day0), "Day 0 at zero: no bare 0 of 4")
    const nudge = await textOf(await load("ConnectGoogleNudgeEmail"), cases[1][1])
    assert.ok(/I’m already checking what the four AIs say/.test(nudge), "the reminder says the work is running")
    // Starter's one Search Console note: the payoff first, the owner in control, nothing from Pro.
    const search = await textOf(await load("ConnectGoogleNudgeEmail"), cases[3][1])
    assert.ok(/Connect Search Console and I’ll show which searches you almost rank for\./.test(search), "payoff-led")
    assert.ok(/when you’re ready/.test(search) && /I won’t ask again/.test(search), "the owner is in control, and it is the only ask")
    assert.ok(!PRO_ONLY.test(search) && !/listing|reviews|Business Profile|\$\s?\d/i.test(search), "Starter: AI search only, no listing promises, no price")
    assert.ok(/Connect Search Console/.test(search) && /I’m already checking what the four AIs say/.test(search))
  })

  await test("subjects: the audit's new lines, no emoji, no score-first, the plan named in the welcome", () => {
    const all = [
      subjects.welcome({ plan: "pro", businessName: "CoolAir Pro" }), subjects.welcome({ plan: "comped", businessName: null }),
      subjects.auditResults({ businessName: "CoolAir Pro", engines: [] }), subjects.paymentFailure(), subjects.reconnect(),
      subjects.connectNudge({}), subjects.connectNudge({ listing: false }), subjects.connectNudge({ isSecondNudge: true, postsWaiting: 4 }), subjects.connectNudge({ isSecondNudge: true, postsWaiting: 1 }),
      subjects.weekOneRecap({ businessName: "CoolAir Pro", postsPublished: 0, competitorRuns: 0, contentGapRuns: 0, newReviewAlerts: 0 }),
      subjects.win({ engine: "ChatGPT", businessName: "CoolAir Pro" }), subjects.win({ engine: null, scoreRise: { from: 40, to: 52 } }), subjects.teamInvite({ inviter: "James", brand: "CoolAir Pro" }),
    ]
    for (const s of all) { houseRules(`subject "${s}"`, s); assert.ok(!/\p{Extended_Pictographic}/u.test(s), `emoji in "${s}"`) }
    assert.equal(subjects.welcome({ plan: "pro", businessName: "CoolAir Pro" }), "Your Pro plan is on. I’ve started on CoolAir Pro.")
    assert.equal(subjects.connectNudge({}), "One sign-in and I can post to Google for you.")
    assert.equal(subjects.connectNudge({ isSecondNudge: true, postsWaiting: 4 }), "4 Google posts are written and waiting.")
    assert.equal(subjects.connectNudge({ listing: false }), "See the searches you almost rank for.")
    assert.equal(subjects.win({ engine: "ChatGPT", businessName: "CoolAir Pro" }), "ChatGPT now names CoolAir Pro.")
    assert.equal(subjects.reconnect(), "Google signed me out. 30 seconds to fix.")
  })

  await test("lifecycle: paying Pro and up only for the listing reminder; unsubscribed people get nothing; members get their own link", () => {
    const life = readFileSync("src/app/api/cron/lifecycle/route.ts", "utf8")
    assert.match(life, /const needsListing = hasMarketing\(user\) && !listingOn/)
    assert.match(life, /if \(second && postsWaiting === 0\)/)
    // Starter: ONE gentle Search Console note, 3 to 5 days after paying, only while it isn't connected.
    const D = 86_400_000, paid = new Date("2026-11-20T12:00:00Z"), on = (d: number) => paid.getTime() + d * D
    const due = (d: number, o: { pro?: boolean; searchConnected?: boolean } = {}) => searchReminderDue({ pro: false, searchConnected: false, ...o, paidAt: paid, now: on(d) })
    assert.deepEqual([0, 1, 2.9, 3, 4, 5.9, 6, 9].map((d) => due(d)), [false, false, false, true, true, true, false, false])
    assert.equal(due(4, { searchConnected: true }), false, "connected: nothing to ask")
    assert.equal(due(4, { pro: true }), false, "Pro and up get the listing reminders, not this one")
    assert.match(life, /emailKey = "connect-search-console"/)
    assert.match(life, /alreadySent\.has\(`\$\{user\.id\}:\$\{emailKey\}`\)/, "once: deduped on the ledger")
    assert.match(life, /canEmail\(user\.email, "lifecycle"/, "through the shared gate")
    assert.match(life, /sendConnectGoogleNudgeEmail\(user\.email, \{ firstName, businessName, listing: false \}/)
    assert.equal((life.match(/listing: false/g) ?? []).length, 1, "no other Starter connect reminder")
    const mail = readFileSync("src/lib/email.ts", "utf8")
    for (const fn of ["sendReconnectEmail", "sendConnectGoogleNudgeEmail", "sendWeekOneRecapEmail", "sendWinEmail"]) assert.match(mail, new RegExp(`export async function ${fn}\\([^)]*who: Recipient\\) \\{\\s*const \\{ footer, unsub \\} = await legalFor\\(`), `${fn} must carry the legal footer`)
    assert.match(mail, /if \(await isEmailSuppressed\(to\)\) throw new EmailSkipped\("unsubscribed"/)
    assert.match(readFileSync("src/lib/agent/briefing-send.ts", "utf8"), /main\.member \? memberUnsubLinks\(main\.member\.id, to\)/)
    assert.match(readFileSync("src/lib/ad-report/links.ts", "utf8"), /adReportUnsubLinks\(user\.id, extra\)/)
  })

  // Owner, 2026-12-01: the first customer email read "Thanks for choosing Growth Turbine. We wanted to check in…".
  await test("customer email: real facts or one question, never filler", async () => {
    const F = await import("../src/lib/email-campaigns/facts-rules")
    // Not enough: nothing, or services alone (specific, but no reason to open).
    assert.equal(F.enoughFacts([]), false)
    assert.equal(F.enoughFacts([{ kind: "services", text: "Capital raising campaigns; investor outreach" }]), false)
    assert.equal(F.enoughFacts([{ kind: "season", text: "  " }]), false, "an empty angle is not a fact")
    // Enough: any one real reason to open.
    for (const kind of ["note", "page", "post", "season", "review"] as const) assert.equal(F.enoughFacts([{ kind, text: "x" }]), true, kind)
    // Which reason leads: the owner's note, then the linked page, a date, a new post, review praise.
    const all = (["review", "post", "season", "page", "note", "services"] as const).map((kind) => ({ kind, text: kind }))
    assert.equal(F.leadAngle(all)!.kind, "note")
    assert.equal(F.leadAngle(all.filter((a) => a.kind !== "note" && a.kind !== "page"))!.kind, "season")
    assert.equal(F.leadAngle([{ kind: "services", text: "x" }]), null)
    assert.deepEqual(F.angleLines([{ kind: "season", text: "Family Day is Monday, February 15, 2027 (in 12 days)." }, { kind: "services", text: "" }]), ["COMING UP ON THE CALENDAR: Family Day is Monday, February 15, 2027 (in 12 days)."])
    // Filler is rejected wherever it appears; a real opener passes.
    for (const bad of ["Thanks for choosing Growth Turbine. We wanted to check in and say we’re here whenever you need us again.", "Just checking in to see how things are going.", "A quick hello from Growth Turbine", "I hope this email finds you well.", "Thank you for being a valued customer."]) assert.ok(F.fillerIn(bad), bad)
    for (const good of ["Family Day is February 15, and our hours change that week.", "We just published a guide to Reg CF timelines.", "Saturday appointments start next month."]) assert.equal(F.fillerIn(good), null, good)
    // The question follows the voice guide and is one question.
    houseRules("owner question", F.OWNER_QUESTION + " " + F.QUESTION_TITLE + " " + F.QUESTION_WHY)
    assert.equal((F.OWNER_QUESTION.match(/\?/g) ?? []).length, 1)
    assert.ok(F.isNeedsOwnerNote(new F.NeedsOwnerNote()) && !F.isNeedsOwnerNote(new Error("x")))
    // The writer: no filler template is left, it checks the facts first, and both failure paths ask the owner.
    const { readFileSync } = await import("node:fs")
    const w = readFileSync("src/lib/email-campaigns/write.ts", "utf8")
    assert.ok(!/Thanks for choosing|wanted to check in and say|A quick hello from/.test(w.replace(/^\s*(\/\/|- Never open).*$/gm, "")), "the filler template is gone")
    assert.match(w, /if \(!enoughFacts\(angles\)\) throw new NeedsOwnerNote\("no_facts"\)/)
    assert.match(w, /throw new NeedsOwnerNote\("rejected"\)/)
    assert.match(w, /if \(fillerIn\(all\)\) return/)
    // Every caller turns it into the question (never an error page, never a silent filler email).
    for (const f of ["src/app/api/agent/email/route.ts", "src/app/api/cron/email-campaigns/route.ts", "src/lib/workspace/email.ts", "src/lib/chat/deps.ts"]) assert.match(readFileSync(f, "utf8"), /isNeedsOwnerNote/, f)
    // Email & Flows asks for the mailing address once on a screen.
    const view = readFileSync("src/components/workspace/EmailView.tsx", "utf8")
    assert.equal((view.match(/>Add my address</g) ?? []).length, 1, "one 'Add my address' button")
  })

  console.log(`\n${passed} tests passed`)
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })

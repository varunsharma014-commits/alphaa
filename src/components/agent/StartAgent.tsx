"use client"

import { friendlyError } from "@/lib/errors"
import { AgentWorkPreview } from "@/components/agent/AgentWorkPreview"
import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AgentFeed, Composer } from "./AgentFeed"
import { agent, user, type Block, type Chip, type Message } from "@/lib/agent/types"
import { track } from "@/lib/gtag"
import { fbTrack } from "@/lib/pixel"
import type { ScanResult, EngineEvidence, ScanQuestion } from "@/types/scan"
import type { SiteChecks } from "@/lib/site-check"
import { CHECK_SHORT, CHECK_GROUP, CHECK_IMPACT, GROUP_TITLE, type CheckGroup, type CheckKey } from "@/lib/site-check-labels"
import type { SiteCheck, SiteCheckItem } from "@/lib/site-check"
import type { IdentifyResult } from "@/app/api/scan/identify/route"
import { BRAND } from "@/lib/brand"
import { localPrice } from "@/lib/local-price"
import { PLAN_PRICES } from "@/lib/constants"
import { GUARANTEE_LINE, REFUND_LINE } from "@/lib/offer-copy"
import { GROWTH_ON_SALE } from "@/lib/growth"
import type { Snapshot } from "@/lib/scan-snapshot"
import { NURTURE_DE_FINE, NURTURE_EU_FINE, NURTURE_NOTICE, NURTURE_OPTIN_LABEL, visitorConsentRegion } from "@/lib/nurture-consent"
import { SCAN_ENGINES, checkCounts, checkScore, firstQuestionLine, namedInstead, namedMark, overallLine, pickIdeas, shortDate, socialLine, summarizeScan, type ScanSummary } from "@/lib/scan-summary"

type Phase = "website" | "manual" | "scanning" | "result" | "claimed"

const ENGINES = SCAN_ENGINES

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}
function isEvidence(v: unknown): v is EngineEvidence {
  return isRecord(v) && typeof v.response === "string" && typeof v.appeared === "boolean"
}
function domainOf(url: string): string {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "")
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
  }
}

const STEP_LABELS = (domain: string, local: boolean) => [
  `Reading ${domain}`,
  local ? "Working out what customers near you ask" : "Working out what customers ask",
  "Asking ChatGPT, Gemini, Claude and Perplexity",
  "Checking who they named instead",
]
// Live status lines under the running step, so the 60-second wait never looks frozen.
const STEP_TICKER = (domain: string): string[][] => [
  [`Opening ${domain}`, "Reading what you do and where", "Finding your services"],
  ["Thinking like a customer would", "Picking the question people actually ask", "Checking how often it gets asked"],
  ["Asking ChatGPT…", "Asking Gemini…", "Asking Claude…", "Asking Perplexity…", "Reading their answers"],
  ["Checking who got named instead", "Reading your site the way AI does", "Running 23 checks", "Drafting your first fix"],
]
const PROGRESS_DONE: Record<string, number> = { site: 0, profile: 1, engines: 2, insights: 3 }

// Not shown as pills (they invited doubt at checkout): answered when typed.
const CANNED: Record<string, string> = {
  "What exactly will you do?":
    "Every week I check what ChatGPT, Gemini, Claude and Perplexity say about you, fix your website so they and Google can name you, and write blog posts that answer what your customers ask. On Pro I also post to your Google listing in your voice, reply to your reviews, write 3 social posts a week in your brand colours and write emails for your past customers, ready in your email platform. On Growth (early access) I’ll run your Google or Meta ads too, when ads open. With Autopilot on, finished work goes out on its own after a stop window of up to 3 days; with it off, each item waits for your OK. You never touch code.",
  "Is this real?":
    "Yes. The answer above is what that AI returned a few seconds ago. I asked it live, the same way a customer would. The sources list is what Google shows for the same search. The people-per-month figure is an estimate, and I label it as one.",
  "How much?":
    // {starter} / {pro} / {growth} become local prices when answered (localPrice).
    `{starter} a month for Starter, month to month: every week I get you named by ChatGPT, Gemini, Claude and Perplexity, write your blog posts, a social post and a Google post, and reply to your reviews. Pro ({pro}) does more of each and adds emails to past customers and lead tracking. Growth ({growth}, early access) adds Google and Meta ads for 2 ad accounts. Cancel online in a minute, no contract. ${GUARANTEE_LINE}`,
}

// Where the conversation runs:
//  public: /start, a visitor; ends with "Hire your agent" → sign up.
//  setup:  /onboarding, just signed up. The SAME full check as /start (brand cards, first week),
//          with the picked plan and price shown from the first line; ends with checkout.
//  resume: /onboarding, business already known; straight to checkout.
export type StartMode = "public" | "setup" | "resume"

const CHECKOUT = "#checkout"

// Same promise as the homepage hero (lib/... cron/guarantee enforces it). Shown wherever the price is.
const GUARANTEE = GUARANTEE_LINE
const REFUND = REFUND_LINE

/** Opening lines for a local market page (/de, /fr…): the rest of the
 *  conversation is still English. */
export type StartGreet = { lines: string[]; ask: string; hint: string; idleHint: string; startHere?: string; work?: { title: string; steps: string[] }; agentLabel?: string }

/** Plans the agent conversation can sell (/onboarding?plan=…). */
export type AgentPlan = "starter" | "pro" | "growth"
const PLAN_LINE: Record<AgentPlan, string> = {
  starter: "Starter plan: I get you named by ChatGPT, Gemini, Claude and Perplexity. I check what they say every week, fix your website and write 4 blog posts a month, so more customers find you and you get your time back.",
  pro: "Pro plan: everything except ads. I write your social media too, 3 branded posts a week, post to your Google listing, reply to your reviews, write your customer emails and put them in your email platform (Klaviyo, Mailchimp, Brevo…) ready to send, and show which calls and forms your marketing brought in, for up to 3 locations. With Autopilot on, work goes out on its own after a stop window of up to 3 days; with it off, each item waits for your OK.",
  growth: "Growth plan (early access): everything in Pro, plus I build and tune your Google and Meta ads for 2 ad accounts when ads open. Nothing spends until you approve it.",
}

/** "$79 a month. Month to month." or, billed yearly (USD only), "$66 a month, billed yearly ($790 a year)." */
function priceText(plan: AgentPlan, annual: boolean): string {
  if (!annual) return `${localPrice(plan)} a month. Month to month.`
  const p = PLAN_PRICES[plan]
  return `$${p.annual} a month, billed yearly ($${p.annualTotal.toLocaleString("en-US")} a year).`
}

const PLAN_NAME: Record<AgentPlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth" }

function greeting(mode: StartMode, name?: string, greet?: StartGreet, embedded = false, plan: AgentPlan = "starter", annual = false, firstName?: string | null): Message[] {
  if (greet && mode === "public") {
    // Embedded with a work list: the question sits under the list instead (AgentWorkPreview).
    const ask = embedded && greet.work ? [] : [{ kind: "text" as const, text: greet.ask, big: true }]
    return [agent([...greet.lines.map((t) => ({ kind: "text" as const, text: t })), ...ask], "greet")]
  }
  if (mode === "resume") {
    return [
      agent(
        [
          { kind: "text", text: name ? `Welcome back. I’ve got ${name} ready to go.` : "Welcome back. You’re all set up." },
          ...(PLAN_LINE[plan] ? [{ kind: "text" as const, text: PLAN_LINE[plan] }] : []),
          { kind: "text", text: priceText(plan, annual), big: true },
          { kind: "text", text: `${GUARANTEE} Cancel online in a minute, no contract. I start the day you say go.` },
          { kind: "text", text: REFUND },
          { kind: "cta", chip: { label: "Get started →", action: { type: "link", href: CHECKOUT }, primary: true } },
        ],
        "greet"
      ),
    ]
  }
  return [
    agent(
      mode === "setup"
        ? [
            { kind: "text", text: `You’re in${firstName ? `, ${firstName}` : ""}. I’m Agent Winnie, your AI marketing agent.` },
            { kind: "text", text: `You picked ${PLAN_NAME[plan]}: ${priceText(plan, annual)} Nothing is charged until you tap “Get started”. ${GUARANTEE}` },
            { kind: "text", text: "No forms. Give me your website and I’ll check where your customers find you today, read your brand and write your first week of marketing before you pay." },
            { kind: "text", text: "What’s your website?", big: true },
          ]
        : [
            { kind: "text", text: "Hi. I’m Agent Winnie, your AI marketing agent." },
            { kind: "text", text: "Give me your website. I’ll see where your customers find you today, then write your first week of marketing." },
            // In the homepage hero the question sits under the work list instead (AgentWorkPreview).
            ...(embedded ? [] : [{ kind: "text" as const, text: "What’s your website?", big: true }]),
          ],
      "greet"
    ),
  ]
}

// embedded: the same conversation inside the homepage hero window. It scrolls
// inside its own box and never moves the page.
export function StartAgent({
  mode = "public",
  resumeName,
  embedded = false,
  greet,
  autoCheckout = false,
  handoff,
  plan: buyPlan = "starter",
  annual = false,
  account,
}: {
  mode?: StartMode
  resumeName?: string
  embedded?: boolean
  greet?: StartGreet
  /** resume only: the visitor already tapped "Get started" before signing up: open checkout now, no second tap. */
  autoCheckout?: boolean
  /** embedded only: send the typed website to this page (e.g. /start?site=…) instead of scanning in place. */
  handoff?: string
  /** onboarding only: the plan picked on /pricing (default Starter). */
  plan?: AgentPlan
  /** onboarding only: billed yearly (picked on /pricing). */
  annual?: boolean
  /** onboarding only: the signed-in account. The email unlocks the first week without asking
   *  for it again; a known first name is used and never asked for. */
  account?: { email?: string | null; firstName?: string | null }
}) {
  // Public and setup run the whole check; resume goes straight to checkout.
  const full = mode !== "resume"
  const [messages, setMessages] = useState<Message[]>(() => greeting(mode, resumeName, greet, embedded, buyPlan, annual, account?.firstName))
  const [phase, setPhase] = useState<Phase>(mode === "resume" ? "result" : "website")
  // Read inside async handlers (onEmail runs mid-scan), where the state value would be stale.
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [settled, setSettled] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const scanRef = useRef<{ id: string; businessName: string; domain: string } | null>(null)
  const identRef = useRef<Partial<IdentifyResult>>({})
  const draftedRef = useRef(false)
  // The address given while the scan was still running (so the close doesn't ask twice).
  const emailRef = useRef<string | null>(mode === "setup" ? account?.email?.trim() || null : null)
  // Asked once: with the email on /start, or while the check runs in setup. Optional.
  const nameRef = useRef<string | null>(account?.firstName?.trim() || null)
  const nameAsked = useRef(false)
  // Once the results are in, the next step stays in reach at the bottom of the screen.
  const [hasResult, setHasResult] = useState(false)
  // What the pitch ties back to: the scan, the cards, the post shown before the email.
  const resultRef = useRef<ScanResult | null>(null)
  const snapRef = useRef<Snapshot | null>(null)
  const teaserRef = useRef<Teaser | null>(null)
  const weekRef = useRef<{ title: string; kind: string }[]>([])
  const weekStarted = useRef(false)
  const summaryRef = useRef<ScanSummary | null>(null)

  const push = useCallback((...m: Message[]) => setMessages((prev) => [...prev, ...m]), [])
  const patch = useCallback((id: string, fn: (m: Message) => Message) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)))
  }, [])

  // Signed up from the scan's "Get started": they already said yes, so go
  // straight to checkout instead of asking a second time on /onboarding.
  const autoRan = useRef(false)
  useEffect(() => {
    if (!autoCheckout || mode !== "resume" || autoRan.current) return
    autoRan.current = true
    void checkout()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCheckout, mode])

  // /start?site=… (handed over from the homepage box): start on that website straight away.
  const siteRan = useRef(false)
  useEffect(() => {
    if (mode !== "public" || embedded || siteRan.current) return
    const site = new URLSearchParams(window.location.search).get("site")?.trim()
    if (!site) return
    siteRan.current = true
    setStarted(true)
    void submit(site.slice(0, 200))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const boxRef = useRef<HTMLDivElement>(null)
  // Embedded, before the first answer: the box stays short and the website
  // field sits right under the question, with a "start here" cue.
  const [started, setStarted] = useState(false)
  const idle = embedded && !started && phase === "website"
  const typed = useTypedExamples(idle && !input)

  useEffect(() => {
    // Embedded: focus without scrolling, and only once the visitor has typed.
    if (settled && !busy && (!embedded || phase !== "website")) inputRef.current?.focus({ preventScroll: embedded })
  }, [settled, busy, embedded, phase])

  // Embedded: keep the box pinned to the newest line unless the visitor has
  // scrolled up to read.
  useEffect(() => {
    const box = boxRef.current
    if (!embedded || !box) return
    let lastHeight = box.scrollHeight
    const obs = new MutationObserver(() => {
      const nearBottom = lastHeight - box.scrollTop - box.clientHeight < 140
      if (nearBottom) box.scrollTop = box.scrollHeight
      lastHeight = box.scrollHeight
    })
    obs.observe(box, { childList: true, subtree: true, characterData: true })
    return () => obs.disconnect()
  }, [embedded])

  // ── step 2: run the real scan and narrate it ──────────────────────────────
  async function runScan(ident: { businessName: string; city: string; businessType: string; websiteUrl: string }) {
    const domain = domainOf(ident.websiteUrl || ident.businessName)
    setPhase("scanning")
    setBusy(true)
    const where = ident.city ? `, ${ident.city}` : ""
    push(
      agent([
        { kind: "text", text: `${ident.businessName}${where}. First, let me see where your customers find you today. I’ll ask the AIs about you the way a customer would. About 60 seconds.` },
        { kind: "steps", items: STEP_LABELS(domain, !!ident.city), done: 0, ticker: STEP_TICKER(domain) },
      ], "scan-steps")
    )
    track("scan_started")

    let scanId: string
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: ident.businessName,
          city: ident.city || "your area",
          businessType: ident.businessType || "business",
          websiteUrl: ident.websiteUrl,
          // setup: the signed-in address, so the first week needs no second ask.
          ...(mode === "setup" && emailRef.current ? { email: emailRef.current } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.scanId) throw new Error(data.error || "scan failed")
      scanId = data.scanId
    } catch {
      setBusy(false)
      push(agent([{ kind: "text", text: "Something on my side didn’t start. Give me the website again and I’ll retry." }]))
      setPhase("website")
      return
    }
    scanRef.current = { id: scanId, businessName: ident.businessName, domain }
    // Start reading the brand (logo, colours, tone) while the AIs answer.
    if (full) void fetch("/api/scan/snapshot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scanId }) }).catch(() => null)
    // The 60-second wait is the best moment to ask for the address: most visitors who
    // leave never come back, and 2 of 21 left one when we only asked at the end (Nov 2026).
    if (mode === "public") {
      push(
        agent([
          { kind: "text", text: "While I work: where should I send your full report? Once I’m done, I’ll also write your first week of marketing." },
          emailBlock("Send it to me"),
        ], "scan-email")
      )
    } else if (mode === "setup" && !nameRef.current && !nameAsked.current) {
      nameAsked.current = true
      push(
        agent([
          { kind: "text", text: "While I work: what should I call you? Skip it if you like." },
          { kind: "form", formId: "first-name", fields: [{ name: "firstName", label: "First name (optional)", type: "text", placeholder: "First name" }], cta: "That’s me" },
        ], "scan-name")
      )
    }

    // Poll. Real stage markers drive the step list.
    const started = Date.now()
    let result: ScanResult | null = null
    while (Date.now() - started < 160_000) {
      await new Promise((r) => setTimeout(r, 2500))
      try {
        const r = await fetch(`/api/scan/result?id=${scanId}`, { cache: "no-store" })
        const d = await r.json()
        if (d.ready && d.result) {
          result = d.result as ScanResult
          break
        }
        const done = PROGRESS_DONE[d.progress as string] ?? 0
        patch("scan-steps", (m) => ({
          ...m,
          blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, done } : b)),
        }))
      } catch {}
    }
    patch("scan-steps", (m) => ({ ...m, blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, done: 4 } : b)) }))

    if (!result) {
      setBusy(false)
      push(agent(emailRef.current
        ? [{ kind: "text", text: `The AIs are slow to answer right now. I’ll keep trying and send the report to ${emailRef.current} the moment it’s ready.` }]
        : [{ kind: "text", text: "The AIs are slow to answer right now. I’ll keep trying. Leave me your email and I’ll send the report the moment it’s ready." }, emailBlock()]))
      setPhase("result")
      return
    }

    // Quick-fix draft in parallel with the narration (~15s).
    const quickFix = fetch("/api/scan/quick-fix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scanId }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)

    {
      const resp = isRecord(result.engineResponses) ? result.engineResponses : {}
      const ev = ENGINES.map((e) => (isEvidence(resp[e]) ? (resp[e] as EngineEvidence) : null))
      track("scan_result_shown", { named: ev.filter((x) => x?.appeared).length, checked: ev.filter(Boolean).length })
    }
    resultRef.current = result
    const post = (url: string) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scanId }) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    const snapP: Promise<Snapshot | null> = full ? post("/api/scan/snapshot").then((d) => (d?.snapshot as Snapshot) ?? null) : Promise.resolve(null)
    // One finished post (text only) before the email ask, or before the week for someone who
    // signed up first (setup: the address is on file, they still see the same finished post).
    const wantTeaser = full && (!emailRef.current || mode === "setup")
    const teaserP: Promise<Teaser | null> = wantTeaser ? post("/api/scan/week/teaser").then((d) => (d?.teaser as Teaser) ?? null) : Promise.resolve(null)
    const offer = mode === "public"
      ? { href: proHref(scanId), label: "Hire your agent →", line: `Pro is ${localPrice("pro")} a month for all of it. Starter is ${localPrice()} a month for the weekly basics. ${GUARANTEE}` }
      : { href: CHECKOUT, label: "Get started →", line: `${PLAN_NAME[buyPlan]}: ${priceText(buyPlan, annual)} ${GUARANTEE}` }
    // Every count on the page comes from this one summary (lib/scan-summary.ts).
    const summary = summarizeScan(result.engineResponses, result.ogData)
    summaryRef.current = summary
    push(...narrate(result, summary, ident.businessName, domain, offer, mode === "public" || buyPlan !== "starter"))
    setHasResult(true)

    const qf = (await quickFix) as { faqHtml?: string; quickFix?: { faqHtml?: string } } | null
    const faq = qf?.faqHtml ?? qf?.quickFix?.faqHtml
    if (faq && faq.length > 40) {
      draftedRef.current = true
      const og = isRecord(result.ogData) ? (result.ogData as Record<string, unknown>) : {}
      const siteBlocked = !!(isRecord(og.siteChecks) && isRecord(og.siteChecks.you) && og.siteChecks.you.blocked)
      const faqCheck = isRecord(og.siteChecks) && isRecord(og.siteChecks.you) && Array.isArray(og.siteChecks.you.checks) ? (og.siteChecks.you.checks as { key: string; ok: boolean | null }[]).find((c) => c.key === "faq") : null
      const hasFaq = faqCheck?.ok === true
      push(
        agent([
          { kind: "text", text: hasFaq
            ? (summary.skipped > 0 ? "I’ve already started. Here’s an FAQ block for the questions AI answered without you, in a form AI can quote:" : "I’ve already started. Here’s an FAQ block for the questions customers ask AI, in a form AI can quote:")
            : `I’ve already started. Here’s the first page AI needs and your site doesn’t have: the questions customers ask before they ${insightsLocal(result) ? "call" : "buy"}.` },
          { kind: "doc", title: `${domain} FAQ`, meta: "draft · not published", html: faq, clamp: true },
          { kind: "text", text: `${siteBlocked ? "Written from what the AIs already know about you: your site wouldn’t let me in." : "Written from your own site."} Anything in [brackets] is a fact your site doesn’t give yet. It’s a draft; nothing is on your site.` },
        ])
      )
    }

    // The brand / content / competitor cards, one finished post, then the first week. The same
    // on /start and for someone who signed up first (setup): nobody sees less for signing up.
    const snap = await snapP
    snapRef.current = snap
    if (snap) push(...snapshotCards(snap, summary, ident.businessName))
    if (wantTeaser) {
      const teaser = await teaserP
      teaserRef.current = teaser
      if (teaser?.text) {
        // Text only: no image on this post (owner decision, 2026-11-27).
        push(agent([
          { kind: "text", text: "Here’s one post from your first week, finished, in your voice:" },
          { kind: "doc", title: teaser.title, meta: "Social post · draft", text: teaser.text },
          { kind: "text", text: teaser.why },
        ]))
      } else {
        const plan = buildPlan(result, ident.businessName)
        push(agent([{ kind: "receipt", title: "What I’d start with", items: plan }]))
      }
    }
    setBusy(false)
    setPhase("result")
    if (emailRef.current) await runWeekDemo(scanId, ident.businessName)
    else if (mode === "public") {
      // The ask while scanning wasn't answered: this is now the only email ask.
      patch("scan-email", (m) => ({ ...m, blocks: [{ kind: "text", text: "While I work, I’m reading your site the way AI does." }] }))
      nameAsked.current = false // that form is gone: the gate below carries the optional first name
      push(weekGate(ident.businessName, !!teaserRef.current?.text, scanId))
    } else {
      // setup without an address on file: no gate, straight to the plan.
      push(priceMessage(scanId))
    }
  }

  function priceMessage(scanId: string, afterWeek = false): Message {
    if (mode === "public") return pitch(scanId, afterWeek)
    const result = resultRef.current
    const plan = result ? buildPlan(result, scanRef.current?.businessName ?? "your business") : []
    return agent([
      { kind: "text", text: afterWeek ? "Want me to post these and do this every week?" : "Here’s what I’d do for you this week.", big: true },
      ...(plan.length ? [{ kind: "receipt", title: "What I’d fix first", sub: `${plan.length} things`, items: plan } as Block] : []),
      ...(PLAN_LINE[buyPlan] ? [{ kind: "text", text: PLAN_LINE[buyPlan] } as Block] : []),
      { kind: "text", text: `${PLAN_NAME[buyPlan]}: ${priceText(buyPlan, annual)} ${GUARANTEE} Cancel online in a minute, no contract.` },
      { kind: "text", text: REFUND },
      { kind: "cta", chip: { label: "Get started →", action: { type: "link", href: hireHref(scanId) }, primary: true } },
    ], "ask")
  }

  // The close on /start: the whole agent, tied to what this check found, leading to Pro.
  function pitch(scanId: string, afterWeek: boolean): Message {
    const result = resultRef.current
    const snap = snapRef.current
    const og = result && isRecord(result.ogData) ? (result.ogData as Record<string, unknown>) : {}
    const sc = isRecord(og.siteChecks) ? (og.siteChecks as unknown as SiteChecks) : null
    const q = typeof (og.insights as Record<string, unknown> | undefined)?.query === "string" ? String((og.insights as Record<string, unknown>).query) : null
    const worst = sc?.you && !sc.you.blocked ? hurtingMost(sc.you)[0] : null
    const google = weekRef.current.find((i) => i.kind === "google")
    const social = teaserRef.current?.title ?? weekRef.current.find((i) => i.kind === "social")?.title
    const idea = snap?.content.ideas[0]
    const rival = snap?.competitors.find((r) => r.has.length)
    const blog = snap?.content.blog
    const items = [
      `AI search: ${draftedRef.current && q ? `publish the FAQ answers I drafted, aimed at “${q}”` : "answer the questions AI asks about you"}${worst && PLAN_STEP[worst.key] ? `; then ${PLAN_STEP[worst.key]!.charAt(0).toLowerCase()}${PLAN_STEP[worst.key]!.slice(1)}` : ""}`,
      `Website and blog: ${idea ? `write “${idea.title}”` : "write posts that answer what customers ask AI"}${blog?.lastDate ? ` (your last post I found is from ${shortDate(blog.lastDate) ?? blog.lastDate})` : blog && !blog.found ? " (I didn’t find a blog on your site)" : ""}`,
      `Social: 3 posts a week in your colours${social ? `, starting with “${social}”` : ""}`,
      `Google: 4 updates a week on your Google listing${google ? `, starting with “${google.title}”` : ""}, and replies to your reviews`,
      `Email: notes that bring past customers back, ready in your email platform`,
      ...(rival ? [`Competitors: close the gap on ${rival.name} (they have ${rival.has.slice(0, 2).join(" and ")})`] : []),
      `Ads (Growth, early access): your Google or Meta ads, when ads open`,
    ]
    const growth: Chip = GROWTH_ON_SALE
      ? { label: `Growth with ads: ${localPrice("growth")}/mo`, action: { type: "link", href: `/signup?plan=growth_monthly&scan=${scanId}` } }
      : { label: "Join Growth early access (ads)", action: { type: "growth-waitlist" } }
    return agent([
      { kind: "text", text: afterWeek ? "Want me to post these and do this every week?" : "Here’s what I’d do this week.", big: true },
      { kind: "text", text: "I’m your marketing agent, not just an AI check. From what I found today:" },
      { kind: "receipt", title: "What I’d do this week", sub: "on Pro", items },
      { kind: "text", text: "You choose how it goes out. With Autopilot on, finished work goes out on its own, with up to 3 days to stop anything first. With it off, each item waits for your OK." },
      { kind: "text", text: `Pro is ${localPrice("pro")} a month, month to month, or two months free billed yearly. ${GUARANTEE} Cancel online in a minute.` },
      { kind: "text", text: REFUND },
      { kind: "cta", chip: { label: "Hire your agent →", action: { type: "link", href: proHref(scanId) }, primary: true } },
      { kind: "text", text: `Want the weekly basics only? Starter is ${localPrice()} a month.` },
      { kind: "chips", items: [{ label: `Starter, the weekly basics: ${localPrice()}/mo`, action: { type: "link", href: `/signup?plan=starter_monthly&scan=${scanId}` } }, growth] },
    ], "ask")
  }

  // The email gate: one first week per address. Asked only when the first ask went unanswered.
  function weekGate(name: string, shownOne = false, scanId?: string): Message {
    return agent([
      { kind: "text", text: shownOne ? "Want the rest of your week?" : "Now let me show you what I’d actually do.", big: true },
      { kind: "text", text: shownOne
        ? `I’ll write ${name}’s Google post and another social post now, in your voice, planned around what’s happening this week. Where should I send them?`
        : `I’ll write ${name}’s first week of marketing right now: a Google post and 2 social posts, in your voice, with photos, planned around what’s happening this week. Where should I send it?` },
      emailBlock(shownOne ? "Write the rest of my week" : "Write my first week"),
      // "Hire your agent" stays in reach in the bar at the bottom of the screen: no second button here.
      ...(scanId ? [{ kind: "text" as const, text: `Ready now? Hire me and I start this week: Pro is ${localPrice("pro")} a month for all of it.` }] : []),
    ], "week-gate")
  }

  async function runWeekDemo(scanId: string, name: string) {
    if (weekStarted.current) return
    weekStarted.current = true
    setBusy(true)
    track("week_preview_started")
    let id = scanId
    let again = false
    try {
      const r = await fetch("/api/scan/week", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scanId }) })
      const d = await r.json()
      if (!r.ok || !d.id) {
        push(agent([{ kind: "text", text: friendlyError(d.error, "I couldn’t start writing just now. Try again in a minute.") }]), priceMessage(scanId))
        setBusy(false)
        return
      }
      id = d.id
      again = !!d.again
      // One first week per address. Signed in and checking another website: the earlier week
      // belongs to a different business, so don't show it here.
      if (again && mode !== "public" && id !== scanId) {
        push(priceMessage(scanId))
        setBusy(false)
        return
      }
    } catch {
      push(agent([{ kind: "text", text: "I couldn’t reach the server. Try again in a minute." }]), priceMessage(scanId))
      setBusy(false)
      return
    }
    push(agent([
      { kind: "text", text: again ? "You already have a first week from me. Here it is." : `Writing ${name}’s first week now. About a minute.` },
      { kind: "steps", items: ["Reading your logo, colours and how you write", "Looking up what’s happening this week", "Planning your first week", "Writing your Google post", "Writing 2 social posts with photos"], done: 0 },
    ], "week-steps"))
    type W = import("@/lib/demo-week").PublicWeek
    let week: W | null = null
    const t0 = Date.now()
    while (Date.now() - t0 < 200_000) {
      try {
        const r = await fetch(`/api/scan/week?id=${id}`, { cache: "no-store" })
        const d = (await r.json()) as { week?: W }
        if (d.week) {
          const w = d.week
          patch("week-steps", (m) => ({ ...m, blocks: m.blocks.map((b) => (b.kind === "steps" ? { ...b, items: w.steps.map((s) => s.text), done: w.steps.filter((s) => s.done).length } : b)) }))
          if (w.status !== "running") { week = w; break }
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 2500))
    }
    setBusy(false)
    if (!week || week.status === "failed" || !week.items.some((i) => i.text)) {
      push(agent([{ kind: "text", text: "Writing took longer than it should, so I stopped here. Once you start, I write a week like this for you every week." }]), priceMessage(scanId))
      return
    }
    track("week_preview_shown")
    weekRef.current = week.items.filter((i) => i.text).map((i) => ({ title: i.title, kind: i.kind }))
    const label = { google: "Google post", social: "Social post" } as const
    const out: Message[] = [agent([
      { kind: "text", text: `Here’s your first week${nameRef.current ? `, ${nameRef.current}` : ""}, ready to go.`, big: true },
      { kind: "text", text: `Written in your voice${week.voiceName ? ` (“${week.voiceName}”)` : ""}. Pictures here are made with AI. Once you start, your own photos come first.` },
      { kind: "receipt", title: "Your first week", items: week.items.filter((i) => i.text).map((i) => `${i.day} · ${label[i.kind]} · ${i.title}`) },
    ], "week")]
    if (week.trends.length) out.push(agent([
      { kind: "text", text: "What your customers are paying attention to this week:" },
      { kind: "sources", limit: 3, items: week.trends.map((t) => ({ name: t.title, detail: t.why, status: shortDate(t.when) ?? t.when ?? "", ok: true, href: t.url })) },
    ]))
    for (const it of week.items) {
      if (!it.text || it.teaser) continue // shown above already
      out.push(agent([
        { kind: "text", text: `${it.day}: ${it.why}` },
        { kind: "doc", title: it.title, meta: label[it.kind], text: it.text, image: it.image ?? undefined, square: it.kind === "social" },
      ]))
    }
    out.push(priceMessage(scanId, true))
    push(...out)
  }

  function hireHref(scanId: string) {
    return mode === "public" ? proHref(scanId) : CHECKOUT
  }
  // Same signup + checkout as the homepage "Hire your agent" button, with the scan carried over.
  function proHref(scanId: string) {
    return mode === "public" ? `/signup?plan=pro_monthly&scan=${scanId}` : CHECKOUT
  }

  function emailBlock(cta = "Send it →"): Block {
    const region = visitorConsentRegion()
    // The first name is asked once, here, and only if I don't have it yet. Optional.
    const askName = !nameRef.current && !nameAsked.current
    if (askName) nameAsked.current = true
    return {
      kind: "email",
      label: "Your email",
      placeholder: "you@yourbusiness.com",
      cta,
      fine: region.de ? NURTURE_DE_FINE : region.eu ? NURTURE_EU_FINE : NURTURE_NOTICE,
      ...(region.eu && !region.de ? { optIn: NURTURE_OPTIN_LABEL } : {}),
      ...(askName ? { askName: true } : {}),
    }
  }

  // ── step 1: website → identify ────────────────────────────────────────────
  async function submit(override?: string) {
    const text = (override ?? input).trim()
    if (!text) return
    if (handoff && phase === "website") {
      track("scan_input_submit", { from: "home_box" })
      window.location.href = `${handoff}?site=${encodeURIComponent(text.slice(0, 200))}`
      return
    }
    setInput("")
    push(user(text))

    if (phase === "result" || phase === "claimed") {
      const t = text.toLowerCase()
      const canned =
        /real|legit|trust|fake|true/.test(t) ? CANNED["Is this real?"]
        : /how much|price|cost|\$|pay|expensive/.test(t) ? CANNED["How much?"].replace("{starter}", localPrice()).replace("{pro}", localPrice("pro")).replace("{growth}", localPrice("growth"))
        : /what (exactly )?(will|do|would) you|what.*do for me|how does it work/.test(t) ? CANNED["What exactly will you do?"]
        : null
      push(agent([{ kind: "text", text: canned ?? (mode === "public" ? "Once you start I answer anything you ask here. For now, tap “Hire your agent”, or email yourself the report and I’ll take it from there." : "Once you start I answer anything you ask here. Tap “Get started” and I begin this week.") }]))
      return
    }

    if (phase === "manual") {
      const [name, city] = text.split(/,| in /i).map((s) => s.trim())
      if (!name) return
      await runScan({ businessName: name, city: city ?? "", businessType: identRef.current.businessType ?? "", websiteUrl: identRef.current.websiteUrl ?? "" })
      return
    }

    setBusy(true)
    try {
      const res = await fetch("/api/scan/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ websiteUrl: text }),
      })
      const data = await res.json()
      if (!res.ok) {
        identRef.current = { websiteUrl: text }
        setBusy(false)
        setPhase("manual")
        push(
          agent([
            { kind: "text", text: res.status === 400 ? "That doesn’t look like a website address. Try something like yourbusiness.com, or just tell me the business name and city." : `I couldn’t read ${data.domain || "that site"} well enough to be sure who you are.` },
            { kind: "text", text: "What’s the business called, and which city?", big: true },
          ])
        )
        return
      }
      const ident = data as IdentifyResult
      identRef.current = ident
      setBusy(false)
      await runScan(ident)
    } catch {
      setBusy(false)
      push(agent([{ kind: "text", text: "I lost the connection for a second. Send the website again?" }]))
    }
  }

  // ── chips & email ─────────────────────────────────────────────────────────
  async function onChip(chip: Chip) {
    if (chip.action.type === "ask") {
      push(user(chip.label), agent([{ kind: "text", text: "Sure. Where do I send it?" }, emailBlock()]))
    } else if (chip.action.type === "say") {
      push(user(chip.label), agent([{ kind: "text", text: chip.action.text }]))
    } else if (chip.action.type === "growth-waitlist") {
      growthForm(chip.label)
    } else if (chip.action.type === "link" && chip.action.href === CHECKOUT) {
      track("hire_click", { mode })
      await checkout()
    } else if (chip.action.type === "link") {
      if (chip.action.href.startsWith("/signup")) track("hire_click", { mode })
      window.location.href = chip.action.href
    }
  }

  // This page runs without Clerk's browser SDK, so nothing refreshes the 60-second session
  // token while the scan narrates (over a minute). A signed-out API call answers 401, or 404
  // from auth.protect(). A full page load refreshes the session (Clerk handshake), and
  // /onboarding?scan= finishes setup server-side and opens checkout by itself (autoCheckout).
  const stale = (r: Response) => r.status === 401 || (r.status === 404 && !(r.headers.get("content-type") ?? "").includes("json"))
  function reloadForCheckout(scanId?: string) {
    const q = new URLSearchParams({ retry: "1", plan: buyPlan, ...(annual ? { billing: "annual" } : {}), ...(scanId ? { scan: scanId } : {}) })
    window.location.href = `/onboarding?${q}`
  }

  // setup/resume: the scan is the onboarding. Save it, then straight to Stripe.
  async function checkout() {
    if (busy) return
    setBusy(true)
    try {
      const scan = scanRef.current
      if (mode === "setup" && scan) {
        const r = await fetch("/api/user/onboarding-from-scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scanId: scan.id, businessType: identRef.current.businessType ?? "", ...(nameRef.current ? { firstName: nameRef.current } : {}) }),
        })
        if (stale(r)) return reloadForCheckout(scan.id)
        if (!r.ok) throw new Error("onboard")
      }
      const value = annual ? PLAN_PRICES[buyPlan].annualTotal : PLAN_PRICES[buyPlan].monthly
      fbTrack("InitiateCheckout", { value, currency: "USD" })
      track("begin_checkout", { value, currency: "USD", plan: buyPlan })
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purchase: buyPlan, annual }),
      })
      if (stale(res)) return reloadForCheckout(scan?.id)
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error("checkout")
      push(agent([{ kind: "text", text: "I’m opening secure checkout…" }]))
      window.location.href = data.url
    } catch {
      setBusy(false)
      push(agent([{ kind: "text", text: "I couldn’t open checkout just now. Tap “Get started” again, or email hi@agentwinnie.ai and I’ll set you up." }]))
    }
  }

  // Growth early access (ads are not open yet): the form sits in the conversation, filled in
  // with what I already know. Same list as /pricing (POST /api/growth/waitlist).
  const growthAsked = useRef(false)
  function growthForm(label: string) {
    track("growth_waitlist_open", { from: "start" })
    if (growthAsked.current) {
      document.querySelector<HTMLElement>('[data-mid="growth-waitlist"]')?.scrollIntoView({ block: "center", behavior: "smooth" })
      return
    }
    growthAsked.current = true
    push(user(label), agent([
      { kind: "text", text: "Ads open soon. Where should I email you when they do?" },
      {
        kind: "form",
        formId: "growth-waitlist",
        fields: [
          { name: "email", label: "Your email", type: "email", placeholder: "you@yourbusiness.com", value: emailRef.current ?? "", required: true },
          { name: "business", label: "Business name", type: "text", placeholder: "Your business", value: scanRef.current?.businessName ?? "" },
        ],
        cta: "Add me to the list",
        fine: "I email you once, when ads open. Nobody is charged for Growth until then.",
      },
    ], "growth-waitlist"))
  }
  async function joinGrowth(values: Record<string, string | boolean>): Promise<string | null> {
    const fallback = "I couldn’t add you just now. Email hi@agentwinnie.ai and I’ll add you by hand."
    const email = String(values.email ?? "").trim()
    if (!/^\S+@\S+\.\S+$/.test(email)) return "Type your email and I’ll add you to the list."
    try {
      const res = await fetch("/api/growth/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, business: String(values.business ?? "").trim(), annual, source: "start" }) })
      const d = (await res.json().catch(() => null)) as { error?: string } | null
      if (!res.ok) return d?.error ?? fallback
    } catch {
      return fallback
    }
    track("growth_waitlist_joined", { from: "start" })
    patch("growth-waitlist", (m) => ({ ...m, blocks: [{ kind: "text", text: "You’re on the Growth early access list. I’ll email you when ads open. Nobody is charged for Growth until then." }] }))
    return null
  }

  // setup: the optional first name asked while the check runs. Saved with the profile at checkout.
  async function onForm(formId: string, values: Record<string, string | boolean>): Promise<string | null> {
    if (formId === "growth-waitlist") return joinGrowth(values)
    if (formId !== "first-name") return null
    const first = cleanName(values.firstName)
    patch("scan-name", (m) => ({ ...m, blocks: [{ kind: "text", text: first ? `Good to meet you, ${first}.` : "No problem." }] }))
    nameRef.current = first
    return null
  }

  async function onEmail(email: string, optIn?: boolean, firstName?: string): Promise<string | null> {
    const scan = scanRef.current
    if (!scan) return "I don’t have a finished scan to send yet."
    try {
      const res = await fetch("/api/scan/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanId: scan.id, email, nurture: { ...visitorConsentRegion(), optIn: optIn === true }, ...(cleanName(firstName) ? { firstName: cleanName(firstName) } : {}) }),
      })
      const data = await res.json()
      if (!res.ok) return friendlyError(data.error, "That address didn’t save. Nothing changed. Try again.")
      track("scan_completed", { scan_id: scan.id })
      track("generate_lead", { source: phaseRef.current === "scanning" ? "during_scan" : "after_scan" })
      fbTrack("Lead")
      emailRef.current = email
      if (cleanName(firstName)) nameRef.current = cleanName(firstName)
      const hi = nameRef.current ? `Got it, ${nameRef.current}.` : "Got it."
      if (phaseRef.current === "scanning") {
        // Still working: just confirm, the results keep coming in below.
        push(user(email), agent([{ kind: "text", text: `${hi} The full report goes to ${email}, and when I’m done I’ll write your first week of marketing.` }]))
        return null
      }
      if (mode === "public") {
        setPhase("claimed")
        patch("scan-email", (m) => ({ ...m, blocks: m.blocks.filter((b) => b.kind !== "email") }))
        patch("week-gate", (m) => ({ ...m, blocks: m.blocks.filter((b) => b.kind !== "email") }))
        push(user(email), agent([{ kind: "text", text: `${hi} Your full report is on its way to ${email}.` }]))
        void runWeekDemo(scan.id, scan.businessName)
        return null
      }
      setPhase("claimed")
      push(
        user(email),
        agent([
          { kind: "text", text: `Done. The full report is on its way to ${email}.` },
          { kind: "text", text: `${priceText(buyPlan, annual)} ${GUARANTEE} Cancel online in a minute.` },
          { kind: "text", text: REFUND },
          { kind: "cta", chip: { label: "Get started →", action: { type: "link", href: hireHref(scan.id) }, primary: true } },
          {
            kind: "chips",
            items: [
              { label: "Read the full report", action: { type: "link", href: data.resultsUrl || `/scan/results?id=${scan.id}` }, primary: false },
            ],
          },
        ])
      )
      return null
    } catch {
      return "I couldn’t reach the server. Try again?"
    }
  }

  const placeholder =
    phase === "website" ? "yourbusiness.com" : phase === "manual" ? "Business name, City" : phase === "scanning" ? "Working…" : "Reply…"

  // "See my first week": the week if it's written, the steps while it's being written, else the
  // one email ask that unlocks it. Counts as the reader's own scroll (AgentFeed "follow").
  function seeWeek() {
    track("see_week_click", { mode })
    const el = ["week", "week-steps", "week-gate"].map((id) => document.querySelector<HTMLElement>(`[data-mid="${id}"]`)).find(Boolean)
    window.dispatchEvent(new Event("wheel"))
    if (el) {
      el.scrollIntoView({ block: "start", behavior: "smooth" })
      const field = el.querySelector<HTMLInputElement>("#ag-email")
      if (field) window.setTimeout(() => field.focus({ preventScroll: true }), 500)
    } else {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" })
    }
  }
  function hireNow() {
    const scan = scanRef.current
    if (!scan) return
    track("hire_click", { mode, from: "sticky" })
    if (mode === "public") window.location.href = proHref(scan.id)
    else void checkout()
  }
  // Always a next step once the results exist (the page is long; the offer was 7 screens down).
  const planPrice = `${annual ? `$${PLAN_PRICES[buyPlan].annual}` : localPrice(buyPlan)}/mo`
  const nextBar = hasResult && !embedded && scanRef.current ? (
    <div className="ag-next" role="group" aria-label="Next step">
      <button type="button" className="ag-next__go" onClick={hireNow}>
        {mode === "public" ? "Hire your agent" : "Get started"}
        <small>{mode === "public" ? `Pro · ${localPrice("pro")}/mo` : `${PLAN_NAME[buyPlan]} · ${planPrice}`}</small>
      </button>
      <button type="button" className="ag-next__see" onClick={seeWeek}>See my first week</button>
    </div>
  ) : null

  const composer = (
    <div className={`ag-land__stick${nextBar ? " ag-land__stick--next" : ""}`}>
      {nextBar}
      <Composer
        id="start-input"
        inputRef={inputRef}
        placeholder={idle && !input ? typed : placeholder}
        value={input}
        onChange={setInput}
        onSubmit={() => {
          setStarted(true)
          submit()
        }}
        disabled={busy || phase === "scanning"}
      />
      <div className="ag-land__hint">
        {idle
          ? greet?.idleHint ?? "I’ll ask ChatGPT, Gemini, Claude and Perplexity about you live. About 60 seconds, no card."
          : greet?.hint ?? (mode === "public" ? "Nothing to install. No card. Just your website." : "Nothing to install. Just your website.")}
      </div>
    </div>
  )

  if (embedded) {
    return (
      <div className={`ag-window ag-window--live ${idle ? "ag-window--idle" : ""}`}>
        <div className="ag-window__bar">
          <i /><i /><i />
          <span>{BRAND.name} · {greet?.agentLabel ?? "AI agent · online"}</span>
        </div>
        <div className="ag-window__box" ref={boxRef}>
          <AgentFeed messages={messages} animate="type" busy={busy} autoScroll={false} onChip={onChip} onEmail={onEmail} onForm={onForm} onSettled={() => setSettled(true)} />
          {idle && (!greet || greet.work) && <AgentWorkPreview {...(greet?.work ?? {})} />}
          {idle && (!greet || greet.work) && <p className="ag-work__ask">{greet?.ask ?? "What’s your website?"}</p>}
        </div>
        <div className="ag-window__compose">{composer}</div>
      </div>
    )
  }

  return (
    <div className="ag-land">
      <div className="ag-land__top">
        <Link className="ag-brand" href="/">
          <span className="ag-orb" aria-hidden="true" />
          agent winnie
        </Link>
        {mode === "public"
          ? <span>{greet?.agentLabel ?? "AI agent · online"}</span>
          : <span className="ag-land__plan">{PLAN_NAME[buyPlan]} · {planPrice}{annual ? ", billed yearly" : ""}</span>}
      </div>
      {/* "follow": the first AI answer stays on screen; the page only follows while the reader is at the bottom. */}
      <AgentFeed messages={messages} animate="type" busy={busy} autoScroll="follow" holdAt="headline" onChip={onChip} onEmail={onEmail} onForm={onForm} onSettled={() => setSettled(true)} />
      {composer}
    </div>
  )
}

// Types example websites into the empty field, one letter at a time, so the
// box reads as "type yours here".
const EXAMPLES = ["joesplumbing.com", "brightsmiledental.com", "yourbusiness.com", "austinhvacpros.com"]
function useTypedExamples(on: boolean): string {
  const [text, setText] = useState(EXAMPLES[0])
  useEffect(() => {
    if (!on) return
    let word = 0
    let len = 0
    let deleting = false
    const id = window.setInterval(() => {
      const w = EXAMPLES[word]
      if (!deleting) {
        len = Math.min(len + 1, w.length)
        if (len === w.length) deleting = true
      } else {
        len -= 1
        if (len === 0) {
          deleting = false
          word = (word + 1) % EXAMPLES.length
        }
      }
      setText(EXAMPLES[word].slice(0, Math.max(len, 0)) || " ")
    }, 110)
    return () => window.clearInterval(id)
  }, [on])
  return text
}

/** A first name as typed: one short word or two, no markup. "" when there's nothing usable. */
function cleanName(v: unknown): string {
  return typeof v === "string" ? v.replace(/[^\p{L}\p{M}' .-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40) : ""
}

// ── turn a ScanResult into agent messages ────────────────────────────────────
type Teaser = { title: string; why: string; text: string; image: string | null }
type Offer = { href: string; label: string; line: string }

function insightsLocal(result: ScanResult): boolean {
  const og = isRecord(result.ogData) ? (result.ogData as Record<string, unknown>) : {}
  return !(isRecord(og.insights) && og.insights.isLocal === false)
}

const ENGINE_NAME: Record<(typeof ENGINES)[number], string> = { chatgpt: "ChatGPT", gemini: "Gemini", claude: "Claude", perplexity: "Perplexity" }
const andList = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`)

// Every count and every "named / not named" sentence below reads from ONE summary
// (lib/scan-summary.ts), so two lines can never disagree about the same check.
function narrate(result: ScanResult, s: ScanSummary, businessName: string, domain: string, offer: Offer, agentPitch: boolean): Message[] {
  const out: Message[] = []
  const responses = isRecord(result.engineResponses) ? result.engineResponses : {}
  const evidence = ENGINES.map((e) => ({ engine: e, ev: isEvidence(responses[e]) ? (responses[e] as EngineEvidence) : null }))
  const withAnswer = evidence.filter((x) => x.ev && x.ev.response.trim().length > 20)
  const first = s.first

  // 1. The headline answer: ChatGPT if we have it, else whichever answered. The page holds here
  // (AgentFeed holdAt) instead of scrolling past it.
  const lead = withAnswer.find((x) => x.engine === "chatgpt") ?? withAnswer[0]
  if (lead?.ev) {
    out.push(
      agent([
        { kind: "text", text: `Here’s exactly what ${ENGINE_NAME[lead.engine]} said.` },
        { kind: "answer", engine: lead.engine, query: lead.ev.query, answer: lead.ev.response, appeared: lead.ev.appeared, mentioned: lead.ev.mentioned ?? [], businessName },
      ], "headline")
    )
  }

  // 2. All four, for that first question.
  if (first) {
    out.push(agent([
      { kind: "text", text: withAnswer.length > 1 ? "Same question, all four." : "All four, side by side." },
      { kind: "verdicts", items: ENGINES.map((e) => ({ engine: e, state: first.states[e] })) },
      { kind: "text", text: firstQuestionLine(s) },
    ]))
  }

  // 2b. When 3+ named you, the scan also asked two broader buyer questions. One conclusion
  // for everything asked, said once.
  if (s.extra.length > 0) {
    const blocks: Block[] = [{ kind: "text", text: "That question was close to how you describe yourself, so I also asked what most buyers ask first." }]
    // One compact row per question (the page is long on a phone): who named you, and the count.
    blocks.push({
      kind: "sources",
      items: s.extra.map((q) => ({
        name: `“${q.query}”`,
        detail: ENGINES.map((e) => `${ENGINE_NAME[e]} ${q.states[e] === "found" ? "✓" : q.states[e] === "missing" ? "✕" : "?"}`).join("   "),
        status: `${q.named} of ${q.checked}`,
        // All named (check), some (half mark + the count), none (✕).
        ok: namedMark(q) === "all",
        ...(namedMark(q) === "some" ? { mark: "some" as const } : {}),
      })),
    })
    blocks.push({ kind: "text", text: overallLine(s) })
    out.push(agent(blocks))
  }

  // 3. Who else they named. "Instead" is only said about answers that left you out.
  const insights = isRecord(result.ogData) && isRecord((result.ogData as Record<string, unknown>).insights)
    ? ((result.ogData as Record<string, unknown>).insights as Record<string, unknown>)
    : null
  const details = Array.isArray(insights?.competitorDetails) ? (insights!.competitorDetails as { name: string; aiMentions: number; googleRank: number | null }[]) : []
  const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, "")
  const alongside = details.filter((d) => d.name && slug(d.name) !== slug(businessName) && d.aiMentions > 0).sort((a, b) => b.aiMentions - a.aiMentions).slice(0, 3)
  const instead = namedInstead(s, businessName)
  if (s.checked > 0) {
    if (s.noneNamed && instead.rivals.length > 0) {
      const top = instead.rivals[0]
      const rank = details.find((d) => slug(d.name) === slug(top.name))?.googleRank
      out.push(
        agent([
          { kind: "text", text: `They named ${andList(instead.rivals.map((r) => r.name))} instead. ${top.name} was named in ${top.answers} of the ${s.checked} answers${rank ? ` and sits at #${rank} on Google` : ""}.` },
          { kind: "text", text: insightsLocal(result)
            ? "That’s not because they’re better. It’s because AI can find the facts about them (hours, prices, what makes them different) and can’t find yours."
            : "That’s not because they’re better. It’s because AI can find clear facts about them (what they do, who it’s for, pricing and proof) and can’t find the same about you." },
        ])
      )
    } else if (s.skipped > 0 && instead.rivals.length > 0) {
      const top = instead.rivals[0]
      out.push(
        agent([
          { kind: "text", text: `In the ${s.skipped === 1 ? "one answer" : `${s.skipped} answers`} that left you out, they named ${andList(instead.rivals.map((r) => r.name))}.${s.skipped > 1 ? ` ${top.name} came up in ${top.answers} of those ${s.skipped}.` : ""}` },
        ])
      )
    } else if (s.allNamed && alongside.length > 0) {
      out.push(agent([{ kind: "text", text: `Also named alongside you: ${andList(alongside.map((r) => r.name))}. The job now is staying ahead of them.` }]))
    }
  }

  // 3b. The next step, mid-page: one tap, before the detail below. Most visitors never scroll
  // the whole report, so the close can't only live at the very end. Shown when you're named
  // everywhere too: the work then is staying there, and the rest of your marketing.
  if (s.checked > 0) {
    const rest = agentPitch ? " AI search is one part of what I do: I run your social posts, Google listing, website, blog and email too." : ""
    out.push(
      agent([
        { kind: "text", text: s.skipped > 0
          ? `${instead.rivals.length > 0 ? "I know what to work on to get you into those answers, starting this week." : "I know what to work on, starting this week."}${rest}`
          : `You’re named today. Keeping it that way is weekly work: the answers change as competitors publish, and I check them every week.${rest}` },
        { kind: "cta", chip: { label: offer.label, action: { type: "link", href: offer.href }, primary: true } },
        { kind: "text", text: offer.line },
      ])
    )
  }

  // 4. Where AI looks.
  const keyword = typeof insights?.keyword === "string" ? insights.keyword : ""
  const serp = isRecord(insights?.serp) && Array.isArray((insights!.serp as Record<string, unknown>).results)
    ? ((insights!.serp as Record<string, unknown>).results as { position: number; title: string; url: string; domain: string }[])
    : []
  if (serp.length > 0 && keyword) {
    const you = serp.find((x) => x.domain.replace(/^www\./, "") === domain)
    // Your own row first when you're on the page, so it's visible before "Show all".
    const rows = serp.slice(0, 6)
    const ordered = you && rows.includes(you) ? [you, ...rows.filter((r) => r !== you)] : rows
    const items = ordered.map((x) => {
      const d = x.domain.replace(/^www\./, "")
      const mine = d === domain
      return { name: d, detail: x.title?.slice(0, 80), status: mine ? `You · #${x.position}` : `#${x.position}`, ok: mine, href: x.url }
    })
    out.push(
      agent([
        { kind: "text", text: `When someone searches “${keyword}”, these are the pages Google shows first, and the pages AI reads before it answers.${you ? ` You’re at #${you.position}.` : " You’re not on the first page."}` },
        { kind: "sources", title: `Google’s first page · ${you ? `you’re #${you.position}` : "you’re not on it"}`, fold: true, items },
      ])
    )
  }

  // 5. Demand, honestly labelled: the estimate is PEOPLE per month, not money.
  const loss = isRecord(insights?.estimatedMonthlyLoss) ? (insights!.estimatedMonthlyLoss as { low: number; high: number; basis: string }) : null
  if (loss && typeof loss.low === "number" && typeof loss.high === "number" && loss.high > 0 && keyword) {
    // Plain sentence, not a giant number: a small figure shown huge reads as
    // "not worth paying for". Lead with "An estimated", keep the source short.
    const range = `${loss.low.toLocaleString("en-US")} to ${loss.high.toLocaleString("en-US")}`
    const tail = s.checked === 0
      ? ""
      : s.noneNamed
        ? " Right now, every one of them hears a competitor’s name instead of yours."
        : s.skipped > 0
          ? ` In ${s.skipped} of the ${s.checked} answers I checked, they hear someone else’s name.`
          : " Right now, they hear yours. My job is to keep it that way as competitors catch up."
    out.push(
      agent([
        { kind: "text", text: `An estimated ${range} people a month ask an AI for “${keyword}” (typical monthly searches for that phrase, times the share now asked to AI instead of Google).${tail}` },
      ])
    )
  }

  // 6. What AI finds when it reads the site. A check I couldn't run is unknown: it is labelled
  // so and never counted as a miss.
  const sc = isRecord(result.ogData) && isRecord((result.ogData as Record<string, unknown>).siteChecks)
    ? ((result.ogData as Record<string, unknown>).siteChecks as unknown as SiteChecks)
    : null
  if (sc?.you?.blocked) {
    const you = sc.you
    const b = you.blocked!
    const known = you.checks.filter((c) => c.ok !== null)
    out.push(
      agent([
        { kind: "text", text: `I tried to read ${you.domain} the way an AI does. It turned me away${b.status && b.status >= 300 ? ` (error ${b.status})` : b.status ? " with a bot check" : ""}${b.redirectedTo ? `, after sending me to ${b.redirectedTo}` : ""}.`, big: false },
        { kind: "text", text: "That’s the biggest finding today. Some AI assistants get the same closed door, so they fall back on what other sites say about you, and that’s where competitors win. Fixing it is a one-line change your host or web person can make; I’ll write the exact instruction." },
        { kind: "sources", items: known.map(srcItem) },
        { kind: "text", text: `The other ${you.checks.length - known.length} checks (your business facts, reviews, service pages, how Google treats your pages) need your site to let me in. I’ll run them the moment it does.` },
      ])
    )
  } else if (sc?.you) {
    const you = sc.you
    const worst = hurtingMost(you)
    const all = checkCounts(you.checks)
    const groups = (["access", "understand", "trust"] as CheckGroup[])
      .map((g) => ({ g, items: you.checks.filter((c) => CHECK_GROUP[c.key] === g) }))
      .filter((x) => x.items.length > 0)
    out.push(
      agent([
        { kind: "text", text: `Then I read ${you.domain} the way ChatGPT, Claude and Perplexity do. You pass ${all.passed} of the ${all.known} checks I could run.${all.unknown ? ` ${all.unknown === 1 ? "One I couldn’t check from outside; it" : `${all.unknown} I couldn’t check from outside; they`} isn’t counted either way.`.replace("they isn’t", "they aren’t") : ""}` },
        ...(worst.length
          ? [{ kind: "text", text: `What’s hurting you most: ${worst.slice(0, 3).map((c) => CHECK_SHORT[c.key]).join("; ")}. ${worst.some((c) => c.key === "llms" || c.key === "faq") ? "I’ve drafted the first fix below." : "All fixable, and none of it needs you to learn anything."}` } as Block]
          : [{ kind: "text", text: "Your site is in good shape for AI. The gap is what the rest of the web says about you, and that’s where I’d work." } as Block]),
        // Each group sits behind its score line; one tap opens it. Problems first inside.
        ...groups.map(({ g, items }) => {
          const sorted = [...items].sort((a, b) => rank(a) - rank(b))
          return { kind: "sources", title: `${GROUP_TITLE[g]}  ·  ${checkScore(items)}`, fold: true, collapseOk: true, items: sorted.map(srcItem) } as Block
        }),
      ])
    )
  }

  if (out.length === 0) {
    out.push(agent([{ kind: "text", text: "I couldn’t get a clean answer from the AIs this time. Leave me your email and I’ll re-run it and send you the result." }]))
  }
  return out
}

// The week plan is built from what the checks actually found, never a
// generic list, so the close reads as "here is your situation, handled".
function srcItem(c: SiteCheckItem) {
  return { name: noDash(c.label), detail: c.detail ? noDash(c.detail) : c.detail, status: c.ok === true ? "Yes" : c.ok === false ? "No" : "Couldn’t check", ok: c.ok === true }
}

// Failures first (worst impact first), then unknowns, then passes.
function rank(c: SiteCheckItem): number {
  return c.ok === false ? 10 - CHECK_IMPACT[c.key] : c.ok === null ? 20 : 30
}

// Failed checks by impact, minus ones that only restate a bigger failure.
function hurtingMost(you: SiteCheck): SiteCheckItem[] {
  const failed = new Set(you.checks.filter((c) => c.ok === false).map((c) => c.key))
  const implied: Partial<Record<CheckKey, CheckKey>> = { schemaFacts: "schema", depth: "render", sitemap: "pages" }
  return you.checks
    .filter((c) => c.ok === false && !(implied[c.key] && failed.has(implied[c.key]!)))
    .sort((a, b) => CHECK_IMPACT[b.key] - CHECK_IMPACT[a.key])
}

// Lower-case a checklist label for mid-sentence use, keeping acronyms ("AI crawlers allowed").
function softLower(label: string): string {
  return /^[A-Z]{2,}\b/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1)
}

const PLAN_STEP: Partial<Record<CheckKey, string>> = {
  aibots: "Get your website host to let ChatGPT, Claude and Perplexity in. I’ll write the exact setting",
  robots: "Change the setting on your site that keeps AI out",
  indexable: "Remove the hidden note telling Google to skip your homepage",
  render: "Make your key facts show up for AI, not just for people. I’ll hand your web person the exact list",
  canonical: "Fix the hidden notes telling Google your pages are copies, so Google shows them",
  https: "Point every version of your address at one secure site",
  bing: "Set you up with Bing, which ChatGPT search leans on",
  llms: "Add a short summary file about your business, the one AI assistants read first",
  sitemap: "Add a list of your pages so Google and AI miss nothing",
  schema: "Add your business facts in the format AI reads, not just as words on the page",
  schemaFacts: "Add your address, phone, hours and map location to your site’s business facts",
  facts: "Put the facts AI needs on your homepage, the ones it couldn’t find",
  local: "Put your city in your page title and main heading so AI knows where you work",
  depth: "Add the words AI needs to quote you: services, prices, areas you cover",
  pages: "Write a page for each service you offer",
  faq: "Publish the FAQ page above with your real answers filled in",
  reviews: "Put your best reviews on your site as text AI can read",
  profiles: "Link your Google, Yelp and social profiles so AI ties them to you",
  about: "Write your About page: who you are, since when, credentials",
  blog: "First fresh page AI can quote, written from your site",
  meta: "Rewrite your page title and Google summary in plain words",
  headings: "Give your homepage one clear main heading",
}

function buildPlan(result: ScanResult, businessName: string): string[] {
  const og = isRecord(result.ogData) ? (result.ogData as Record<string, unknown>) : {}
  const sc = isRecord(og.siteChecks) ? (og.siteChecks as unknown as SiteChecks) : null
  const plan: string[] = []
  if (sc?.you?.blocked) plan.push("Get your site to let AI readers in. I’ll send your host the exact one-line fix")
  if (!sc?.you) plan.push("Read your site the way AI does and fix whatever it can’t see")
  if (sc?.you) {
    const steps = sc.you.blocked
      ? sc.you.checks.filter((c) => c.ok === false && c.key !== "aibots")
      : hurtingMost(sc.you)
    for (const c of steps) {
      const step = PLAN_STEP[c.key]
      if (step && !plan.includes(step)) plan.push(step)
      if (plan.length >= 5) break
    }
  }
  plan.push(`Ask ChatGPT, Gemini, Claude and Perplexity about ${businessName} again, and tell you what changed`)
  plan.push("Send you one short Monday report: what I did, what moved, what needs your OK")
  return plan
}

// ── The brand / content / competitor cards (lib/scan-snapshot.ts), real data only ──
function snapshotCards(snap: Snapshot, s: ScanSummary, businessName: string): Message[] {
  const out: Message[] = []
  const b = snap.brand
  if (b) {
    const items = [
      { name: "Logo", detail: b.logo ? "Found on your site" : "Couldn’t find one I could use", status: b.logo ? "Yes" : "No", ok: !!b.logo },
      ...(b.colors.length ? [{ name: "Colours", detail: b.colors.join("  "), status: `${b.colors.length}`, ok: true }] : []),
      ...(b.font ? [{ name: "Font", detail: b.font, status: "Yes", ok: true }] : []),
      ...(b.tone ? [{ name: "How you write", detail: b.tone, status: "Read", ok: true }] : []),
    ]
    out.push(agent([
      { kind: "text", text: "Your brand, as I read it from your site. Every post I write uses it:" },
      { kind: "sources", title: "Brand", items },
      ...(b.observation ? [{ kind: "text", text: `One thing I noticed: ${noDash(b.observation)}` } as Block] : []),
    ]))
  }
  const c = snap.content
  const posts = c.blog?.posts ? ` (${c.blog.posts} ${c.blog.posts === 1 ? "post" : "posts"} linked from your blog page)` : ""
  const blogLine = !c.blog ? null : !c.blog.found ? "I didn’t find a blog or news section on your site." : c.blog.lastDate ? `Your newest post I found is from ${shortDate(c.blog.lastDate) ?? c.blog.lastDate}${posts}.` : `You have a blog${c.blog.posts ? ` with ${c.blog.posts} ${c.blog.posts === 1 ? "post" : "posts"} linked` : ""}, but I couldn’t find dates on it.`
  // An idea's reason is written in code from that question's counts (it carries `q`). Older
  // saved ideas had a model's sentence: show the title only.
  // One idea per question, never the same reason twice (also for snapshots saved before that rule).
  const ideas = pickIdeas(c.ideas).map((i) => ((typeof i.q === "number" || i.gap) && i.why ? `${i.title}: ${i.why}` : i.title))
  if (blogLine || ideas.length) {
    out.push(agent([
      { kind: "text", text: [blogLine, socialLine(c.social)].filter(Boolean).join(" ") },
      ...(ideas.length ? [{ kind: "receipt", title: "Pages I’d write next", sub: pickIdeas(c.ideas).some((i) => i.gap) ? "from today’s AI questions and your site" : "from today’s AI questions", items: ideas } as Block] : []),
    ]))
  }
  // "Named instead of you" only exists where an AI left you out, and only counts those answers.
  const instead = namedInstead(s, businessName)
  if (s.skipped > 0 && instead.rivals.length) {
    const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, "")
    out.push(agent([
      { kind: "text", text: `Who the AIs named instead of ${businessName}, in the ${s.skipped === 1 ? "one answer" : `${s.skipped} answers`} that left you out:` },
      {
        kind: "sources",
        title: "Competitors",
        items: instead.rivals.map((r) => {
          const card = snap.competitors.find((k) => slug(k.name) === slug(r.name))
          return {
            name: r.name,
            detail: [
              `Named in ${r.answers} of ${s.skipped === 1 ? "that 1 answer" : `those ${s.skipped} answers`}`,
              card?.googleRank ? `#${card.googleRank} on Google` : "",
              card?.score ? `site passes ${card.score.replace("/", " of ")} checks` : "",
              card?.has.length ? `has what you lack: ${card.has.join(", ")}` : "",
            ].filter(Boolean).join(" · "),
            status: card?.domain ?? "",
            ok: false,
            ...(card?.domain ? { href: `https://${card.domain}` } : {}),
          }
        }),
      },
    ]))
  }
  return out
}

/** Model-written lines shown in the agent's voice: no em or en dashes. */
function noDash(t: string): string {
  return t.replace(/\s*[—–]\s*/g, ", ")
}

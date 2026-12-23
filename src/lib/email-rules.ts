// Pure rules for OUR email to our users (no DB, client-safe). Owner decision 2026-11-30 after the
// weekly briefing went out once per brand row (8 emails, 3 of them to one inbox):
//   1. ONE briefing per PERSON per week (brands grouped by the real inbox), never one per brand.
//   2. NO_EMAIL: reviewer and test accounts, and test brands, get no non-transactional email at all.
//   3. One shared frequency cap per inbox across every kind of email (lib/email-gate.ts enforces it).
//   4. Subjects carry the business name and lead with what I did / what needs an OK.
// Tests: npx tsx scripts/test-email-gate.ts

// ── Who is the recipient ─────────────────────────────────────────────────────

const SITE_TAG = /\+as-[a-z0-9]{6,16}@/i

/**
 * The inbox an address lands in, for grouping and the frequency cap: lowercased, the extra-brand
 * tag and any other "+tag" removed (name+appreview@x and name@x are one inbox), Gmail dots ignored.
 * Never used as a send address.
 */
export function inboxKey(email: string): string {
  const e = email.trim().toLowerCase().replace(SITE_TAG, "@")
  const at = e.lastIndexOf("@")
  if (at <= 0) return e
  let local = e.slice(0, at).replace(/\+.*$/, "")
  const domain = e.slice(at + 1).replace(/^googlemail\.com$/, "gmail.com")
  if (domain === "gmail.com") local = local.replace(/\./g, "")
  return `${local}@${domain}`
}

const host = (url: string | null | undefined) => (url ?? "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "")

/** A brand made for testing ("alphaa-test", a "-dev" store), by its name or address. Same rule as the site switcher's "Show N test brands". */
export function isTestBrand(b: { name?: string | null; url?: string | null }): boolean {
  return /(^|[\s._-])(test|testing|staging|sandbox|demo|dev)([\s._-]|$)/i.test(`${b.name ?? ""} ${host(b.url).replace(/\.myshopify\.com$/i, "")}`)
}

/**
 * NO_EMAIL: logins that exist for app-store / platform reviewers or for our own testing. They get
 * transactional email only (invite, payment, security): no briefing, lifecycle, convert, nurture,
 * recap, report or alert email. Matched on the address itself (meta-review@, name+appreview@,
 * webflow-review@, shopify-review@, canva-review@, reviewer@, qa@, test@ …).
 */
const NO_EMAIL_LOCAL = /(^|[+._-])((meta|facebook|fb|google|shopify|webflow|canva|wix|linkedin|apple|app|store)[-_.]?review(er|s)?|appreview|reviewer|review|tester|testing|test|qa|demo|sandbox|staging)([+._-]|$)/i
const NO_EMAIL_DOMAINS = /@(example\.(com|org|net)|test\.[a-z]+|[a-z0-9.-]+\.(test|example|invalid|localhost))$/i

export function isReviewerAddress(email: string | null | undefined, extra: string[] = []): boolean {
  const raw = (email ?? "").trim().toLowerCase().replace(SITE_TAG, "@")
  const at = raw.lastIndexOf("@")
  if (at <= 0) return false
  if (extra.some((x) => x && (x === raw || inboxKeySafe(x) === raw))) return true
  return NO_EMAIL_LOCAL.test(raw.slice(0, at)) || NO_EMAIL_DOMAINS.test(raw)
}
const inboxKeySafe = (x: string) => x.trim().toLowerCase()

// ── Kinds and the frequency cap ──────────────────────────────────────────────

export type EmailKind =
  // Capped (non-transactional)
  | "briefing" | "lifecycle" | "convert" | "nurture" | "abandoned_checkout" | "monthly_recap" | "day90_report" | "ad_report" | "win" | "alert" | "winback"
  // Transactional: always sent, never counted
  | "welcome" | "payment" | "invite" | "security" | "report_requested" | "handoff" | "review_request" | "billing_notice"
  // To us (founders / support), not to a customer
  | "internal"

export const TRANSACTIONAL: readonly EmailKind[] = ["welcome", "payment", "invite", "security", "report_requested", "handoff", "review_request", "billing_notice", "internal"]
export const isTransactional = (k: EmailKind) => TRANSACTIONAL.includes(k)

// Paused by Varun 2026-12-23: every marketing sequence stays off until he has reviewed the copy.
// Reports a paying customer gets (briefing, monthly_recap, day90_report, ad_report), the
// "Google signed out" alert and transactional mail are not marketing and keep sending.
// To switch a kind back on, remove it from this list.
export const PAUSED_KINDS: readonly EmailKind[] = ["nurture", "convert", "lifecycle", "abandoned_checkout", "winback", "win"]

const HOUR = 3_600_000
/** No second non-transactional email of ANY kind to one inbox inside this window. */
export const ANY_GAP_MS = 20 * HOUR
/** No second email of the SAME kind inside this window (a day; the briefing is weekly). */
export const SAME_KIND_GAP_MS: Partial<Record<EmailKind, number>> & { default: number } = { default: 24 * HOUR, briefing: 5 * 24 * HOUR }
/** How far back the gate has to read to decide. */
export const GATE_LOOKBACK_MS = 5 * 24 * HOUR

export type Sent = { kind: string; at: number }
export type GateDecision = { ok: true } | { ok: false; reason: string }

/** The frequency cap itself: `history` = non-transactional emails already sent to this inbox. */
export function capDecision(history: Sent[], kind: EmailKind, now: number): GateDecision {
  if (isTransactional(kind)) return { ok: true }
  const sameGap = SAME_KIND_GAP_MS[kind] ?? SAME_KIND_GAP_MS.default
  for (const h of history) {
    if (isTransactional(h.kind as EmailKind)) continue
    const age = now - h.at
    if (age < 0) continue
    if (h.kind === kind && age < sameGap) return { ok: false, reason: `already sent a ${kind} email ${hoursAgo(age)}` }
    if (age < ANY_GAP_MS) return { ok: false, reason: `sent a ${h.kind} email ${hoursAgo(age)} (one email per 20h)` }
  }
  return { ok: true }
}
const hoursAgo = (ms: number) => (ms < HOUR ? "under an hour ago" : `${Math.floor(ms / HOUR)}h ago`)

/** Everything the gate checks, in order. Transactional kinds always pass. */
export function gateDecision(o: { to: string; kind: EmailKind; history: Sent[]; now: number; brand?: { name?: string | null; url?: string | null } | null; reviewer?: boolean }): GateDecision {
  if (isTransactional(o.kind)) return { ok: true }
  if (PAUSED_KINDS.includes(o.kind)) return { ok: false, reason: "paused: marketing emails are off (2026-12-23)" }
  if (!o.to.includes("@")) return { ok: false, reason: "no address" }
  if (o.reviewer || isReviewerAddress(o.to)) return { ok: false, reason: "NO_EMAIL: reviewer or test account" }
  if (o.brand && isTestBrand(o.brand)) return { ok: false, reason: "NO_EMAIL: test brand" }
  return capDecision(o.history, o.kind, o.now)
}

// ── The weekly briefing: which brands, grouped by person ─────────────────────

export type BriefingBrand = {
  id: string
  /** The row's own address (an extra brand's carries the +as-tag). */
  email: string
  name: string | null
  url: string | null
  /** A live subscription (Stripe or Shopify). */
  paid: boolean
  /** Founder / comp-access login. */
  comped: boolean
  /** A reviewer login (comp list minus founders, or the address pattern). */
  reviewer: boolean
  /** An extra brand on the login (clerkId "site:…"). */
  extra: boolean
  /** The per-brand "Email me the weekly briefing" switch; undefined = never touched. */
  weeklyEmail?: boolean
}

/** Why this brand gets no briefing email, or null when it does. Its WeeklyReport row is saved either way. */
export function briefingBrandBlock(b: BriefingBrand): string | null {
  if (!b.email.includes("@")) return "no address"
  if (b.reviewer || isReviewerAddress(b.email)) return "reviewer or test account"
  if (isTestBrand(b)) return "test brand"
  if (!b.paid && !b.comped) return "no plan"
  if (b.weeklyEmail === false) return "switched off in Settings"
  // A founder's comped brands: only the ones marked as real. The first brand by default; extras opt in.
  if (!b.paid && b.comped && b.extra && b.weeklyEmail !== true) return "extra brand, not switched on in Settings"
  return null
}

/** What the per-brand switch shows before the owner ever touched it. */
export function weeklyEmailDefault(b: Pick<BriefingBrand, "paid" | "comped" | "extra">): boolean {
  return b.paid || (b.comped && !b.extra)
}

export type BrandWeek = {
  brandId: string
  brand: string
  /** Finished things I did this week (ledger rows). */
  done: number
  /** Finished work waiting for a yes (review reply, Google post, website post). */
  needsOk: number
  /** Has any AI ever been checked for this brand. */
  everChecked: boolean
  /** Quiet week only: the one next step for the subject (lib/agent/weekly-note.ts quietSubjectLine). */
  next?: string | null
}

/** nothing = no real activity ever (skip); quiet = nothing new and nothing to approve; active = worth an email. */
export function weekState(w: Pick<BrandWeek, "done" | "needsOk" | "everChecked">): "active" | "quiet" | "nothing" {
  if (w.done > 0 || w.needsOk > 0) return "active"
  return w.everChecked ? "quiet" : "nothing"
}

/** Most urgent first: things waiting for an OK, then the most work done, then the name. */
export function orderSections<T extends Pick<BrandWeek, "done" | "needsOk" | "brand">>(list: T[]): T[] {
  return [...list].sort((a, b) => b.needsOk - a.needsOk || b.done - a.done || a.brand.localeCompare(b.brand))
}

/** Group anything that has a recipient address by the inbox it lands in. */
export function groupByInbox<T extends { to: string }>(rows: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const r of rows) {
    const k = inboxKey(r.to)
    const arr = out.get(k)
    if (arr) arr.push(r)
    else out.set(k, [r])
  }
  return out
}

const QUIET_NOTE_GAP_MS = 13 * 24 * HOUR

export type PersonPlan<T> =
  | { send: "single"; sections: T[]; quiet: T[] }
  | { send: "digest"; sections: T[]; quiet: T[] }
  | { send: "quiet"; sections: T[]; quiet: T[] }
  | { send: "none"; reason: string }

/**
 * One person's week → at most one email. Active brands make the email (one = the normal briefing,
 * several = one digest, most urgent first). Only quiet brands = a short "quiet week" note, at most
 * every other week. Nothing at all = no email.
 */
export function planPerson<T extends BrandWeek>(weeks: T[], o: { lastQuietAt: number | null; now: number }): PersonPlan<T> {
  const active = orderSections(weeks.filter((w) => weekState(w) === "active"))
  const quiet = orderSections(weeks.filter((w) => weekState(w) === "quiet"))
  if (active.length === 1) return { send: "single", sections: active, quiet }
  if (active.length > 1) return { send: "digest", sections: active, quiet }
  if (!quiet.length) return { send: "none", reason: "no real activity" }
  if (o.lastQuietAt !== null && o.now - o.lastQuietAt < QUIET_NOTE_GAP_MS) return { send: "none", reason: "quiet week, and the last quiet note was under two weeks ago" }
  return { send: "quiet", sections: quiet, quiet: [] }
}

// ── Subject + preview ────────────────────────────────────────────────────────

const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`
const clipName = (s: string, n = 32) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
export const brandLabel = (name: string | null | undefined, url?: string | null) => name?.trim() || host(url) || "Your business"

/**
 * The briefing's subject: the business name first, then what needs an OK and what I did. Never a
 * score ("0 of 4 AIs…"): the honest numbers are in the body, next to what I'm doing about them.
 */
export function briefingSubject(plan: { send: "single" | "digest" | "quiet"; sections: Pick<BrandWeek, "brand" | "done" | "needsOk" | "next">[] }): string {
  const top = plan.sections[0]
  const name = clipName(top?.brand || "Your business")
  if (plan.send === "quiet") {
    // The one next step, never "nothing needs you" (owner, 2026-12-02; docs/voice-guide.md).
    const others = plan.sections.length - 1
    if (others > 0) return `${name} + ${others} other ${others === 1 ? "brand" : "brands"}: your next step for each`
    return `${name}: ${top?.next || "your next week of content is one tap away"}`
  }
  if (plan.send === "single") {
    if (top.needsOk && top.done) return `${name}: ${things(top.needsOk)} ${top.needsOk === 1 ? "needs" : "need"} your OK · ${top.done} done this week`
    if (top.needsOk) return `${name}: ${things(top.needsOk)} ${top.needsOk === 1 ? "is" : "are"} ready for your OK`
    return `${name}: ${things(top.done)} done for you this week`
  }
  const others = plan.sections.length - 1
  const tail = `${others} other ${others === 1 ? "brand" : "brands"}`
  const needs = plan.sections.reduce((n, s) => n + s.needsOk, 0)
  const done = plan.sections.reduce((n, s) => n + s.done, 0)
  if (top.needsOk) return `${name}: ${things(top.needsOk)} ${top.needsOk === 1 ? "needs" : "need"} your OK · ${tail}`
  if (needs) return `${name} + ${tail}: ${things(needs)} ${needs === 1 ? "needs" : "need"} your OK`
  return `${name} + ${tail}: ${things(done)} done this week`
}

/** "I got 6 things done for Agent Winnie this week." */
export function didLine(w: Pick<BrandWeek, "brand" | "done" | "needsOk">): string {
  if (w.done && w.needsOk) return `I got ${things(w.done)} done for ${w.brand} this week, and ${w.needsOk === 1 ? "one more is" : `${w.needsOk} more are`} ready for your OK.`
  if (w.done) return `I got ${things(w.done)} done for ${w.brand} this week. Nothing needs you.`
  if (w.needsOk) return `${w.needsOk === 1 ? "One thing is" : `${things(w.needsOk)} are`} ready for your OK at ${w.brand}.`
  return `Here’s the one step that moves ${w.brand} forward this week.`
}

export type LightLite = { name: string; light: "yes" | "no" | "unknown" }
const listOf = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)

/**
 * Where the business stands with the four AIs, said plainly, with the change since last week when
 * it agrees with today's lights (`delta` = this week's WeeklyReport.visibilityDelta by engine name).
 */
export function standingLine(lights: LightLite[], delta?: Record<string, number> | null): string | null {
  const yes = lights.filter((l) => l.light === "yes").map((l) => l.name)
  const no = lights.filter((l) => l.light === "no").map((l) => l.name)
  if (!yes.length && !no.length) return null
  const checked = yes.length + no.length
  const now = yes.length === checked ? `All ${checked === 4 ? "four" : checked} AIs I checked name you` : yes.length ? `${listOf(yes)} ${yes.length === 1 ? "names" : "name"} you today; ${listOf(no)} ${no.length === 1 ? "doesn’t" : "don’t"} yet` : `None of the ${checked === 4 ? "four AIs names" : `${checked} AIs I checked name`} you yet`
  const started = lights.filter((l) => l.light === "yes" && (delta?.[l.name] ?? 0) > 0).map((l) => l.name)
  const stopped = lights.filter((l) => l.light === "no" && (delta?.[l.name] ?? 0) < 0).map((l) => l.name)
  const trend = started.length ? ` ${listOf(started)} started this week.` : stopped.length ? ` ${listOf(stopped)} stopped this week, so that is my first job.` : delta && Object.keys(delta).length ? " Same as last week." : ""
  return `${now}.${trend}`
}

/** Inbox preview text: what I did first, then what waits, never a bare score. */
export function previewLine(o: { firstDone?: string | null; done: number; needsOk: number; standing?: string | null }): string {
  const parts: string[] = []
  if (o.firstDone) parts.push(`${o.firstDone.replace(/[.\s]+$/, "")}${o.done > 1 ? `, and ${o.done - 1} more` : ""}.`)
  if (o.needsOk) parts.push(`${o.needsOk === 1 ? "One thing is" : `${things(o.needsOk)} are`} ready for your OK.`)
  if (!parts.length) parts.push("One step gets your next week of content moving.")
  if (o.standing && parts.join(" ").length < 90) parts.push(o.standing)
  return parts.join(" ")
}

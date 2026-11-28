// Sending from the owner's own Google Workspace or Microsoft 365 mailbox (through Unipile).
// Pure and client-safe: no db, no network. Owner decision 2026-11-28:
//   - business mailboxes only. Never a personal Gmail / Outlook / Yahoo… address, and the domain's
//     MX records must point to Google (Workspace) or Microsoft 365 (Exchange Online).
//   - slow batches under conservative daily caps, spread over hours, resuming across days.
// Limits checked against Unipile's "Create & Send emails" guide (developer.unipile.com/v2.0/docs/send-emails):
// Google Workspace paid = 2,000/day rolling 24h (trial ~500); Microsoft 365 business = 10,000
// recipients/day and 30 messages/minute. The caps below stay well under both so the owner's own
// everyday mail still fits.

export type MailboxProvider = "google" | "microsoft"
/** How a brand's customer emails go out (agent settings emailOutreach.method). One per brand. */
export type SendMethod = "tool" | "mailbox" | "domain"

export const REFUSAL = "I can only send from a business email on your own domain (Google Workspace or Microsoft 365), not a personal Gmail or Outlook."

/** Daily caps per mailbox (rolling 24 hours). */
export const DAILY_CAP: Record<MailboxProvider, number> = { google: 1500, microsoft: 1000 }
/** Sends are spread over at least this many hours of a day. */
export const SPREAD_HOURS = 12
/** Seconds between two emails (Microsoft 365 allows 30 a minute). */
export const GAP_MS = 2500
/** A list bigger than this many days of sending is a "big list": I offer the own domain (Resend). */
export const BIG_LIST_DAYS = 3

export const hourCap = (p: MailboxProvider, daily = DAILY_CAP[p]) => Math.max(1, Math.ceil(daily / SPREAD_HOURS))

// ── Business mailboxes only ─────────────────────────────────────────────────

const CONSUMER_EXACT = new Set([
  "gmail.com", "googlemail.com", "outlook.com", "live.com", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com",
  "proton.me", "protonmail.com", "pm.me", "zohomail.com", "zoho.com", "zohomail.in", "zohomail.eu", "ymail.com",
])
/** Families with many country domains: hotmail.*, yahoo.*, gmx.*, outlook.*, live.*. */
const CONSUMER_FAMILY = /^(hotmail|yahoo|gmx|outlook|live|windowslive|aol)\.[a-z.]{2,10}$/

export function emailDomain(email: string): string | null {
  const m = /^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/i.exec(email.trim())
  return m ? m[1].toLowerCase().replace(/\.$/, "") : null
}

/** A personal (consumer) mailbox domain: refused for sending. */
export function isConsumerDomain(domain: string): boolean {
  const d = domain.toLowerCase().replace(/\.$/, "")
  return CONSUMER_EXACT.has(d) || CONSUMER_FAMILY.test(d)
}

/** Who hosts the domain's mail, from its MX exchanges. */
export function mxHost(exchanges: string[]): MailboxProvider | "other" | "none" {
  const hosts = exchanges.map((x) => x.toLowerCase().replace(/\.$/, "")).filter(Boolean)
  if (!hosts.length) return "none"
  if (hosts.some((h) => h === "aspmx.l.google.com" || h === "smtp.google.com" || h.endsWith(".google.com") || h.endsWith(".googlemail.com"))) return "google"
  if (hosts.some((h) => h.endsWith(".mail.protection.outlook.com"))) return "microsoft"
  return "other"
}

/** Unipile's provider for a mail account → ours. */
export function providerOf(unipile: string | null | undefined): MailboxProvider | null {
  const p = (unipile ?? "").toLowerCase()
  return p === "google" || p === "google_oauth" || p === "gmail" ? "google" : p === "outlook" || p === "microsoft" || p === "office365" ? "microsoft" : null
}

export type Gate = { ok: true; email: string; domain: string; provider: MailboxProvider } | { ok: false; reason: "no_address" | "consumer" | "provider" | "mx"; error: string }

/**
 * The hard rule, run on connect AND before every sending run. `mx` = the domain's MX exchanges
 * (null = the lookup failed: refused, never assumed). Google must have Google MX (Workspace),
 * Microsoft must have *.mail.protection.outlook.com (Microsoft 365 business).
 */
export function gateMailbox(input: { email: string | null | undefined; provider: string | null | undefined; mx: string[] | null }): Gate {
  const email = input.email?.trim().toLowerCase() ?? ""
  const domain = emailDomain(email)
  if (!domain) return { ok: false, reason: "no_address", error: REFUSAL }
  if (isConsumerDomain(domain)) return { ok: false, reason: "consumer", error: REFUSAL }
  const provider = providerOf(input.provider)
  if (!provider) return { ok: false, reason: "provider", error: REFUSAL }
  if (mxHost(input.mx ?? []) !== provider) return { ok: false, reason: "mx", error: REFUSAL }
  return { ok: true, email, domain, provider }
}

// ── Pacing: rolling 24 hours, hourly buckets ────────────────────────────────

/** One bucket per clock hour: h = "2026-11-28T15" (UTC), n = emails sent in it. */
export type SendWindow = { h: string; n: number }[]

export const hourKey = (t: number) => new Date(t).toISOString().slice(0, 13)
const keyTime = (h: string) => Date.parse(`${h}:00:00.000Z`)

/** A bucket counts until 25 hours after its hour started: every send in it is then over 24 hours old (strictly rolling). */
const KEEP_MS = 25 * 3_600_000

/** Buckets that may still hold a send from the last 24 hours. */
export function trimWindow(w: SendWindow | null | undefined, now: number): SendWindow {
  return (w ?? []).filter((b) => b && typeof b.n === "number" && now - keyTime(b.h) < KEEP_MS)
}

export function usage(w: SendWindow | null | undefined, now: number): { day: number; hour: number } {
  const t = trimWindow(w, now)
  const cur = hourKey(now)
  return { day: t.reduce((a, b) => a + b.n, 0), hour: t.find((b) => b.h === cur)?.n ?? 0 }
}

/** How many may go right now, and when the next one may go if none. */
export function allowance(p: MailboxProvider, w: SendWindow | null | undefined, now: number, daily = DAILY_CAP[p]): { now: number; nextAt: number | null } {
  const u = usage(w, now)
  const perHour = hourCap(p, daily)
  const n = Math.max(0, Math.min(perHour - u.hour, daily - u.day))
  if (n > 0) return { now: n, nextAt: null }
  if (u.day >= daily) {
    // The day is full: wait until enough of the oldest hours drop out of the 24 hours.
    let over = u.day - daily + 1
    for (const b of [...trimWindow(w, now)].sort((a, b) => a.h.localeCompare(b.h))) {
      over -= b.n
      if (over <= 0) return { now: 0, nextAt: keyTime(b.h) + KEEP_MS + 60_000 }
    }
  }
  return { now: 0, nextAt: keyTime(hourKey(now)) + 3_600_000 + 60_000 }
}

/** Adds `n` sends to the current hour. */
export function record(w: SendWindow | null | undefined, now: number, n: number): SendWindow {
  const t = trimWindow(w, now)
  const cur = hourKey(now)
  const hit = t.find((b) => b.h === cur)
  return hit ? t.map((b) => (b.h === cur ? { ...b, n: b.n + n } : b)) : [...t, { h: cur, n }]
}

// ── What the owner sees ─────────────────────────────────────────────────────

/** Days of sending a list this size needs from a fresh mailbox. */
export const daysFor = (count: number, p: MailboxProvider, daily = DAILY_CAP[p]) => Math.max(1, Math.ceil(count / daily))

/** Too big for the mailbox (more than BIG_LIST_DAYS days): offer the own domain. */
export const bigList = (count: number, p: MailboxProvider, daily = DAILY_CAP[p]) => count > daily * BIG_LIST_DAYS

const num = (n: number) => n.toLocaleString("en-US")

/** "Your 1,200 contacts go out over 1 day from hello@yourbusiness.com." */
export function estimateLine(count: number, p: MailboxProvider, from: string, daily = DAILY_CAP[p]): string {
  if (count <= 0) return `Your emails go out from ${from}, up to ${num(daily)} a day.`
  const who = count === 1 ? "Your 1 contact goes" : `Your ${num(count)} contacts go`
  const perHour = hourCap(p, daily)
  if (count <= perHour) return `${who} out within about an hour from ${from}.`
  const d = daysFor(count, p, daily)
  return `${who} out over ${d} day${d === 1 ? "" : "s"} from ${from}.`
}

/** "Up to 1,500 a day, about 125 an hour." */
export const capLine = (p: MailboxProvider, daily = DAILY_CAP[p]) => `Up to ${num(daily)} a day, about ${num(hourCap(p, daily))} an hour, so your mailbox stays in good standing.`

export const PROVIDER_NAME: Record<MailboxProvider, string> = { google: "Google Workspace", microsoft: "Microsoft 365" }

// ── Which way it sends ──────────────────────────────────────────────────────

/**
 * The brand's sending method: the owner's pick, else the first one that is ready
 * (own domain verified → mailbox connected → email tool connected). null = nothing set up.
 */
export function effectiveMethod(chosen: SendMethod | null | undefined, ready: { tool: boolean; mailbox: boolean; domain: boolean }): SendMethod | null {
  if (chosen === "tool" || chosen === "mailbox" || chosen === "domain") return chosen
  return ready.domain ? "domain" : ready.mailbox ? "mailbox" : ready.tool ? "tool" : null
}

/** Can I send the campaign myself (Send / Autopilot / calendar)? Email tools send it themselves. */
export const sendsDirectly = (m: SendMethod | null, ready: { mailbox: boolean; domain: boolean }) => (m === "domain" && ready.domain) || (m === "mailbox" && ready.mailbox)

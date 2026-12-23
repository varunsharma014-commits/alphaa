// The checks every customer email passes before it is handed to the owner's email platform:
// the email itself (qa.ts), the From address (checkSender) and, when they send from their own
// domain, its DNS (SPF, DKIM, DMARC). A "fix" blocks with a plain owner message; tips only show.
// DNS blocks only when nothing at all is set up (a missing DKIM alone is a warning: selectors are
// platform specific). Winnie sends nothing. Tests: scripts/test-email-qa.ts (pure part).
import { checkEmail, checkSender, fixes, type QaIssue } from "./qa"
import { checkDns, type TxtResolver } from "./dns-check"
import { clientVerdict } from "@/lib/email-os/client"
import type { Campaign } from "./store"

export type Preflight = { block: string | null; warnings: string[] }

export function judge(qa: QaIssue[], dns: { ok: boolean; check: string; text: string }[]): Preflight {
  const bad = fixes(qa)
  const allMissing = dns.length >= 3 && dns.every((d) => !d.ok)
  const warnings = [...qa.filter((q) => q.level === "tip").map((q) => q.text), ...dns.filter((d) => !d.ok).map((d) => d.text)]
  if (bad.length) return { block: `Fix this before it goes out: ${bad.map((b) => b.text).join(" ")}`, warnings }
  if (allMissing) return { block: `Your sending domain has no email authentication yet, so Gmail and Yahoo are likely to send it to spam. ${dns.map((d) => d.text).join(" ")}`, warnings }
  return { block: null, warnings }
}

export async function preflight(c: Pick<Campaign, "subject" | "preview" | "paragraphs" | "cta">, o: { fromName: string; fromEmail?: string | null; replyTo?: string | null; siteUrl?: string | null; businessName?: string | null; address?: string | null; sendAt?: string | null; resolver?: TxtResolver }): Promise<Preflight> {
  const host = (() => { try { return o.siteUrl ? new URL(/^https?:\/\//.test(o.siteUrl) ? o.siteUrl : `https://${o.siteUrl}`).hostname.replace(/^www\./, "") : null } catch { return null } })()
  const ownDomains = host ? [host] : []
  const qa = checkEmail({ subject: c.subject, preview: c.preview, paragraphs: c.paragraphs, links: c.cta ? [c.cta.url] : [], ownDomains, hasUnsubscribe: true, hasAddress: true })
  if (o.fromEmail) qa.push(...checkSender({ fromName: o.fromName, fromEmail: o.fromEmail, replyTo: o.replyTo, businessName: o.businessName, ownDomains, bulk: true }))
  // The shared rulebook checks. Anything qa.ts already said isn't repeated.
  const v = clientVerdict(c, { businessName: o.businessName?.trim() || o.fromName, fromEmail: o.fromEmail, replyTo: o.replyTo, address: o.address, sendAt: o.sendAt })
  if (!fixes(qa).length) qa.push(...v.stop.map((text): QaIssue => ({ level: "fix", code: "rulebook", text })))
  qa.push(...v.advise.map((text): QaIssue => ({ level: "tip", code: "rulebook", text })))
  const dom = o.fromEmail?.split("@")[1]
  const free = !dom || /^(gmail|yahoo|outlook|hotmail|icloud|aol|proton(mail)?)\./i.test(dom)
  const dns = dom && !free ? await Promise.race([checkDns(dom, o.resolver), new Promise<[]>((r) => setTimeout(() => r([]), 6000))]).catch(() => []) : []
  return judge(qa, dns)
}

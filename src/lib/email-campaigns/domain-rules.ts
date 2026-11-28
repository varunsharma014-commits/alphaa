// Sending from the business's own domain (pure, client-safe, no db / Resend imports).
// Owner decision 2026-11-28: customer email never goes out from Alphaa's domain. The owner types
// their address (hello@theirbusiness.com); I recommend sending from a subdomain
// (hello@mail.theirbusiness.com) so a bad week of bounces can't hurt their main inbox, and replies
// still go to the address they typed. Resend gives the DNS records; names come back relative to
// the zone (apex), e.g. "send.mail" and "resend._domainkey.mail" for mail.example.com.

export type RecordStatus = "pending" | "verified" | "failed" | "temporary_failure" | "not_started"
export type DomainStatus = "pending" | "verified" | "failed" | "not_started" | "partially_verified" | "partially_failed"

/** What Resend returns per record (domains.create / domains.get). */
export type ResendRecord = { record: string; name: string; value: string; type: string; ttl?: string; status?: string; priority?: number }

/** One row on the owner's DNS card. `host` = what goes in the provider's Host/Name box. */
export type DnsRow = {
  key: string
  purpose: "spf" | "dkim" | "return" | "dmarc"
  label: string
  type: string
  host: string
  fqdn: string
  value: string
  priority?: number
  status: RecordStatus
  optional?: boolean
}

export type SenderDomain = {
  /** The address the owner typed; replies go here. */
  replyTo: string
  /** The From address (on `domain`). */
  from: string
  /** The domain verified in Resend (the subdomain when recommended). */
  domain: string
  apex: string
  sub: boolean
  domainId: string
  status: DomainStatus
  records: DnsRow[]
  /** The apex already has a DMARC record (checked by DNS lookup), else null = not checked. */
  dmarc?: string | null
  region?: string
  createdAt: string
  checkedAt?: string
  verifiedAt?: string
}

/** Our own and our sister brands' domains: never verified for a customer. */
export const RESERVED_DOMAINS = ["alphaa.app", "gigaboost.ai", "gigaboostai.com", "growthturbine.com", "getsydneyai.com", "jgjcapital.com"]

/** Free mailbox providers: the owner can't add DNS records there. */
const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "yahoo.ca", "ymail.com", "hotmail.com", "hotmail.ca", "outlook.com", "live.com", "live.ca", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "mail.com", "zoho.com", "yandex.com", "shaw.ca", "rogers.com", "sympatico.ca", "bell.net", "telus.net", "videotron.ca", "comcast.net", "att.net", "verizon.net", "sbcglobal.net"])

/** Second-level suffixes where the registrable domain has three labels (co.uk, com.au…). */
const TWO_PART = new Set(["co.uk", "org.uk", "me.uk", "ltd.uk", "plc.uk", "ac.uk", "com.au", "net.au", "org.au", "co.nz", "net.nz", "org.nz", "co.za", "com.br", "com.mx", "co.in", "co.jp", "com.sg", "com.hk", "co.il", "com.tr", "qc.ca", "on.ca", "bc.ca", "ab.ca", "com.ar", "com.co", "co.kr", "ae.org", "com.my", "com.ph"])

const ADDR_RE = /^[a-z0-9._%+'-]{1,64}@([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i

export type ParsedAddress = { ok: true; email: string; local: string; domain: string; apex: string } | { ok: false; error: string }

/** The registrable domain ("mail.example.co.uk" → "example.co.uk"). */
export function apexOf(domain: string): string {
  const parts = domain.toLowerCase().replace(/\.$/, "").split(".")
  if (parts.length <= 2) return parts.join(".")
  const last2 = parts.slice(-2).join(".")
  return TWO_PART.has(last2) ? parts.slice(-3).join(".") : last2
}

export function parseSendingAddress(raw: string): ParsedAddress {
  const email = raw.trim().toLowerCase().replace(/^mailto:/, "")
  if (!ADDR_RE.test(email)) return { ok: false, error: "That doesn’t look like an email address. Use one on your own website’s domain, like hello@yourbusiness.com." }
  const [local, domain] = email.split("@")
  const apex = apexOf(domain)
  if (FREE_MAIL.has(domain) || FREE_MAIL.has(apex)) return { ok: false, error: `I can’t send from ${domain}: nobody can add records to it. Use an address on your own website’s domain, like hello@yourbusiness.com.` }
  if (RESERVED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) return { ok: false, error: "That domain isn’t yours to send from. Use an address on your own business domain." }
  return { ok: true, email, local, domain, apex }
}

/** The subdomain I recommend ("mail.<their domain>"), unless they typed one already. */
export function recommendedDomain(p: { domain: string; apex: string }): string {
  return p.domain !== p.apex ? p.domain : `mail.${p.apex}`
}

/** The From address on the domain being verified (same mailbox name as the address they typed). */
export function fromOn(local: string, domain: string): string {
  return `${local}@${domain}`
}

const STATUS: RecordStatus[] = ["pending", "verified", "failed", "temporary_failure", "not_started"]
const asStatus = (s?: string): RecordStatus => (STATUS.includes(s as RecordStatus) ? (s as RecordStatus) : "not_started")

/** DNS providers want TXT values without the surrounding quotes. */
export const cleanValue = (v: string) => v.trim().replace(/^"([\s\S]*)"$/, "$1")

/**
 * Resend records → rows for the card. Resend's `name` is relative to the zone (the apex), so the
 * Host box gets it as is and `fqdn` adds the apex. A name that already ends with the apex (some
 * API versions send full names) is shortened.
 */
export function dnsRows(records: ResendRecord[], apex: string): DnsRow[] {
  const rows: DnsRow[] = []
  for (const r of records) {
    const kind = r.record.toUpperCase()
    if (kind !== "SPF" && kind !== "DKIM") continue // receiving / tracking records aren't used
    let host = r.name.trim().replace(/\.$/, "").toLowerCase()
    if (host === apex) host = "@"
    else if (host.endsWith(`.${apex}`)) host = host.slice(0, -(apex.length + 1))
    const fqdn = host === "@" ? apex : `${host}.${apex}`
    const type = r.type.toUpperCase()
    const purpose: DnsRow["purpose"] = kind === "DKIM" ? "dkim" : type === "TXT" ? "spf" : "return"
    const label = purpose === "dkim" ? "Signature (DKIM)" : purpose === "spf" ? "Sender permission (SPF)" : type === "MX" ? "Bounce handling (MX)" : "Bounce handling (CNAME)"
    rows.push({ key: `${type}:${host}`, purpose, label, type, host, fqdn, value: cleanValue(r.value), ...(r.priority != null ? { priority: r.priority } : {}), status: asStatus(r.status) })
  }
  const order = { dkim: 0, spf: 1, return: 2, dmarc: 3 }
  return rows.sort((a, b) => order[a.purpose] - order[b.purpose] || a.key.localeCompare(b.key))
}

/** The optional DMARC row: only shown when the apex has none. p=none never blocks their mail. */
export function dmarcRow(apex: string, existing: string | null | undefined): DnsRow | null {
  if (existing) return null
  return { key: "TXT:_dmarc", purpose: "dmarc", label: "Policy (DMARC, optional)", type: "TXT", host: "_dmarc", fqdn: `_dmarc.${apex}`, value: "v=DMARC1; p=none;", status: "not_started", optional: true }
}

/** A DMARC TXT record ("v=DMARC1; …") among the TXT strings found at _dmarc.<apex>. */
export function findDmarc(txt: string[][]): string | null {
  for (const chunks of txt) {
    const v = chunks.join("").trim()
    if (/^v=DMARC1\b/i.test(v)) return v
  }
  return null
}

/** Can campaigns go out from it? Only a fully verified domain. */
export const senderVerified = (s: Pick<SenderDomain, "status"> | null | undefined): boolean => s?.status === "verified"

/** One plain line for the card. */
export function statusLine(s: Pick<SenderDomain, "status" | "domain" | "records">): string {
  if (s.status === "verified") return `Verified. Your emails go out from ${s.domain}.`
  const left = s.records.filter((r) => !r.optional && r.status !== "verified").length
  if (s.status === "failed" || s.status === "partially_failed") return `${left} record${left === 1 ? "" : "s"} still can’t be found. Check each one matches exactly, then check again.`
  if (s.status === "pending" || s.status === "partially_verified") return `Checking your records. ${left} of ${s.records.filter((r) => !r.optional).length} still to show up. This can take up to a few hours.`
  return "Add these records where you manage your domain, then tap Check again."
}

/** Plain text of the records, for the web person email and "Copy all". */
export function dnsText(s: Pick<SenderDomain, "domain" | "records">): string {
  const lines = s.records.map((r) => `${r.label}\n  Type: ${r.type}\n  Host / Name: ${r.host}\n  Value: ${r.value}${r.priority != null ? `\n  Priority: ${r.priority}` : ""}${r.optional ? "\n  (optional)" : ""}`)
  return `DNS records to send email from ${s.domain}\n\n${lines.join("\n\n")}\n\nTTL: Auto (or 3600). If the DNS host adds the domain itself, enter only the Host part shown.`
}

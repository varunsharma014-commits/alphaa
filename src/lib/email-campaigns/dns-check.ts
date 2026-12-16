// Deliverability check by DNS (SPF, DKIM, DMARC) for the domain the owner sends from. Read only:
// public DNS lookups, nothing is changed. The owner (or their web person) edits DNS; I say exactly
// what to fix. The resolver is injectable so tests run offline. Unit-tested in scripts/test-email-qa.ts.
import { promises as dns } from "node:dns"

export type TxtResolver = (name: string) => Promise<string[]>
export type DnsFinding = { check: "spf" | "dkim" | "dmarc"; ok: boolean; text: string }

const real: TxtResolver = async (name) => {
  try { return (await dns.resolveTxt(name)).map((r) => r.join("")) } catch { return [] }
}

/** Selectors the common platforms use. We can only confirm DKIM when one of them exists. */
export const DKIM_SELECTORS = ["google", "default", "selector1", "selector2", "k1", "k2", "k3", "mandrill", "klaviyo", "kl", "mte1", "mte2", "s1", "s2", "mailchimp", "sendgrid", "brevo", "mail", "dkim"]

export async function checkDns(domain: string, resolve: TxtResolver = real, extraSelectors: string[] = []): Promise<DnsFinding[]> {
  const d = domain.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase()
  const out: DnsFinding[] = []
  const root = await resolve(d)
  const spf = root.filter((t) => /^v=spf1\b/i.test(t))
  if (!spf.length) out.push({ check: "spf", ok: false, text: `${d} has no SPF record. Add one that includes your email platform so Gmail and Yahoo trust your mail.` })
  else if (spf.length > 1) out.push({ check: "spf", ok: false, text: `${d} has ${spf.length} SPF records. There must be only one: merge them.` })
  else if (/\s\+all\b/i.test(spf[0]) || /\s\?all\b/i.test(spf[0])) out.push({ check: "spf", ok: false, text: "Your SPF record lets anyone send as you. End it with ~all or -all." })
  else out.push({ check: "spf", ok: true, text: "SPF is set." })

  const dm = (await resolve(`_dmarc.${d}`)).find((t) => /^v=DMARC1\b/i.test(t))
  if (!dm) out.push({ check: "dmarc", ok: false, text: `${d} has no DMARC record. Gmail and Yahoo now expect one. Start with: v=DMARC1; p=none; rua=mailto:you@${d}` })
  else {
    const p = /\bp=(none|quarantine|reject)\b/i.exec(dm)?.[1]?.toLowerCase()
    out.push({ check: "dmarc", ok: true, text: p === "none" ? "DMARC is set and only watching (p=none). Fine to start. Move to quarantine once reports look clean." : "DMARC is set." })
  }

  let dkim: string | null = null
  for (const sel of [...extraSelectors, ...DKIM_SELECTORS]) {
    const r = await resolve(`${sel}._domainkey.${d}`)
    if (r.some((t) => /v=DKIM1|k=rsa|p=/i.test(t))) { dkim = sel; break }
  }
  out.push(dkim
    ? { check: "dkim", ok: true, text: `DKIM is set (${dkim}).` }
    : { check: "dkim", ok: false, text: "I couldn't find a DKIM record. Your email platform has a step called “authenticate your domain” that gives you the records to add. If you did it already, tell me the platform and I'll look again." })
  return out
}

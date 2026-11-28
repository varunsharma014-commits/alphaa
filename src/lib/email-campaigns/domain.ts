// The owner's sending domain in Resend (Domains API). One per brand, stored in agent settings
// `emailOutreach.sender`. Resend webhooks are account-wide, so bounces/complaints from a
// customer's domain still reach /api/webhooks/resend and are routed by the campaign tags.
import { promises as dns } from "dns"
import { resend } from "@/lib/resend"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { apexOf, dmarcRow, dnsRows, findDmarc, fromOn, parseSendingAddress, recommendedDomain, type DomainStatus, type ResendRecord, type SenderDomain } from "./domain-rules"

type Fail = { ok: false; error: string; setup?: true }

export async function getSender(userId: string): Promise<SenderDomain | null> {
  const s = await getAgentSettings(userId)
  return s.emailOutreach?.sender ?? null
}

async function saveSender(userId: string, sender: SenderDomain | undefined) {
  const s = await getAgentSettings(userId)
  await saveAgentSettings(userId, { emailOutreach: { ...s.emailOutreach, sender } })
}

async function lookupDmarc(apex: string): Promise<string | null> {
  try {
    return findDmarc(await dns.resolveTxt(`_dmarc.${apex}`))
  } catch {
    return null
  }
}

function withDmarc(rows: SenderDomain["records"], apex: string, dmarc: string | null) {
  const d = dmarcRow(apex, dmarc)
  return d ? [...rows.filter((r) => r.purpose !== "dmarc"), d] : rows.filter((r) => r.purpose !== "dmarc")
}

/** Resend's answer when the key can't manage domains (a "sending access" key). */
const keyProblem = (msg: string) => /restricted|permission|not allowed|only send|api key/i.test(msg)

/** Starts (or restarts) verification for the address the owner typed. */
export async function startDomain(userId: string, rawAddress: string, useMain: boolean): Promise<{ ok: true; sender: SenderDomain } | Fail> {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: "Email isn’t set up on my side yet. Try again later.", setup: true }
  const p = parseSendingAddress(rawAddress)
  if (!p.ok) return p
  const domain = useMain ? p.domain : recommendedDomain(p)
  const cur = await getSender(userId)
  if (cur && cur.domain === domain) {
    // Same domain: keep it, just update the addresses.
    const next = { ...cur, replyTo: p.email, from: fromOn(p.local, domain) }
    await saveSender(userId, next)
    return { ok: true, sender: next }
  }
  // The same name may already be in our Resend account (another brand, or ours). Never hand it over.
  const list = await resend.domains.list()
  if (list.error) return { ok: false, error: keyProblem(list.error.message) ? "My email key can’t add domains yet. I’ve flagged it, try again later." : "I couldn’t reach my email provider. Try again in a minute.", setup: keyProblem(list.error.message) || undefined }
  if (list.data?.data.some((d) => d.name.toLowerCase() === domain)) return { ok: false, error: `${domain} is already set up with my email provider for another account. Use a different address, or ask me for help at hi@alphaa.app.` }
  if (cur?.domainId) await resend.domains.remove(cur.domainId).catch(() => null)
  const made = await resend.domains.create({ name: domain })
  if (made.error || !made.data) {
    const msg = made.error?.message ?? ""
    console.error("[email-domain] create", domain, msg)
    if (keyProblem(msg)) return { ok: false, error: "My email key can’t add domains yet. I’ve flagged it, try again later.", setup: true }
    if (/limit|maximum|upgrade/i.test(msg)) return { ok: false, error: "I can’t add more sending domains right now. I’ve flagged it, try again tomorrow.", setup: true }
    return { ok: false, error: `That domain couldn’t be added: ${msg.slice(0, 160) || "try again in a minute"}.` }
  }
  const apex = apexOf(domain)
  const dmarc = await lookupDmarc(apex)
  const sender: SenderDomain = {
    replyTo: p.email,
    from: fromOn(p.local, domain),
    domain,
    apex,
    sub: domain !== apex,
    domainId: made.data.id,
    status: (made.data.status as DomainStatus) ?? "not_started",
    records: withDmarc(dnsRows(made.data.records as ResendRecord[], apex), apex, dmarc),
    dmarc,
    region: made.data.region,
    createdAt: new Date().toISOString(),
  }
  await saveSender(userId, sender)
  return { ok: true, sender }
}

/** "Check again": asks Resend to re-check, then reads each record's status. */
export async function checkDomain(userId: string): Promise<{ ok: true; sender: SenderDomain } | Fail> {
  const cur = await getSender(userId)
  if (!cur) return { ok: false, error: "Add your sending address first." }
  if (cur.checkedAt && Date.now() - Date.parse(cur.checkedAt) < 15_000) return { ok: true, sender: cur }
  if (cur.status !== "verified") await resend.domains.verify(cur.domainId).catch(() => null)
  const got = await resend.domains.get(cur.domainId)
  if (got.error || !got.data) {
    if (/not.?found/i.test(got.error?.message ?? "")) {
      await saveSender(userId, undefined)
      return { ok: false, error: "That domain was removed on my side. Add your address again." }
    }
    return { ok: false, error: "I couldn’t reach my email provider. Try again in a minute." }
  }
  const dmarc = await lookupDmarc(cur.apex)
  const status = got.data.status as DomainStatus
  const next: SenderDomain = {
    ...cur,
    status,
    records: withDmarc(dnsRows(got.data.records as ResendRecord[], cur.apex), cur.apex, dmarc),
    dmarc,
    checkedAt: new Date().toISOString(),
    ...(status === "verified" && !cur.verifiedAt ? { verifiedAt: new Date().toISOString() } : {}),
  }
  await saveSender(userId, next)
  return { ok: true, sender: next }
}

/** Disconnect: removes the domain from Resend and forgets it. Campaigns can't send until a new one is verified. */
export async function removeDomain(userId: string): Promise<void> {
  const cur = await getSender(userId)
  if (cur?.domainId) {
    const r = await resend.domains.remove(cur.domainId).catch((e: unknown) => ({ error: { message: e instanceof Error ? e.message : String(e) } }))
    if (r && "error" in r && r.error) console.error("[email-domain] remove", cur.domain, r.error.message)
  }
  await saveSender(userId, undefined)
}

/** Background re-check for brands still waiting (called by the email cron, at most every 30 min each). */
export async function recheckPending(userIds: string[]): Promise<number> {
  let n = 0
  for (const id of userIds) {
    const s = await getSender(id)
    if (!s || s.status === "verified") continue
    if (s.checkedAt && Date.now() - Date.parse(s.checkedAt) < 30 * 60_000) continue
    if (Date.now() - Date.parse(s.createdAt) > 14 * 86_400_000) continue
    await checkDomain(id).catch(() => null)
    n++
  }
  return n
}

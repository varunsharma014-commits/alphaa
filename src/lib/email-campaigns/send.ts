// Sends an approved campaign to the brand's list. Two ways, picked per brand (owner decision
// 2026-11-28, lib/email-mailbox/state.ts), never from Alphaa's domain:
//   - own domain (Resend): From "<Business>" <their verified address>, 50 at a time through
//     Resend's batch API, replies to the address they typed.
//   - business mailbox (Google Workspace / Microsoft 365 through Unipile): From = the connected
//     mailbox, one email per call, slow batches under a conservative daily cap spread over hours
//     (lib/email-mailbox/rules.ts); a send that reaches the cap pauses (`pausedUntil`) and
//     /api/cron/due resumes it, across days if needed. The mailbox is re-checked (business domain,
//     MX, connection alive) before every run.
// Every email carries the business's mailing address and a one-click unsubscribe (List-Unsubscribe
// header + footer link) that opts the person out of THIS business only. Opt-outs are re-read
// during the send. The recipient list is frozen on the campaign when sending starts, so a
// restart resumes where it was.
import { checkQuota } from "@/lib/quotas"
import { db } from "@/lib/db"
import { resend } from "@/lib/resend"
import { render, type Sender } from "./render"
import { realEmail } from "@/lib/sites"
import { campaignUnsubLinks } from "@/lib/unsubscribe"
import { once } from "@/lib/draft-dedupe"
import { ownerBannedHit } from "@/lib/owner-edit-check"
import { logActivity } from "@/lib/activity"
import { getAgentSettings } from "@/lib/agent/settings"
import { senderVerified } from "./domain-rules"
import { fingerprint, getCampaign, getContacts, lastSentAt, nextAllowedSend, optedOutSet, updateCampaign } from "./store"
import { senderState } from "@/lib/email-mailbox/state"
import { checkMailboxNow } from "@/lib/email-mailbox/connect"
import { UnipileError, sendFromMailbox } from "@/lib/email-mailbox/client"
import { GAP_MS, allowance, record, type SendWindow } from "@/lib/email-mailbox/rules"
import { patchMailbox } from "@/lib/email-mailbox/store"

const CHUNK = 50
export const CAMPAIGN_TAG_BRAND = "alphaa_brand"
export const CAMPAIGN_TAG_ID = "alphaa_campaign"
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Nothing set up to send from yet (kept under its old name: callers check for it). */
export const DOMAIN_FIRST = "Choose how your emails go out first. I send from your business mailbox or your own domain, never from my own address."
export const TOOL_SENDS = "You chose to send through your email platform. Use “Send through” on this email and your platform sends it."
const ADDRESS_FIRST = "I need your business mailing address first. The law requires it on every marketing email."

/** `"Name" <address>` with header-breaking characters stripped from the name. */
export function fromHeader(name: string, address: string): string {
  const clean = name.replace(/[<>"\r\n]/g, "").trim() || "Your local business"
  return `${clean} <${address}>`
}

type Base = Sender & { userEmail: string }
type LiveSender =
  | (Sender & { channel: "resend"; from: string })
  | (Sender & { channel: "mailbox"; fromAddress: string })

async function base(userId: string): Promise<Base | null> {
  const [user, s] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessName: true, fullName: true, email: true, city: true } }),
    getAgentSettings(userId),
  ])
  const address = s.emailOutreach?.address?.trim()
  if (!user || !address) return null
  const biz = user.businessName?.trim() || user.fullName?.trim() || "Your local business"
  return { biz, signOff: user.fullName?.trim() ? `${user.fullName.trim()}\n${biz}` : biz, replyTo: "", address, city: user.city, userEmail: realEmail(user.email) }
}

/** Who it comes from for this channel. null = no mailing address, or that way isn't ready (nothing may send). */
async function sender(userId: string, channel: "resend" | "mailbox"): Promise<LiveSender | null> {
  const b = await base(userId)
  if (!b) return null
  if (channel === "mailbox") {
    const st = await senderState(userId)
    if (!st.mailbox || !st.ready.mailbox) return null
    return { ...b, channel, replyTo: st.mailbox.email, fromAddress: st.mailbox.email }
  }
  const dom = (await getAgentSettings(userId)).emailOutreach?.sender
  if (!dom || !senderVerified(dom) || !process.env.RESEND_API_KEY) return null
  return { ...b, channel, replyTo: dom.replyTo || b.userEmail, from: fromHeader(b.biz, dom.from) }
}

/** The way a new send goes out, or why it can't. */
async function channelNow(userId: string): Promise<{ channel: "resend" | "mailbox" } | { block: "domain" | "tool" | string }> {
  const st = await senderState(userId)
  if (!st.direct) return { block: st.method === "tool" ? "tool" : "domain" }
  if (st.method === "domain" && !process.env.RESEND_API_KEY) return { block: "Email isn’t set up right now. Try again later." }
  return { channel: st.method === "mailbox" ? "mailbox" : "resend" }
}

const blockText = (b: string) => (b === "address" ? ADDRESS_FIRST : b === "domain" ? DOMAIN_FIRST : b === "tool" ? TOOL_SENDS : b)

/** One copy to the owner, marked as a test. */
export async function sendTest(userId: string, id: string): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const row = await getCampaign(userId, id)
  if (!row) return { ok: false, error: "I can’t find that email any more." }
  const block = await sendBlocker(userId, { gap: false })
  if (block) return { ok: false, error: blockText(block) }
  const ch = await channelNow(userId)
  if ("block" in ch) return { ok: false, error: blockText(ch.block) }
  const today = (row.c.tests ?? []).filter((t) => Date.now() - Date.parse(t) < 86_400_000)
  if (today.length >= 5) return { ok: false, error: "That’s 5 test copies today. Try again tomorrow." }
  if (ch.channel === "mailbox") {
    const chk = await checkMailboxNow(userId)
    if (!chk.ok) return { ok: false, error: chk.error }
  }
  const s = await sender(userId, ch.channel)
  if (!s) return { ok: false, error: DOMAIN_FIRST }
  const links = campaignUnsubLinks(userId, fingerprint(s.replyTo))
  if (!links) return { ok: false, error: "Email isn’t set up right now. Try again later." }
  const { html, text } = render(row.c, s, { n: undefined }, links.pageUrl)
  if (s.channel === "mailbox") {
    const st = await senderState(userId)
    try {
      await sendFromMailbox(st.mailbox!.accountId, { from: { email: s.fromAddress, name: s.biz }, to: { email: s.fromAddress }, subject: `[Test] ${row.c.subject}`, html, text, unsubscribe: links.oneClickUrl })
      await patchMailbox(userId, { window: record(st.mailbox!.window, Date.now(), 1) })
    } catch {
      return { ok: false, error: "The test didn’t send. Try again in a minute." }
    }
  } else {
    const { error } = await resend.emails.send({ from: s.from, to: s.replyTo, replyTo: s.replyTo, subject: `[Test] ${row.c.subject}`, html, text })
    if (error) return { ok: false, error: "The test didn’t send. Try again in a minute." }
  }
  await updateCampaign(id, { tests: [...today, new Date().toISOString()] })
  return { ok: true, to: s.replyTo }
}

/**
 * Why it can't go out right now, or null when it can. "address" = no mailing address,
 * "domain" = no way to send is set up/verified yet, "tool" = the brand sends through its email platform.
 */
export async function sendBlocker(userId: string, opts: { gap?: boolean } = {}): Promise<string | null> {
  const s = await getAgentSettings(userId)
  if (!s.emailOutreach?.address?.trim()) return "address"
  const ch = await channelNow(userId)
  if ("block" in ch) return ch.block
  if (opts.gap === false) return null
  const next = nextAllowedSend(await lastSentAt(userId))
  if (next) return `I send at most one email a week so your customers stay glad to hear from you. The next one can go on ${next.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}.`
  return null
}

/** Starts (or resumes) sending in the background. Returns how many it will go to. */
export async function startSend(userId: string, id: string): Promise<{ ok: true; count: number; channel: "resend" | "mailbox"; from?: string } | { ok: false; error: string; quota?: boolean; banned?: string; domain?: true }> {
  const row = await getCampaign(userId, id)
  if (!row) return { ok: false, error: "I can’t find that email any more." }
  if (row.c.status === "sent") return { ok: false, error: "That one already went out." }
  if (row.c.status !== "sending") {
    // The owner's own edits: their banned words are flagged before it goes out (they can confirm).
    const hit = await ownerBannedHit(userId, [row.c.subject, row.c.preview, ...row.c.paragraphs, row.c.cta?.label])
    if (hit) return { ok: false, error: hit.message, banned: hit.word }
    const block = await sendBlocker(userId)
    if (block === "domain") return { ok: false, error: DOMAIN_FIRST, domain: true }
    if (block) return { ok: false, error: blockText(block) }
    const ch = await channelNow(userId)
    if ("block" in ch) return { ok: false, error: blockText(ch.block) }
    // Re-check the mailbox now (business domain, MX, connection) before anything is queued.
    let fromAddress: string | undefined
    if (ch.channel === "mailbox") {
      const chk = await checkMailboxNow(userId)
      if (!chk.ok) return { ok: false, error: chk.error }
      fromAddress = chk.mailbox.email
    }
    const [contacts, out] = await Promise.all([getContacts(userId), optedOutSet(userId)])
    const to = contacts.filter((c) => !out.has(fingerprint(c.e))).map((c) => ({ e: c.e, n: c.n }))
    if (!to.length) return { ok: false, error: "Your list is empty. Add your customers first." }
    // Every recipient counts against the plan's email quota (lib/quotas.ts email_send).
    const q = await checkQuota(userId, "email_send", { n: to.length })
    if (!q.allowed) return { ok: false, error: q.message ?? "I've sent all the emails your plan covers for now.", quota: true }
    await updateCampaign(id, { status: "sending", to, done: 0, sent: 0, skipped: 0, failed: 0, startedAt: new Date().toISOString(), error: undefined, channel: ch.channel, fromAddress, pausedUntil: undefined })
  }
  void runSend(userId, id)
  const fresh = await getCampaign(userId, id)
  return { ok: true, count: fresh?.c.to?.length ?? 0, channel: fresh?.c.channel ?? "resend", from: fresh?.c.fromAddress }
}

/** The background loop. Safe to call twice: one run per campaign at a time. */
export function runSend(userId: string, id: string): Promise<void> {
  return once(`email-send:${id}`, async () => {
    const row = await getCampaign(userId, id)
    if (!row || row.c.status !== "sending" || !row.c.to) return
    if (row.c.pausedUntil && Date.parse(row.c.pausedUntil) > Date.now()) return
    if (row.c.channel === "mailbox") return runMailbox(userId, id)
    return runResend(userId, id)
  })
}

async function finish(userId: string, id: string, subject: string, sent: number, skipped: number, failed: number, via: string) {
  const ok = sent > 0
  await updateCampaign(id, { status: ok ? "sent" : "failed", sentAt: new Date().toISOString(), pausedUntil: undefined, ...(ok ? {} : { error: "Nothing could be delivered" }) })
  if (ok) await logActivity(userId, "email_campaign_sent", `Emailed ${sent} past customer${sent === 1 ? "" : "s"}${via}: “${subject}”`, "", { campaignId: id, sent, skipped, failed })
}

async function runResend(userId: string, id: string): Promise<void> {
  const s = await sender(userId, "resend")
  let row = await getCampaign(userId, id)
  if (!row || !row.c.to) return
  // No address, or the domain stopped being verified: stop. Never fall back to Alphaa's domain.
  if (!s || s.channel !== "resend") { await updateCampaign(id, { status: "failed", error: "No mailing address or verified sending domain" }); return }
  const to = row.c.to
  let { done = 0, sent = 0, skipped = 0, failed = 0 } = row.c
  while (done < to.length) {
    const out = await optedOutSet(userId)
    const chunk = to.slice(done, done + CHUNK)
    const batch = []
    for (const r of chunk) {
      const fp = fingerprint(r.e)
      const links = out.has(fp) ? null : campaignUnsubLinks(userId, fp)
      if (!links) { skipped++; continue }
      const { html, text } = render(row.c, s, r, links.pageUrl)
      batch.push({
        from: s.from,
        to: r.e,
        replyTo: s.replyTo,
        subject: row.c.subject,
        html,
        text,
        headers: { "List-Unsubscribe": `<${links.oneClickUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        // The Resend webhook (api/webhooks/resend) reads these to take bounces and spam complaints off THIS brand's list.
        tags: [{ name: CAMPAIGN_TAG_BRAND, value: userId }, { name: CAMPAIGN_TAG_ID, value: id }],
      })
    }
    if (batch.length) {
      try {
        const { error } = await resend.batch.send(batch)
        if (error) throw new Error(error.message)
        sent += batch.length
      } catch (err) {
        console.error("[email-campaign] batch", id, err instanceof Error ? err.message : err)
        failed += batch.length
      }
    }
    done += chunk.length
    await updateCampaign(id, { done, sent, skipped, failed })
    await sleep(700) // stays under Resend's 2 requests a second
    row = await getCampaign(userId, id)
    if (!row || row.c.status !== "sending") return // deleted or stopped mid-way
  }
  await finish(userId, id, row.c.subject, sent, skipped, failed, "")
}

/** Mailbox sends: one email at a time, inside the cap; pauses when the hour or day is full. */
async function runMailbox(userId: string, id: string): Promise<void> {
  let row = await getCampaign(userId, id)
  if (!row || !row.c.to) return
  const pause = (ms: number, extra: Record<string, unknown> = {}) => updateCampaign(id, { pausedUntil: new Date(Date.now() + ms).toISOString(), ...extra })
  const chk = await checkMailboxNow(userId)
  if (!chk.ok) {
    if (chk.temporary) { await pause(30 * 60_000); return }
    // Not a business mailbox any more, or the connection is gone: stop. Never fall back to our domain.
    await updateCampaign(id, { status: "failed", error: chk.error, sentAt: new Date().toISOString(), pausedUntil: undefined })
    return
  }
  const s = await sender(userId, "mailbox")
  if (!s || s.channel !== "mailbox") { await updateCampaign(id, { status: "failed", error: "No mailing address or mailbox", pausedUntil: undefined }); return }
  const m = chk.mailbox
  let window: SendWindow = m.window ?? []
  const first = allowance(m.provider, window, Date.now())
  if (first.now === 0) { await updateCampaign(id, { pausedUntil: new Date(first.nextAt ?? Date.now() + 3_600_000).toISOString() }); return }
  let budget = first.now
  const to = row.c.to
  let { done = 0, sent = 0, skipped = 0, failed = 0 } = row.c
  let out = await optedOutSet(userId)
  let streak = 0
  let n = 0
  const save = async () => {
    await updateCampaign(id, { done, sent, skipped, failed, pausedUntil: undefined })
    await patchMailbox(userId, { window })
  }
  while (done < to.length && budget > 0) {
    if (n > 0 && n % 10 === 0) {
      await save()
      out = await optedOutSet(userId)
      row = await getCampaign(userId, id)
      if (!row || row.c.status !== "sending") { await patchMailbox(userId, { window }); return } // stopped or deleted mid-way
    }
    n++
    const r = to[done]
    const fp = fingerprint(r.e)
    const links = out.has(fp) ? null : campaignUnsubLinks(userId, fp)
    if (!links) { skipped++; done++; continue }
    const { html, text } = render(row.c, s, r, links.pageUrl)
    try {
      await sendFromMailbox(m.accountId, { from: { email: s.fromAddress, name: s.biz }, to: { email: r.e, ...(r.n ? { name: r.n } : {}) }, subject: row.c.subject, html, text, unsubscribe: links.oneClickUrl })
      sent++
      budget--
      streak = 0
      window = record(window, Date.now(), 1)
    } catch (err) {
      const kind = err instanceof UnipileError ? err.kind : "other"
      console.error("[email-campaign] mailbox", id, kind, err instanceof Error ? err.message.slice(0, 160) : "")
      if (kind === "limit" || kind === "temporary") { await save(); await pause(kind === "limit" ? 60 * 60_000 : 15 * 60_000); return } // retried later, nothing skipped
      if (kind === "auth") {
        await save()
        await patchMailbox(userId, { status: "broken", error: "Your mailbox needs you to sign in again." })
        await updateCampaign(id, { status: "failed", error: "The mailbox connection stopped working", sentAt: new Date().toISOString() })
        return
      }
      failed++
      if (++streak >= 10) { await save(); await updateCampaign(id, { status: "failed", error: "The mailbox refused 10 emails in a row", sentAt: new Date().toISOString() }); return }
    }
    done++
    await sleep(GAP_MS)
  }
  await save()
  if (done >= to.length) { await finish(userId, id, row.c.subject, sent, skipped, failed, ` from ${s.fromAddress}`); return }
  // The hour or the day is full: carry on when it frees up.
  const next = allowance(m.provider, window, Date.now()).nextAt ?? Date.now() + 3_600_000
  await updateCampaign(id, { pausedUntil: new Date(next).toISOString() })
}

/**
 * Picks up any send that stopped (deploy or restart) more than 5 minutes ago, and mailbox sends
 * whose pause is over. Called by the daily email cron and every 10 minutes by /api/cron/due.
 */
export async function resumeStuckSends(): Promise<number> {
  const rows = await db.mockActivity.findMany({ where: { type: "email_campaign", metadata: { path: ["status"], equals: "sending" } }, select: { id: true, userId: true, metadata: true }, take: 100 })
  const now = Date.now()
  const due = rows.filter((r) => {
    const m = r.metadata as { touchedAt?: string; pausedUntil?: string } | null
    if (m?.pausedUntil) return Date.parse(m.pausedUntil) <= now
    return now - Date.parse(m?.touchedAt ?? "0") > 5 * 60_000
  })
  for (const r of due) void runSend(r.userId, r.id)
  return due.length
}

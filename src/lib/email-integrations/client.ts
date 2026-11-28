// Talks to Mailchimp (OAuth 2) and Klaviyo (the owner's private API key) for the owner's own
// account: list their audiences, import subscribed people into the Alphaa list, and hand an
// approved email over as a DRAFT campaign in their tool. Scheduling happens only when the owner
// picks a time (op "schedule"); nothing here sends on its own.
import { dec } from "@/lib/social/store"
import { db } from "@/lib/db"
import { realEmail } from "@/lib/sites"
import { getAgentSettings } from "@/lib/agent/settings"
import { logActivity } from "@/lib/activity"
import { render, type Sender } from "@/lib/email-campaigns/render"
import { addContacts, getCampaign, updateCampaign, MAX_CONTACTS } from "@/lib/email-campaigns/store"
import {
  KLAVIYO_KEY_RE, MERGE, PROVIDER_NAME, klaviyoAssignTemplateBody, klaviyoCampaignBody, klaviyoEditUrl, klaviyoError, klaviyoHeaders, klaviyoScheduleBody,
  klaviyoSendJobBody, klaviyoTemplateBody, mailchimpCampaignBody, mailchimpContentBody, mailchimpEditUrl, mailchimpError, mailchimpScheduleBody, mailchimpTokenBody,
  parseKlaviyoAccount, parseKlaviyoCampaign, parseKlaviyoLists, parseKlaviyoProfiles, parseMailchimpLists, parseMailchimpMembers, parseMailchimpMetadata, quarterHour,
  scheduleProblem, type Provider, type PushInput, type RemoteList,
} from "./payloads"
import { getIntegration, redirectUri, saveIntegration, type EmailIntegration } from "./store"

type R<T> = { ok: true } & T | { ok: false; error: string }
const KLAVIYO = "https://a.klaviyo.com/api"
const TIMEOUT = 20_000

async function call(url: string, init: RequestInit): Promise<{ status: number; json: unknown }> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), redirect: "error" })
  const text = await res.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  return { status: res.status, json }
}

const mcHeaders = (i: EmailIntegration) => ({ Authorization: `Bearer ${dec(i.tokenEnc)}`, "content-type": "application/json" })
const kvHeaders = (i: EmailIntegration) => klaviyoHeaders(dec(i.tokenEnc))

async function markBroken(userId: string, p: Provider, error: string) {
  await saveIntegration(userId, p, { status: "broken", error }).catch(() => null)
}

// ── Connecting ────────────────────────────────────────────────────────────────

export async function connectMailchimp(userId: string, code: string): Promise<R<{ account: string }>> {
  const id = process.env.MAILCHIMP_CLIENT_ID, secret = process.env.MAILCHIMP_CLIENT_SECRET
  if (!id || !secret) return { ok: false, error: "Mailchimp isn’t open yet." }
  const tok = await call("https://login.mailchimp.com/oauth2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: mailchimpTokenBody({ clientId: id, clientSecret: secret, redirectUri: redirectUri("mailchimp"), code }) })
  const token = (tok.json as { access_token?: string } | null)?.access_token
  if (tok.status !== 200 || !token) return { ok: false, error: "Mailchimp didn’t accept the connection. Try again." }
  const meta = await call("https://login.mailchimp.com/oauth2/metadata", { headers: { Authorization: `OAuth ${token}` } })
  const m = parseMailchimpMetadata(meta.json)
  if (!m) return { ok: false, error: "I couldn’t read your Mailchimp account. Try again." }
  await saveIntegration(userId, "mailchimp", { token, apiBase: m.apiBase, dc: m.dc, account: m.account, email: m.email, connectedAt: new Date().toISOString(), list: null })
  return { ok: true, account: m.account }
}

export async function connectKlaviyo(userId: string, rawKey: string): Promise<R<{ account: string }>> {
  const key = rawKey.trim()
  if (!KLAVIYO_KEY_RE.test(key)) return { ok: false, error: "That doesn’t look like a Klaviyo private API key. It starts with pk_." }
  const r = await call(`${KLAVIYO}/accounts/`, { headers: klaviyoHeaders(key) })
  if (r.status === 401 || r.status === 403) return { ok: false, error: "Klaviyo didn’t accept that key. Check it has Accounts, Lists, Profiles, Campaigns and Templates access." }
  const a = parseKlaviyoAccount(r.json)
  if (r.status !== 200 || !a) return { ok: false, error: "I couldn’t reach Klaviyo. Try again in a minute." }
  await saveIntegration(userId, "klaviyo", { token: key, account: a.account, fromEmail: a.fromEmail, fromName: a.fromName, connectedAt: new Date().toISOString(), list: null })
  return { ok: true, account: a.account }
}

// ── Lists ─────────────────────────────────────────────────────────────────────

export async function remoteLists(userId: string, p: Provider): Promise<R<{ lists: RemoteList[] }>> {
  const i = await getIntegration(userId, p)
  if (!i) return { ok: false, error: `Connect ${PROVIDER_NAME[p]} first.` }
  if (p === "mailchimp") {
    const r = await call(`${i.apiBase}/lists?count=100&fields=lists.id,lists.name,lists.stats.member_count`, { headers: mcHeaders(i) })
    if (r.status === 401) { await markBroken(userId, p, "Login expired"); return { ok: false, error: "Mailchimp logged me out. Connect it again." } }
    if (r.status !== 200) return { ok: false, error: mailchimpError(r.json) }
    return { ok: true, lists: parseMailchimpLists(r.json) }
  }
  const lists: RemoteList[] = []
  let url: string | null = `${KLAVIYO}/lists/?fields[list]=name`
  for (let page = 0; url && page < 5; page++) {
    const r = await call(url, { headers: kvHeaders(i) })
    if (r.status === 401 || r.status === 403) { await markBroken(userId, p, "Key refused"); return { ok: false, error: "Klaviyo refused my key. Add it again." } }
    if (r.status !== 200) return { ok: false, error: klaviyoError(r.json) }
    const got = parseKlaviyoLists(r.json)
    lists.push(...got.lists)
    url = got.next
  }
  return { ok: true, lists }
}

export async function pickList(userId: string, p: Provider, listId: string): Promise<R<{ list: RemoteList }>> {
  const got = await remoteLists(userId, p)
  if (!got.ok) return got
  const list = got.lists.find((l) => l.id === listId)
  if (!list) return { ok: false, error: "I can’t find that list any more." }
  await saveIntegration(userId, p, { list })
  return { ok: true, list }
}

// ── Import into the Alphaa list ───────────────────────────────────────────────

const IMPORT_MAX = MAX_CONTACTS + 500

export async function importList(userId: string, p: Provider): Promise<R<{ added: number; already: number; optedOut: number; overCap: number; skipped: number; total: number; listName: string }>> {
  const i = await getIntegration(userId, p)
  if (!i?.list) return { ok: false, error: "Pick which list to use first." }
  const at = new Date().toISOString()
  const contacts: import("@/lib/email-campaigns/store").Contact[] = []
  let skipped = 0
  if (p === "mailchimp") {
    for (let offset = 0; offset < IMPORT_MAX; offset += 1000) {
      const r = await call(`${i.apiBase}/lists/${encodeURIComponent(i.list.id)}/members?status=subscribed&count=1000&offset=${offset}&fields=members.email_address,members.status,members.full_name,members.merge_fields,total_items`, { headers: mcHeaders(i) })
      if (r.status !== 200) return { ok: false, error: r.status === 401 ? "Mailchimp logged me out. Connect it again." : mailchimpError(r.json) }
      const got = parseMailchimpMembers(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      if (got.contacts.length + got.skipped < 1000) break
    }
  } else {
    let url: string | null = `${KLAVIYO}/lists/${encodeURIComponent(i.list.id)}/profiles/?fields[profile]=email,first_name,last_name,subscriptions&additional-fields[profile]=subscriptions&page[size]=100`
    for (let page = 0; url && contacts.length + skipped < IMPORT_MAX && page < 40; page++) {
      const r = await call(url, { headers: kvHeaders(i) })
      if (r.status !== 200) return { ok: false, error: r.status === 401 || r.status === 403 ? "Klaviyo refused my key. Add it again." : klaviyoError(r.json) }
      const got = parseKlaviyoProfiles(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      url = got.next
    }
  }
  const consent = `Imported from my ${PROVIDER_NAME[p]} list “${i.list.name}”: only people subscribed to email there. ${PROVIDER_NAME[p]} keeps their sign up record.`
  const r = await addContacts(userId, contacts, `${p}:${i.list.id}`, consent)
  await saveIntegration(userId, p, { lastImport: { at, added: r.added, skipped, listId: i.list.id } })
  return { ok: true, ...r, skipped, listName: i.list.name }
}

// ── Hand an approved email to their tool ──────────────────────────────────────

async function senderFor(userId: string): Promise<(Sender & { replyEmail: string }) | null> {
  const [user, s] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessName: true, fullName: true, email: true, city: true } }),
    getAgentSettings(userId),
  ])
  const address = s.emailOutreach?.address?.trim()
  if (!user || !address) return null
  const biz = user.businessName?.trim() || user.fullName?.trim() || "Your local business"
  const replyEmail = s.emailOutreach?.sender?.replyTo || realEmail(user.email)
  return { biz, signOff: user.fullName?.trim() ? `${user.fullName.trim()}\n${biz}` : biz, replyTo: replyEmail, replyEmail, address, city: user.city }
}

/** The email as their platform needs it: their merge tags for first name + unsubscribe. */
export function pushInput(c: Parameters<typeof render>[0], s: Sender & { replyEmail: string }, p: Provider, listId: string, fromEmail?: string | null): PushInput {
  const { html, text } = render(c, s, {}, MERGE[p].unsub, { mergeHi: MERGE[p].hi })
  return { subject: c.subject, preview: c.preview, title: `${c.subject} (from Alphaa)`, fromName: s.biz, fromEmail: fromEmail ?? undefined, replyTo: s.replyEmail, html, text, listId }
}

export async function pushCampaign(userId: string, p: Provider, campaignId: string, when?: string): Promise<R<{ url: string | null; scheduledFor?: string; listName: string }>> {
  const [i, row, s] = await Promise.all([getIntegration(userId, p), getCampaign(userId, campaignId), senderFor(userId)])
  if (!i) return { ok: false, error: `Connect ${PROVIDER_NAME[p]} first.` }
  if (!i.list) return { ok: false, error: "Pick which list it goes to first." }
  if (!row || row.c.status !== "draft") return { ok: false, error: "That email isn’t a draft any more." }
  if (!s) return { ok: false, error: "I need your business mailing address first. The law requires it on every marketing email." }
  if (when) { const bad = scheduleProblem(when); if (bad) return { ok: false, error: bad } }
  if (p === "klaviyo" && !i.fromEmail) return { ok: false, error: "Klaviyo has no default sender address. Add one in Klaviyo (Settings, then Email), then try again." }
  const input = pushInput(row.c, s, p, i.list.id, i.fromEmail)
  let remoteId: string, url: string | null
  if (p === "mailchimp") {
    const made = await call(`${i.apiBase}/campaigns`, { method: "POST", headers: mcHeaders(i), body: JSON.stringify(mailchimpCampaignBody(input)) })
    const mid = (made.json as { id?: string; web_id?: number } | null)
    if (made.status !== 200 || !mid?.id) return { ok: false, error: `Mailchimp didn’t take it: ${mailchimpError(made.json)}` }
    remoteId = mid.id
    url = mailchimpEditUrl(i.dc ?? "", mid.web_id)
    const content = await call(`${i.apiBase}/campaigns/${encodeURIComponent(remoteId)}/content`, { method: "PUT", headers: mcHeaders(i), body: JSON.stringify(mailchimpContentBody(input)) })
    if (content.status !== 200) return { ok: false, error: `Mailchimp didn’t take the email body: ${mailchimpError(content.json)}` }
  } else {
    const tpl = await call(`${KLAVIYO}/templates/`, { method: "POST", headers: kvHeaders(i), body: JSON.stringify(klaviyoTemplateBody(input)) })
    const tplId = (tpl.json as { data?: { id?: string } } | null)?.data?.id
    if (tpl.status !== 201 || !tplId) return { ok: false, error: `Klaviyo didn’t take the email: ${klaviyoError(tpl.json)}` }
    const made = await call(`${KLAVIYO}/campaigns/`, { method: "POST", headers: kvHeaders(i), body: JSON.stringify(klaviyoCampaignBody(input)) })
    const kc = parseKlaviyoCampaign(made.json)
    if (made.status !== 201 || !kc) return { ok: false, error: `Klaviyo didn’t take it: ${klaviyoError(made.json)}` }
    remoteId = kc.id
    url = klaviyoEditUrl(kc.id)
    if (kc.messageId) {
      const as = await call(`${KLAVIYO}/campaign-message-assign-template/`, { method: "POST", headers: kvHeaders(i), body: JSON.stringify(klaviyoAssignTemplateBody(kc.messageId, tplId)) })
      if (as.status >= 300) return { ok: false, error: `Klaviyo didn’t attach the email body: ${klaviyoError(as.json)}` }
    }
  }
  const at = new Date().toISOString()
  await updateCampaign(campaignId, { status: "sent", startedAt: at, via: { provider: p, remoteId, listName: i.list.name, at, url } })
  await logActivity(userId, "email_campaign_handoff", `Put “${row.c.subject}” in your ${PROVIDER_NAME[p]} as a draft for “${i.list.name}”`, "", { campaignId, provider: p })
  if (when) {
    const sch = await scheduleCampaign(userId, p, campaignId, when)
    if (!sch.ok) return { ok: false, error: `It’s in ${PROVIDER_NAME[p]} as a draft, but scheduling didn’t work: ${sch.error}` }
    return { ok: true, url, scheduledFor: sch.scheduledFor, listName: i.list.name }
  }
  return { ok: true, url, listName: i.list.name }
}

/** The owner picked a time: their platform sends it then. */
export async function scheduleCampaign(userId: string, p: Provider, campaignId: string, when: string): Promise<R<{ scheduledFor: string }>> {
  const bad = scheduleProblem(when)
  if (bad) return { ok: false, error: bad }
  const [i, row] = await Promise.all([getIntegration(userId, p), getCampaign(userId, campaignId)])
  if (!i || !row?.c.via || row.c.via.provider !== p) return { ok: false, error: `Put it in ${PROVIDER_NAME[p]} first.` }
  if (row.c.via.scheduledFor) return { ok: false, error: `It’s already scheduled. Change it in ${PROVIDER_NAME[p]}.` }
  const id = row.c.via.remoteId
  let scheduledFor: string
  if (p === "mailchimp") {
    scheduledFor = quarterHour(when)
    const r = await call(`${i.apiBase}/campaigns/${encodeURIComponent(id)}/actions/schedule`, { method: "POST", headers: mcHeaders(i), body: JSON.stringify(mailchimpScheduleBody(when)) })
    if (r.status !== 204 && r.status !== 200) return { ok: false, error: mailchimpError(r.json) }
  } else {
    scheduledFor = new Date(when).toISOString()
    const patch = await call(`${KLAVIYO}/campaigns/${encodeURIComponent(id)}/`, { method: "PATCH", headers: kvHeaders(i), body: JSON.stringify(klaviyoScheduleBody(id, when)) })
    if (patch.status !== 200) return { ok: false, error: klaviyoError(patch.json) }
    const job = await call(`${KLAVIYO}/campaign-send-jobs/`, { method: "POST", headers: kvHeaders(i), body: JSON.stringify(klaviyoSendJobBody(id)) })
    if (job.status >= 300) return { ok: false, error: klaviyoError(job.json) }
  }
  await updateCampaign(campaignId, { via: { ...row.c.via, scheduledFor }, sentAt: scheduledFor })
  await logActivity(userId, "email_campaign_scheduled", `Scheduled “${row.c.subject}” in ${PROVIDER_NAME[p]}`, "", { campaignId, provider: p, scheduledFor })
  return { ok: true, scheduledFor }
}

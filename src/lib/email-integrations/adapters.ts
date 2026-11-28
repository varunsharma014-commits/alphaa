// One adapter per email platform, all with the same shape (lib/email-integrations/client.ts drives them).
// Every call acts inside the owner's own account. Nothing here sends: `draft` makes a DRAFT campaign and
// `schedule` only runs when the owner picked a time.
import type { Contact } from "@/lib/email-campaigns/store"
import {
  KLAVIYO_KEY_RE, klaviyoAssignTemplateBody, klaviyoCampaignBody, klaviyoEditUrl, klaviyoError, klaviyoHeaders, klaviyoScheduleBody, klaviyoSendJobBody, klaviyoTemplateBody,
  mailchimpAuthUrl, mailchimpCampaignBody, mailchimpContentBody, mailchimpEditUrl, mailchimpError, mailchimpScheduleBody, mailchimpTokenBody, parseKlaviyoAccount,
  parseKlaviyoCampaign, parseKlaviyoLists, parseKlaviyoProfiles, parseMailchimpLists, parseMailchimpMembers, parseMailchimpMetadata, quarterHour,
} from "./payloads"
import * as CC from "./platforms/constantcontact"
import * as BR from "./platforms/brevo"
import * as ML from "./platforms/mailerlite"
import * as AC from "./platforms/activecampaign"
import * as KT from "./platforms/kit"
import type { EmailIntegration } from "./store"
import { redirectUri } from "./store"
import type { Provider, PushInput, RemoteList, RemoteSender } from "./types"

export type Fail = { ok: false; error: string; auth?: boolean }
export type R<T> = ({ ok: true } & T) | Fail
/** What a connect saves on the integration row (token is encrypted by the store). */
export type ConnectPatch = Partial<Omit<EmailIntegration, "id" | "provider" | "tokenEnc" | "refreshEnc">> & { token: string; refresh?: string | null; account: string }
export type Ctx = { i: EmailIntegration; token: string }

export interface Adapter {
  connectKey?(key: string, url?: string): Promise<R<{ patch: ConnectPatch }>>
  authUrl?(state: string): string | null
  exchange?(code: string): Promise<R<{ patch: ConnectPatch }>>
  refresh?(i: EmailIntegration, refreshToken: string): Promise<R<{ patch: Partial<ConnectPatch> & { token: string } }>>
  lists(c: Ctx): Promise<R<{ lists: RemoteList[] }>>
  members(c: Ctx, listId: string, max: number, at: string): Promise<R<{ contacts: Contact[]; skipped: number }>>
  senders?(c: Ctx): Promise<R<{ senders: RemoteSender[] }>>
  draft(c: Ctx, p: PushInput): Promise<R<{ remoteId: string; url: string | null }>>
  schedule(c: Ctx, remoteId: string, iso: string): Promise<R<{ scheduledFor: string }>>
}

const TIMEOUT = 20_000
type Res = { status: number; json: unknown }
async function call(url: string, init: RequestInit = {}): Promise<Res> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT), redirect: "error" })
  const text = await res.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  return { status: res.status, json }
}
const ok = (s: number) => s >= 200 && s < 300
const fail = (error: string, auth = false): Fail => ({ ok: false, error, auth })
const authFail = (name: string) => fail(`${name} refused my access. Connect it again.`, true)
const isAuth = (s: number) => s === 401 || s === 403
const json = (o: unknown) => JSON.stringify(o)

// ── Mailchimp (OAuth 2, Marketing API 3.0) ──────────────────────────────────────
const mcH = (t: string) => ({ Authorization: `Bearer ${t}`, "content-type": "application/json" })
const mailchimp: Adapter = {
  authUrl: (state) => (process.env.MAILCHIMP_CLIENT_ID ? mailchimpAuthUrl(process.env.MAILCHIMP_CLIENT_ID, redirectUri("mailchimp"), state) : null),
  async exchange(code) {
    const id = process.env.MAILCHIMP_CLIENT_ID, secret = process.env.MAILCHIMP_CLIENT_SECRET
    if (!id || !secret) return fail("Mailchimp isn’t open yet.")
    const tok = await call("https://login.mailchimp.com/oauth2/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: mailchimpTokenBody({ clientId: id, clientSecret: secret, redirectUri: redirectUri("mailchimp"), code }) })
    const token = (tok.json as { access_token?: string } | null)?.access_token
    if (tok.status !== 200 || !token) return fail("Mailchimp didn’t accept the connection. Try again.")
    const meta = await call("https://login.mailchimp.com/oauth2/metadata", { headers: { Authorization: `OAuth ${token}` } })
    const m = parseMailchimpMetadata(meta.json)
    if (!m) return fail("I couldn’t read your Mailchimp account. Try again.")
    return { ok: true, patch: { token, apiBase: m.apiBase, dc: m.dc, account: m.account, email: m.email } }
  },
  async lists({ i, token }) {
    const r = await call(`${i.apiBase}/lists?count=100&fields=lists.id,lists.name,lists.stats.member_count`, { headers: mcH(token) })
    if (r.status === 401) return authFail("Mailchimp")
    return r.status === 200 ? { ok: true, lists: parseMailchimpLists(r.json) } : fail(mailchimpError(r.json))
  },
  async members({ i, token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    for (let offset = 0; offset < max; offset += 1000) {
      const r = await call(`${i.apiBase}/lists/${encodeURIComponent(listId)}/members?status=subscribed&count=1000&offset=${offset}&fields=members.email_address,members.status,members.full_name,members.merge_fields,total_items`, { headers: mcH(token) })
      if (r.status === 401) return authFail("Mailchimp")
      if (r.status !== 200) return fail(mailchimpError(r.json))
      const got = parseMailchimpMembers(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      if (got.contacts.length + got.skipped < 1000) break
    }
    return { ok: true, contacts, skipped }
  },
  async draft({ i, token }, p) {
    const made = await call(`${i.apiBase}/campaigns`, { method: "POST", headers: mcH(token), body: json(mailchimpCampaignBody(p)) })
    const mid = made.json as { id?: string; web_id?: number } | null
    if (made.status !== 200 || !mid?.id) return fail(`Mailchimp didn’t take it: ${mailchimpError(made.json)}`, made.status === 401)
    const content = await call(`${i.apiBase}/campaigns/${encodeURIComponent(mid.id)}/content`, { method: "PUT", headers: mcH(token), body: json(mailchimpContentBody(p)) })
    if (content.status !== 200) return fail(`Mailchimp didn’t take the email body: ${mailchimpError(content.json)}`)
    return { ok: true, remoteId: mid.id, url: mailchimpEditUrl(i.dc ?? "", mid.web_id) }
  },
  async schedule({ i, token }, id, iso) {
    const r = await call(`${i.apiBase}/campaigns/${encodeURIComponent(id)}/actions/schedule`, { method: "POST", headers: mcH(token), body: json(mailchimpScheduleBody(iso)) })
    return r.status === 204 || r.status === 200 ? { ok: true, scheduledFor: quarterHour(iso) } : fail(mailchimpError(r.json))
  },
}

// ── Klaviyo (private API key, JSON:API) ───────────────────────────────────────
const KV = "https://a.klaviyo.com/api"
const klaviyo: Adapter = {
  async connectKey(raw) {
    const key = raw.trim()
    if (!KLAVIYO_KEY_RE.test(key)) return fail("That doesn’t look like a Klaviyo private API key. It starts with pk_.")
    const r = await call(`${KV}/accounts/`, { headers: klaviyoHeaders(key) })
    if (isAuth(r.status)) return fail("Klaviyo didn’t accept that key. Check it has Accounts, Lists, Profiles, Campaigns and Templates access.")
    const a = parseKlaviyoAccount(r.json)
    if (r.status !== 200 || !a) return fail("I couldn’t reach Klaviyo. Try again in a minute.")
    return { ok: true, patch: { token: key, account: a.account, fromEmail: a.fromEmail, fromName: a.fromName } }
  },
  async lists({ token }) {
    const lists: RemoteList[] = []
    let url: string | null = `${KV}/lists/?fields[list]=name`
    for (let page = 0; url && page < 5; page++) {
      const r = await call(url, { headers: klaviyoHeaders(token) })
      if (isAuth(r.status)) return authFail("Klaviyo")
      if (r.status !== 200) return fail(klaviyoError(r.json))
      const got = parseKlaviyoLists(r.json)
      lists.push(...got.lists)
      url = got.next
    }
    return { ok: true, lists }
  },
  async members({ token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    let url: string | null = `${KV}/lists/${encodeURIComponent(listId)}/profiles/?fields[profile]=email,first_name,last_name,subscriptions&additional-fields[profile]=subscriptions&page[size]=100`
    for (let page = 0; url && contacts.length + skipped < max && page < 40; page++) {
      const r = await call(url, { headers: klaviyoHeaders(token) })
      if (isAuth(r.status)) return authFail("Klaviyo")
      if (r.status !== 200) return fail(klaviyoError(r.json))
      const got = parseKlaviyoProfiles(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      url = got.next
    }
    return { ok: true, contacts, skipped }
  },
  async draft({ i, token }, p) {
    if (!i.fromEmail) return fail("Klaviyo has no default sender address. Add one in Klaviyo (Settings, then Email), then try again.")
    const h = klaviyoHeaders(token)
    const tpl = await call(`${KV}/templates/`, { method: "POST", headers: h, body: json(klaviyoTemplateBody(p)) })
    const tplId = (tpl.json as { data?: { id?: string } } | null)?.data?.id
    if (tpl.status !== 201 || !tplId) return fail(`Klaviyo didn’t take the email: ${klaviyoError(tpl.json)}`, isAuth(tpl.status))
    const made = await call(`${KV}/campaigns/`, { method: "POST", headers: h, body: json(klaviyoCampaignBody(p)) })
    const kc = parseKlaviyoCampaign(made.json)
    if (made.status !== 201 || !kc) return fail(`Klaviyo didn’t take it: ${klaviyoError(made.json)}`)
    if (kc.messageId) {
      const as = await call(`${KV}/campaign-message-assign-template/`, { method: "POST", headers: h, body: json(klaviyoAssignTemplateBody(kc.messageId, tplId)) })
      if (as.status >= 300) return fail(`Klaviyo didn’t attach the email body: ${klaviyoError(as.json)}`)
    }
    return { ok: true, remoteId: kc.id, url: klaviyoEditUrl(kc.id) }
  },
  async schedule({ token }, id, iso) {
    const h = klaviyoHeaders(token)
    const patch = await call(`${KV}/campaigns/${encodeURIComponent(id)}/`, { method: "PATCH", headers: h, body: json(klaviyoScheduleBody(id, iso)) })
    if (patch.status !== 200) return fail(klaviyoError(patch.json))
    const job = await call(`${KV}/campaign-send-jobs/`, { method: "POST", headers: h, body: json(klaviyoSendJobBody(id)) })
    return job.status < 300 ? { ok: true, scheduledFor: new Date(iso).toISOString() } : fail(klaviyoError(job.json))
  },
}

// ── Constant Contact (OAuth 2, v3) ─────────────────────────────────────────────
const ccH = (t: string) => ({ Authorization: `Bearer ${t}`, accept: "application/json", "content-type": "application/json" })
const ccCreds = () => (process.env.CONSTANT_CONTACT_CLIENT_ID && process.env.CONSTANT_CONTACT_CLIENT_SECRET ? { clientId: process.env.CONSTANT_CONTACT_CLIENT_ID, clientSecret: process.env.CONSTANT_CONTACT_CLIENT_SECRET } : null)
async function ccSenders(token: string): Promise<R<{ senders: RemoteSender[] }>> {
  const r = await call(`${CC.CC_API}/account/emails?confirm_status=CONFIRMED`, { headers: ccH(token) })
  if (isAuth(r.status)) return authFail("Constant Contact")
  return r.status === 200 ? { ok: true, senders: CC.parseCcSenders(r.json) } : fail(CC.ccError(r.json))
}
const constantcontact: Adapter = {
  authUrl: (state) => { const c = ccCreds(); return c ? CC.ccAuthUrl(c.clientId, redirectUri("constantcontact"), state) : null },
  async exchange(code) {
    const c = ccCreds()
    if (!c) return fail("Constant Contact isn’t open yet.")
    const req = CC.ccTokenRequest({ ...c, code, redirectUri: redirectUri("constantcontact") })
    const tok = await call(`${CC.CC_AUTH}/token`, { method: "POST", headers: req.headers, body: req.body })
    const t = CC.parseTokens(tok.json)
    if (tok.status !== 200 || !t) return fail("Constant Contact didn’t accept the connection. Try again.")
    const acc = await call(`${CC.CC_API}/account/summary`, { headers: ccH(t.access) })
    const a = CC.parseCcAccount(acc.json)
    if (acc.status !== 200 || !a) return fail("I couldn’t read your Constant Contact account. Try again.")
    const s = await ccSenders(t.access)
    const first = s.ok ? s.senders[0] : undefined
    return { ok: true, patch: { token: t.access, refresh: t.refresh, expiresAt: t.expiresAt, scopes: t.scopes, account: a.account, email: a.email, fromEmail: first?.email ?? null, senderId: first?.id ?? null } }
  },
  async refresh(_i, refreshToken) {
    const c = ccCreds()
    if (!c) return fail("Constant Contact isn’t open yet.")
    const req = CC.ccTokenRequest({ ...c, refreshToken })
    const tok = await call(`${CC.CC_AUTH}/token`, { method: "POST", headers: req.headers, body: req.body })
    const t = CC.parseTokens(tok.json)
    if (tok.status !== 200 || !t) return fail("Constant Contact logged me out. Connect it again.", tok.status === 400 || tok.status === 401)
    return { ok: true, patch: { token: t.access, refresh: t.refresh, expiresAt: t.expiresAt } }
  },
  async lists({ token }) {
    const lists: RemoteList[] = []
    let url: string | null = `${CC.CC_API}/contact_lists?limit=1000&include_membership_count=active&status=active`
    for (let page = 0; url && page < 5; page++) {
      const r = await call(url, { headers: ccH(token) })
      if (isAuth(r.status)) return authFail("Constant Contact")
      if (r.status !== 200) return fail(CC.ccError(r.json))
      const got = CC.parseCcLists(r.json)
      lists.push(...got.lists)
      url = got.next
    }
    return { ok: true, lists }
  },
  async members({ token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    let url: string | null = `${CC.CC_API}/contacts?lists=${encodeURIComponent(listId)}&status=active&limit=500`
    for (let page = 0; url && contacts.length + skipped < max && page < 10; page++) {
      const r = await call(url, { headers: ccH(token) })
      if (isAuth(r.status)) return authFail("Constant Contact")
      if (r.status !== 200) return fail(CC.ccError(r.json))
      const got = CC.parseCcContacts(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      url = got.next
    }
    return { ok: true, contacts, skipped }
  },
  senders: ({ token }) => ccSenders(token),
  async draft({ token }, p) {
    if (!p.fromEmail) return fail("Pick which confirmed address it comes from first.")
    const made = await call(`${CC.CC_API}/emails`, { method: "POST", headers: ccH(token), body: json(CC.ccCampaignBody(p)) })
    const c = CC.parseCcCampaign(made.json)
    if (!ok(made.status) || !c) return fail(`Constant Contact didn’t take it: ${CC.ccError(made.json)}`, isAuth(made.status))
    const put = await call(`${CC.CC_API}/emails/activities/${encodeURIComponent(c.activityId)}`, { method: "PUT", headers: ccH(token), body: json(CC.ccActivityUpdateBody(p)) })
    if (!ok(put.status)) return fail(`Constant Contact made the draft but didn’t take the list: ${CC.ccError(put.json)}`)
    // The activity id is what gets scheduled.
    return { ok: true, remoteId: c.activityId, url: CC.CC_EDIT_URL }
  },
  async schedule({ token }, activityId, iso) {
    const r = await call(`${CC.CC_API}/emails/activities/${encodeURIComponent(activityId)}/schedules`, { method: "POST", headers: ccH(token), body: json(CC.ccScheduleBody(iso)) })
    return ok(r.status) ? { ok: true, scheduledFor: new Date(iso).toISOString() } : fail(CC.ccError(r.json))
  },
}

// ── Brevo (API key) ────────────────────────────────────────────────────────────
const brevo: Adapter = {
  async connectKey(raw) {
    const key = raw.trim()
    if (!BR.BREVO_KEY_RE.test(key)) return fail("That doesn’t look like a Brevo API key. It starts with xkeysib-.")
    const r = await call(`${BR.BREVO_API}/account`, { headers: BR.brevoHeaders(key) })
    if (isAuth(r.status) || (r.json as { code?: string } | null)?.code === "unauthorized") return fail("Brevo didn’t accept that key. Make a new one under SMTP & API, then API keys.")
    const a = BR.parseBrevoAccount(r.json)
    if (r.status !== 200 || !a) return fail("I couldn’t reach Brevo. Try again in a minute.")
    const s = await call(`${BR.BREVO_API}/senders`, { headers: BR.brevoHeaders(key) })
    const first = s.status === 200 ? BR.parseBrevoSenders(s.json)[0] : undefined
    return { ok: true, patch: { token: key, account: a.account, email: a.email, fromEmail: first?.email ?? null, fromName: first?.name ?? null, senderId: first?.id ?? null } }
  },
  async lists({ token }) {
    const lists: RemoteList[] = []
    for (let offset = 0, page = 0; page < 10; page++, offset += BR.BREVO_PAGE) {
      const r = await call(`${BR.BREVO_API}/contacts/lists?limit=${BR.BREVO_PAGE}&offset=${offset}&sort=desc`, { headers: BR.brevoHeaders(token) })
      if (isAuth(r.status)) return authFail("Brevo")
      if (r.status !== 200) return fail(BR.brevoError(r.json))
      const got = BR.parseBrevoLists(r.json)
      lists.push(...got.lists)
      if (got.lists.length < BR.BREVO_PAGE || lists.length >= got.total) break
    }
    return { ok: true, lists }
  },
  async members({ token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    for (let offset = 0; offset < max; offset += BR.BREVO_CONTACT_PAGE) {
      const r = await call(`${BR.BREVO_API}/contacts/lists/${encodeURIComponent(listId)}/contacts?limit=${BR.BREVO_CONTACT_PAGE}&offset=${offset}`, { headers: BR.brevoHeaders(token) })
      if (isAuth(r.status)) return authFail("Brevo")
      if (r.status !== 200) return fail(BR.brevoError(r.json))
      const got = BR.parseBrevoContacts(r.json, listId, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      if (got.contacts.length + got.skipped < BR.BREVO_CONTACT_PAGE) break
    }
    return { ok: true, contacts, skipped }
  },
  async senders({ token }) {
    const r = await call(`${BR.BREVO_API}/senders`, { headers: BR.brevoHeaders(token) })
    if (isAuth(r.status)) return authFail("Brevo")
    return r.status === 200 ? { ok: true, senders: BR.parseBrevoSenders(r.json) } : fail(BR.brevoError(r.json))
  },
  async draft({ token }, p) {
    if (!p.senderId) return fail("Pick which Brevo sender it comes from first.")
    const r = await call(`${BR.BREVO_API}/emailCampaigns`, { method: "POST", headers: BR.brevoHeaders(token), body: json(BR.brevoCampaignBody(p)) })
    const id = (r.json as { id?: number } | null)?.id
    if (!ok(r.status) || id == null) return fail(`Brevo didn’t take it: ${BR.brevoError(r.json)}`, isAuth(r.status))
    return { ok: true, remoteId: String(id), url: BR.BREVO_EDIT_URL }
  },
  async schedule({ token }, id, iso) {
    const r = await call(`${BR.BREVO_API}/emailCampaigns/${encodeURIComponent(id)}`, { method: "PUT", headers: BR.brevoHeaders(token), body: json(BR.brevoScheduleBody(iso)) })
    return ok(r.status) ? { ok: true, scheduledFor: new Date(iso).toISOString() } : fail(BR.brevoError(r.json))
  },
}

// ── MailerLite (API key, new API) ───────────────────────────────────────────────
const mailerlite: Adapter = {
  async connectKey(raw) {
    const key = raw.trim()
    if (!ML.ML_KEY_RE.test(key)) return fail("That doesn’t look like a MailerLite API token. Make one under Integrations, then API.")
    // MailerLite has no account endpoint: reading one group proves the key works.
    const r = await call(`${ML.ML_API}/groups?limit=1`, { headers: ML.mlHeaders(key) })
    if (isAuth(r.status)) return fail("MailerLite didn’t accept that token. Make a new one under Integrations, then API.")
    if (r.status !== 200) return fail("I couldn’t reach MailerLite. Try again in a minute.")
    return { ok: true, patch: { token: key, account: "MailerLite" } }
  },
  async lists({ token }) {
    const lists: RemoteList[] = []
    for (let page = 1; page <= 5; page++) {
      const r = await call(`${ML.ML_API}/groups?limit=100&page=${page}&sort=name`, { headers: ML.mlHeaders(token) })
      if (isAuth(r.status)) return authFail("MailerLite")
      if (r.status !== 200) return fail(ML.mlError(r.json))
      const got = ML.parseMlGroups(r.json)
      lists.push(...got.lists)
      if (page >= got.lastPage) break
    }
    return { ok: true, lists }
  },
  async members({ token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    let cursor: string | null = null
    for (let page = 0; page < 10 && contacts.length + skipped < max; page++) {
      const r = await call(`${ML.ML_API}/groups/${encodeURIComponent(listId)}/subscribers?filter[status]=active&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { headers: ML.mlHeaders(token) })
      if (isAuth(r.status)) return authFail("MailerLite")
      if (r.status !== 200) return fail(ML.mlError(r.json))
      const got = ML.parseMlSubscribers(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      cursor = got.next
      if (!cursor) break
    }
    return { ok: true, contacts, skipped }
  },
  async draft({ token }, p) {
    if (!p.fromEmail) return fail("Type the From address you verified in MailerLite first.")
    const r = await call(`${ML.ML_API}/campaigns`, { method: "POST", headers: ML.mlHeaders(token), body: json(ML.mlCampaignBody(p)) })
    const c = ML.parseMlCampaign(r.json)
    if (!ok(r.status) || !c) return fail(`MailerLite didn’t take it: ${ML.mlError(r.json)}`, isAuth(r.status))
    return { ok: true, remoteId: c.id, url: ML.ML_EDIT_URL }
  },
  async schedule({ token }, id, iso) {
    const z = await call(`${ML.ML_API}/timezones`, { headers: ML.mlHeaders(token) })
    const utc = z.status === 200 ? ML.mlUtcZone(z.json) : null
    if (utc == null) return fail("I couldn’t set the time zone in MailerLite. Schedule it there.")
    const r = await call(`${ML.ML_API}/campaigns/${encodeURIComponent(id)}/schedule`, { method: "POST", headers: ML.mlHeaders(token), body: json(ML.mlScheduleBody(iso, utc)) })
    return ok(r.status) ? { ok: true, scheduledFor: new Date(iso).toISOString().replace(/:\d{2}\.\d{3}Z$/, ":00.000Z") } : fail(ML.mlError(r.json))
  },
}

// ── ActiveCampaign (API URL + key, v3) ──────────────────────────────────────────
const acUrl = (i: EmailIntegration, path: string) => `${i.apiBase}${path}`
const activecampaign: Adapter = {
  async connectKey(raw, rawUrl) {
    const key = raw.trim()
    const base = acBaseOrNull(rawUrl)
    if (!base) return fail("That API URL doesn’t look like ActiveCampaign’s. It looks like https://youraccount.api-us1.com.")
    if (!AC.AC_KEY_RE.test(key)) return fail("That doesn’t look like an ActiveCampaign API key.")
    const r = await call(`${base}/api/3/users/me`, { headers: AC.acHeaders(key) })
    if (isAuth(r.status)) return fail("ActiveCampaign didn’t accept that key. Copy it again from Settings, then Developer.")
    const u = AC.parseAcUser(r.json)
    if (r.status !== 200 || !u) return fail("I couldn’t reach ActiveCampaign at that URL. Check it and try again.")
    return { ok: true, patch: { token: key, apiBase: base, account: AC.acAccountName(base), email: u.email, fromEmail: u.email } }
  },
  async lists({ i, token }) {
    const lists: RemoteList[] = []
    for (let offset = 0, page = 0; page < 10; page++, offset += AC.AC_PAGE) {
      const r = await call(acUrl(i, `/api/3/lists?limit=${AC.AC_PAGE}&offset=${offset}`), { headers: AC.acHeaders(token) })
      if (isAuth(r.status)) return authFail("ActiveCampaign")
      if (r.status !== 200) return fail(AC.acError(r.json))
      const got = AC.parseAcLists(r.json)
      lists.push(...got.lists)
      if (got.lists.length < AC.AC_PAGE || lists.length >= got.total) break
    }
    return { ok: true, lists }
  },
  async members({ i, token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    for (let offset = 0; offset < max; offset += AC.AC_PAGE) {
      const r = await call(acUrl(i, AC.acContactsPath(listId, offset)), { headers: AC.acHeaders(token) })
      if (isAuth(r.status)) return authFail("ActiveCampaign")
      if (r.status !== 200) return fail(AC.acError(r.json))
      const got = AC.parseAcContacts(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      if (got.contacts.length + got.skipped < AC.AC_PAGE) break
    }
    return { ok: true, contacts, skipped }
  },
  async draft({ i, token }, p) {
    const h = AC.acHeaders(token)
    const msg = await call(acUrl(i, "/api/3/messages"), { method: "POST", headers: h, body: json(AC.acMessageBody(p)) })
    const messageId = AC.parseAcId(msg.json, "message")
    if (!ok(msg.status) || !messageId) return fail(`ActiveCampaign didn’t take the email: ${AC.acError(msg.json)}`, isAuth(msg.status))
    const made = await call(acUrl(i, "/api/3/campaign"), { method: "POST", headers: h, body: json(AC.acCampaignBody(p)) })
    const campaignId = AC.parseAcId(made.json)
    if (!ok(made.status) || !campaignId) return fail(`ActiveCampaign didn’t make the campaign: ${AC.acError(made.json)}`)
    const edit = await call(acUrl(i, `/api/3/campaigns/${encodeURIComponent(campaignId)}/edit`), { method: "PUT", headers: h, body: json(AC.acEditBody(p)) })
    if (!ok(edit.status)) return fail(`ActiveCampaign didn’t take the list: ${AC.acError(edit.json)}`)
    const link = await call(acUrl(i, "/api/3/campaignMessages"), { method: "POST", headers: h, body: json(AC.acCampaignMessageBody(campaignId, messageId)) })
    if (!ok(link.status)) return fail(`ActiveCampaign didn’t attach the email: ${AC.acError(link.json)}`)
    return { ok: true, remoteId: campaignId, url: AC.acEditUrl(i.apiBase ?? "") }
  },
  async schedule({ i, token }, id, iso) {
    const h = AC.acHeaders(token)
    const edit = await call(acUrl(i, `/api/3/campaigns/${encodeURIComponent(id)}/edit`), { method: "PUT", headers: h, body: json(AC.acScheduleBody(iso)) })
    if (!ok(edit.status)) return fail(AC.acError(edit.json))
    const en = await call(acUrl(i, `/api/3/campaigns/${encodeURIComponent(id)}/enable`), { method: "PUT", headers: h })
    return ok(en.status) && AC.acEnabled(en.json) ? { ok: true, scheduledFor: new Date(iso).toISOString() } : fail((en.json as { message?: string } | null)?.message || "ActiveCampaign didn’t schedule it. Schedule it there.")
  },
}
const acBaseOrNull = (u?: string) => (u ? AC.acBase(u) : null)

// ── Kit (API v4 key) ───────────────────────────────────────────────────────────
const kit: Adapter = {
  async connectKey(raw) {
    const key = raw.trim()
    if (!KT.KIT_KEY_RE.test(key)) return fail("That doesn’t look like a Kit v4 API key.")
    const r = await call(`${KT.KIT_API}/account`, { headers: KT.kitHeaders(key) })
    if (isAuth(r.status)) return fail("Kit didn’t accept that key. Use a v4 key from Settings, then Developer.")
    const a = KT.parseKitAccount(r.json)
    if (r.status !== 200 || !a) return fail("I couldn’t reach Kit. Try again in a minute.")
    const first = a.senders[0]
    return { ok: true, patch: { token: key, account: a.account, email: a.email, fromEmail: first?.email ?? null, fromName: first?.name ?? null } }
  },
  async lists({ token }) {
    const lists: RemoteList[] = []
    let after: string | null = null
    for (let page = 0; page < 5; page++) {
      const r = await call(`${KT.KIT_API}/tags?include=subscriber_count&per_page=1000${after ? `&after=${encodeURIComponent(after)}` : ""}`, { headers: KT.kitHeaders(token) })
      if (isAuth(r.status)) return authFail("Kit")
      if (r.status !== 200) return fail(KT.kitError(r.json))
      const got = KT.parseKitTags(r.json)
      lists.push(...got.lists)
      after = got.next
      if (!after) break
    }
    return { ok: true, lists }
  },
  async members({ token }, listId, max, at) {
    const contacts: Contact[] = []
    let skipped = 0
    let after: string | null = null
    for (let page = 0; page < 10 && contacts.length + skipped < max; page++) {
      const r = await call(`${KT.KIT_API}/tags/${encodeURIComponent(listId)}/subscribers?status=active&per_page=1000${after ? `&after=${encodeURIComponent(after)}` : ""}`, { headers: KT.kitHeaders(token) })
      if (isAuth(r.status)) return authFail("Kit")
      if (r.status !== 200) return fail(KT.kitError(r.json))
      const got = KT.parseKitSubscribers(r.json, at)
      contacts.push(...got.contacts)
      skipped += got.skipped
      after = got.next
      if (!after) break
    }
    return { ok: true, contacts, skipped }
  },
  async senders({ token }) {
    const r = await call(`${KT.KIT_API}/account`, { headers: KT.kitHeaders(token) })
    if (isAuth(r.status)) return authFail("Kit")
    const a = KT.parseKitAccount(r.json)
    return r.status === 200 && a ? { ok: true, senders: a.senders } : fail(KT.kitError(r.json))
  },
  async draft({ token }, p) {
    const r = await call(`${KT.KIT_API}/broadcasts`, { method: "POST", headers: KT.kitHeaders(token), body: json(KT.kitBroadcastBody(p)) })
    const id = KT.parseKitBroadcast(r.json)
    if (!ok(r.status) || !id) return fail(`Kit didn’t take it: ${KT.kitError(r.json)}`, isAuth(r.status))
    return { ok: true, remoteId: id, url: KT.KIT_EDIT_URL }
  },
  async schedule({ token }, id, iso) {
    const r = await call(`${KT.KIT_API}/broadcasts/${encodeURIComponent(id)}`, { method: "PUT", headers: KT.kitHeaders(token), body: json(KT.kitScheduleBody(iso)) })
    return ok(r.status) ? { ok: true, scheduledFor: new Date(iso).toISOString() } : fail(KT.kitError(r.json))
  },
}

export const ADAPTERS: Record<Provider, Adapter> = { mailchimp, klaviyo, constantcontact, brevo, mailerlite, activecampaign, kit }

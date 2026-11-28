// Constant Contact API v3 (OAuth 2, https://api.cc.email/v3). Pure builders + parsers.
// Docs: developer.constantcontact.com/api_guide (server_flow, email_campaign_create,
// email_campaign_activity_update, email_campaign_create_schedule, design_code_emails).
import type { Contact } from "@/lib/email-campaigns/store"
import type { PushInput, RemoteList, RemoteSender } from "../types"
import { cleanEmail, clip, contact, isoZ, num } from "./common"

export const CC_API = "https://api.cc.email/v3"
export const CC_AUTH = "https://authz.constantcontact.com/oauth2/default/v1"
export const CC_SCOPES = "account_read contact_data campaign_data offline_access"

export function ccAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const u = new URL(`${CC_AUTH}/authorize`)
  u.searchParams.set("client_id", clientId)
  u.searchParams.set("redirect_uri", redirectUri)
  u.searchParams.set("response_type", "code")
  u.searchParams.set("state", state)
  u.searchParams.set("scope", CC_SCOPES)
  return u.toString()
}

/** Token calls use HTTP Basic (client id:secret) + a form body. */
export function ccTokenRequest(o: { clientId: string; clientSecret: string } & ({ code: string; redirectUri: string } | { refreshToken: string })) {
  const body = "code" in o ? new URLSearchParams({ grant_type: "authorization_code", code: o.code, redirect_uri: o.redirectUri }) : new URLSearchParams({ grant_type: "refresh_token", refresh_token: o.refreshToken })
  return {
    headers: { Authorization: `Basic ${Buffer.from(`${o.clientId}:${o.clientSecret}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body,
  }
}

export type OAuthTokens = { access: string; refresh: string | null; expiresAt: string | null; scopes: string[] }
/** Parses an OAuth token answer. Refresh tokens rotate: always keep the new one. */
export function parseTokens(j: unknown, now = Date.now()): OAuthTokens | null {
  const t = j as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; scopes?: string[] }
  if (!t?.access_token) return null
  const scopes = Array.isArray(t.scopes) ? t.scopes : typeof t.scope === "string" ? t.scope.split(/\s+/).filter(Boolean) : []
  return { access: t.access_token, refresh: t.refresh_token ?? null, expiresAt: typeof t.expires_in === "number" ? new Date(now + t.expires_in * 1000).toISOString() : null, scopes }
}

export function parseCcAccount(j: unknown): { account: string; email: string | null } | null {
  const a = j as { organization_name?: string; contact_email?: string; first_name?: string; last_name?: string }
  if (!a || (typeof a !== "object")) return null
  const account = clip(a.organization_name, 120) || clip([a.first_name, a.last_name].filter(Boolean).join(" "), 120)
  if (!account && !a.contact_email) return null
  return { account: account || "Constant Contact", email: cleanEmail(a.contact_email) }
}

/** GET /account/emails?confirm_status=CONFIRMED → the From addresses they may use. */
export function parseCcSenders(j: unknown): RemoteSender[] {
  const rows = Array.isArray(j) ? (j as { email_address?: string; confirm_status?: string; email_id?: number }[]) : []
  return rows.filter((r) => r.confirm_status === "CONFIRMED").flatMap((r) => { const e = cleanEmail(r.email_address); return e ? [{ id: r.email_id != null ? String(r.email_id) : null, email: e, name: null }] : [] })
}

/** next links are relative and include /v3 ("/v3/contacts?cursor=…"). Anything else is ignored. */
export function ccNext(j: unknown): string | null {
  const href = (j as { _links?: { next?: { href?: string } } })?._links?.next?.href
  if (!href || !href.startsWith("/v3/") || href.includes("//") || href.includes("..")) return null
  return `https://api.cc.email${href}`
}

export function parseCcLists(j: unknown): { lists: RemoteList[]; next: string | null } {
  const rows = (j as { lists?: { list_id?: string; name?: string; membership_count?: number }[] })?.lists ?? []
  return { lists: rows.filter((l) => l.list_id && l.name).map((l) => ({ id: l.list_id!, name: clip(l.name, 120), count: num(l.membership_count) })), next: ccNext(j) }
}

/** Only implicit / explicit permission to send. Unsubscribed, pending, temp hold and not set stay out. */
export function parseCcContacts(j: unknown, at: string): { contacts: Contact[]; skipped: number; next: string | null } {
  const rows = (j as { contacts?: { email_address?: { address?: string; permission_to_send?: string }; first_name?: string; last_name?: string }[] })?.contacts ?? []
  const contacts: Contact[] = []
  let skipped = 0
  for (const r of rows) {
    const e = cleanEmail(r.email_address?.address)
    const ok = r.email_address?.permission_to_send === "implicit" || r.email_address?.permission_to_send === "explicit"
    if (!e || !ok) { skipped++; continue }
    contacts.push(contact(e, r.first_name, r.last_name, at, "constantcontact"))
  }
  return { contacts, skipped, next: ccNext(j) }
}

/** Custom code emails must carry [[trackingImage]] inside <body>, and must not contain "[#", "${" or "<@". */
export function ccHtml(html: string): string {
  const safe = html.replace(/\[#/g, "[ #").replace(/\$\{/g, "$ {").replace(/<@/g, "&lt;@")
  if (safe.includes("[[trackingImage]]")) return safe
  return safe.includes("</body>") ? safe.replace("</body>", "[[trackingImage]]</body>") : `${safe}[[trackingImage]]`
}

function ccActivity(p: PushInput) {
  return { format_type: 5, from_name: clip(p.fromName, 100), from_email: p.fromEmail ?? "", reply_to_email: p.replyTo, subject: clip(p.subject, 150), preheader: clip(p.preview, 200), html_content: ccHtml(p.html) }
}

/** POST /emails: campaign names must be unique per account, so a short stamp is added. */
export function ccCampaignBody(p: PushInput, stamp = Date.now()) {
  return { name: `${clip(p.title, 64)} ${new Date(stamp).toISOString().slice(0, 16).replace("T", " ")}`.slice(0, 80), email_campaign_activities: [ccActivity(p)] }
}

export function parseCcCampaign(j: unknown): { id: string; activityId: string } | null {
  const c = j as { campaign_id?: string; campaign_activities?: { campaign_activity_id?: string; role?: string }[] }
  const a = c?.campaign_activities?.find((x) => x.role === "primary_email")
  return c?.campaign_id && a?.campaign_activity_id ? { id: c.campaign_id, activityId: a.campaign_activity_id } : null
}

/** PUT /emails/activities/{id}: the whole activity again, now with the list. */
export const ccActivityUpdateBody = (p: PushInput) => ({ ...ccActivity(p), contact_list_ids: [p.listId] })

/** POST /emails/activities/{id}/schedules (never "0" = send now). */
export const ccScheduleBody = (iso: string) => ({ scheduled_date: isoZ(iso) })

export const CC_EDIT_URL = "https://app.constantcontact.com/pages/campaigns/email"

/** Errors: [{ error_key, error_message }]. */
export function ccError(j: unknown): string {
  const e = Array.isArray(j) ? (j as { error_message?: string }[])[0] : (j as { error_message?: string } | null)
  return clip(e?.error_message || "Constant Contact said no", 240)
}

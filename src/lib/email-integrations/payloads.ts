// Mailchimp + Klaviyo request bodies and response parsers (pure, no network, no db).
// Tested with doc-shaped fixtures in scripts/test-email-integrations.ts.
import type { Contact } from "@/lib/email-campaigns/store"

export type Provider = "mailchimp" | "klaviyo"
export const PROVIDER_NAME: Record<Provider, string> = { mailchimp: "Mailchimp", klaviyo: "Klaviyo" }

/** Their list / audience, as shown in the picker. count = null when the API doesn't say. */
export type RemoteList = { id: string; name: string; count: number | null }

export type PushInput = {
  subject: string
  preview: string
  title: string
  fromName: string
  fromEmail?: string // Klaviyo needs it; Mailchimp uses the audience's verified default
  replyTo: string
  html: string
  text: string
  listId: string
}

// Merge tags each platform fills in per person (first name + their own unsubscribe link).
export const MERGE = {
  mailchimp: { hi: "*|IF:FNAME|*Hi *|FNAME|*,*|ELSE:|*Hi there,*|END:IF|*", unsub: "*|UNSUB|*" },
  klaviyo: { hi: "Hi {{ first_name|default:\"there\" }},", unsub: "{% unsubscribe_url %}" },
} as const

const EMAIL_RE = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[a-z]{2,}$/i
const clip = (s: string | undefined | null, n: number) => (s ?? "").trim().slice(0, n)

// ── Mailchimp (Marketing API 3.0) ─────────────────────────────────────────────

export function mailchimpAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const u = new URL("https://login.mailchimp.com/oauth2/authorize")
  u.searchParams.set("response_type", "code")
  u.searchParams.set("client_id", clientId)
  u.searchParams.set("redirect_uri", redirectUri)
  u.searchParams.set("state", state)
  return u.toString()
}

export function mailchimpTokenBody(o: { clientId: string; clientSecret: string; redirectUri: string; code: string }): URLSearchParams {
  return new URLSearchParams({ grant_type: "authorization_code", client_id: o.clientId, client_secret: o.clientSecret, redirect_uri: o.redirectUri, code: o.code })
}

/** GET https://login.mailchimp.com/oauth2/metadata → where their account's API lives. */
export function parseMailchimpMetadata(j: unknown): { apiBase: string; dc: string; account: string; email: string | null } | null {
  const m = j as { dc?: string; api_endpoint?: string; accountname?: string; login?: { email?: string; login_email?: string } }
  if (!m?.dc || !/^[a-z]{2,4}\d{1,3}$/.test(m.dc)) return null
  // Only ever talk to Mailchimp's own API host for that data centre.
  return { apiBase: `https://${m.dc}.api.mailchimp.com/3.0`, dc: m.dc, account: clip(m.accountname, 120) || "Mailchimp", email: m.login?.email ?? m.login?.login_email ?? null }
}

export function parseMailchimpLists(j: unknown): RemoteList[] {
  const lists = (j as { lists?: { id?: string; name?: string; stats?: { member_count?: number } }[] })?.lists ?? []
  return lists.filter((l) => l.id && l.name).map((l) => ({ id: l.id!, name: clip(l.name, 120), count: typeof l.stats?.member_count === "number" ? l.stats.member_count : null }))
}

/** Only "subscribed" members are imported: Mailchimp holds their opt-in. */
export function parseMailchimpMembers(j: unknown, at: string): { contacts: Contact[]; skipped: number; total: number | null } {
  const r = j as { members?: { email_address?: string; status?: string; full_name?: string; merge_fields?: Record<string, unknown> }[]; total_items?: number }
  const contacts: Contact[] = []
  let skipped = 0
  for (const m of r?.members ?? []) {
    const e = m.email_address?.trim().toLowerCase()
    if (!e || !EMAIL_RE.test(e) || m.status !== "subscribed") { skipped++; continue }
    const first = typeof m.merge_fields?.FNAME === "string" ? m.merge_fields.FNAME : ""
    const last = typeof m.merge_fields?.LNAME === "string" ? m.merge_fields.LNAME : ""
    const n = clip([first, last].filter(Boolean).join(" ") || m.full_name, 60) || undefined
    contacts.push({ e, n, at, src: "mailchimp" })
  }
  return { contacts, skipped, total: typeof r?.total_items === "number" ? r.total_items : null }
}

/** POST /campaigns: a regular campaign to their audience, saved as a draft in Mailchimp. */
export function mailchimpCampaignBody(p: PushInput) {
  return {
    type: "regular",
    recipients: { list_id: p.listId },
    settings: { subject_line: clip(p.subject, 150), preview_text: clip(p.preview, 150), title: clip(p.title, 100), from_name: clip(p.fromName, 100), reply_to: p.replyTo },
  }
}

/** PUT /campaigns/{id}/content */
export const mailchimpContentBody = (p: Pick<PushInput, "html" | "text">) => ({ html: p.html, plain_text: p.text })

/** Mailchimp only schedules on the quarter hour (UTC). Rounds UP so it's never earlier than asked. */
export function quarterHour(iso: string): string {
  const d = new Date(iso)
  const q = 15 * 60_000
  return new Date(Math.ceil(d.getTime() / q) * q).toISOString().replace(/\.\d{3}Z$/, "Z")
}

export const mailchimpScheduleBody = (iso: string) => ({ schedule_time: quarterHour(iso) })

export function mailchimpEditUrl(dc: string, webId: number | string | undefined): string | null {
  return webId != null && /^\d+$/.test(String(webId)) ? `https://${dc}.admin.mailchimp.com/campaigns/edit?id=${webId}` : null
}

/** Mailchimp error bodies: { title, detail, errors: [{ field, message }] }. */
export function mailchimpError(j: unknown): string {
  const e = j as { title?: string; detail?: string; errors?: { field?: string; message?: string }[] }
  const first = e?.errors?.find((x) => x.message)
  return clip(first ? `${first.field ? `${first.field}: ` : ""}${first.message}` : e?.detail || e?.title || "Mailchimp said no", 240)
}

// ── Klaviyo (private API key, JSON:API) ───────────────────────────────────────

export const KLAVIYO_REVISION = "2025-10-15"
export const KLAVIYO_KEY_RE = /^pk_[A-Za-z0-9_]{20,120}$/

export function klaviyoHeaders(key: string): Record<string, string> {
  return { Authorization: `Klaviyo-API-Key ${key}`, revision: KLAVIYO_REVISION, accept: "application/vnd.api+json", "content-type": "application/vnd.api+json" }
}

/** GET /api/accounts/ → the account name + its default sender (Klaviyo requires a from address). */
export function parseKlaviyoAccount(j: unknown): { id: string; account: string; fromEmail: string | null; fromName: string | null } | null {
  const a = (j as { data?: { id?: string; attributes?: { contact_information?: { organization_name?: string; default_sender_email?: string; default_sender_name?: string } } }[] })?.data?.[0]
  if (!a?.id) return null
  const ci = a.attributes?.contact_information
  return { id: a.id, account: clip(ci?.organization_name, 120) || "Klaviyo", fromEmail: ci?.default_sender_email?.trim() || null, fromName: ci?.default_sender_name?.trim() || null }
}

export function parseKlaviyoLists(j: unknown): { lists: RemoteList[]; next: string | null } {
  const r = j as { data?: { id?: string; attributes?: { name?: string; profile_count?: number } }[]; links?: { next?: string | null } }
  const lists = (r?.data ?? []).filter((l) => l.id && l.attributes?.name).map((l) => ({ id: l.id!, name: clip(l.attributes!.name, 120), count: typeof l.attributes?.profile_count === "number" ? l.attributes.profile_count : null }))
  return { lists, next: safeKlaviyoNext(r?.links?.next) }
}

/** Pagination links must stay on Klaviyo's API host. */
export function safeKlaviyoNext(u: string | null | undefined): string | null {
  if (!u) return null
  try {
    const x = new URL(u)
    return x.protocol === "https:" && x.hostname === "a.klaviyo.com" ? x.toString() : null
  } catch {
    return null
  }
}

/** Only profiles whose email marketing consent is SUBSCRIBED (and not suppressed) are imported. */
export function parseKlaviyoProfiles(j: unknown, at: string): { contacts: Contact[]; skipped: number; next: string | null } {
  type Sub = { email?: { marketing?: { consent?: string; can_receive_email_marketing?: boolean; suppression?: unknown[] } } }
  const r = j as { data?: { attributes?: { email?: string; first_name?: string; last_name?: string; subscriptions?: Sub } }[]; links?: { next?: string | null } }
  const contacts: Contact[] = []
  let skipped = 0
  for (const p of r?.data ?? []) {
    const a = p.attributes
    const e = a?.email?.trim().toLowerCase()
    const mk = a?.subscriptions?.email?.marketing
    const ok = mk?.consent === "SUBSCRIBED" && mk.can_receive_email_marketing !== false && !(mk.suppression?.length)
    if (!e || !EMAIL_RE.test(e) || !ok) { skipped++; continue }
    const n = clip([a?.first_name, a?.last_name].filter(Boolean).join(" "), 60) || undefined
    contacts.push({ e, n, at, src: "klaviyo" })
  }
  return { contacts, skipped, next: safeKlaviyoNext(r?.links?.next) }
}

/** POST /api/templates/ (code template = our rendered email). */
export function klaviyoTemplateBody(p: Pick<PushInput, "title" | "html" | "text">) {
  return { data: { type: "template", attributes: { name: clip(p.title, 100), editor_type: "CODE", html: p.html, text: p.text } } }
}

/** POST /api/campaigns/: an email campaign to their list, left as a draft in Klaviyo. */
export function klaviyoCampaignBody(p: PushInput) {
  return {
    data: {
      type: "campaign",
      attributes: {
        name: clip(p.title, 100),
        audiences: { included: [p.listId], excluded: [] },
        "campaign-messages": {
          data: [{
            type: "campaign-message",
            attributes: {
              definition: {
                channel: "email",
                label: clip(p.subject, 100),
                content: { subject: clip(p.subject, 150), preview_text: clip(p.preview, 150), from_email: p.fromEmail ?? "", from_label: clip(p.fromName, 100), reply_to_email: p.replyTo },
              },
            },
          }],
        },
      },
    },
  }
}

export function parseKlaviyoCampaign(j: unknown): { id: string; messageId: string | null } | null {
  const d = (j as { data?: { id?: string; relationships?: { "campaign-messages"?: { data?: { id?: string }[] } } } })?.data
  if (!d?.id) return null
  return { id: d.id, messageId: d.relationships?.["campaign-messages"]?.data?.[0]?.id ?? null }
}

export const klaviyoAssignTemplateBody = (messageId: string, templateId: string) => ({ data: { type: "campaign-message", id: messageId, relationships: { template: { data: { type: "template", id: templateId } } } } })

/** PATCH /api/campaigns/{id}/: send at a fixed time (UTC). */
export const klaviyoScheduleBody = (campaignId: string, iso: string) => ({ data: { type: "campaign", id: campaignId, attributes: { send_strategy: { method: "static", datetime: new Date(iso).toISOString().replace(/\.\d{3}Z$/, "+00:00"), options: { is_local: false } } } } })

/** POST /api/campaign-send-jobs/: queues the campaign (at its scheduled time). */
export const klaviyoSendJobBody = (campaignId: string) => ({ data: { type: "campaign-send-job", id: campaignId } })

export const klaviyoEditUrl = (campaignId: string) => `https://www.klaviyo.com/campaign/${encodeURIComponent(campaignId)}/edit`

/** JSON:API errors: { errors: [{ detail, title }] }. */
export function klaviyoError(j: unknown): string {
  const e = (j as { errors?: { detail?: string; title?: string }[] })?.errors?.[0]
  return clip(e?.detail || e?.title || "Klaviyo said no", 240)
}

/** Earliest schedule time I accept: 20 minutes from now, at most 60 days out. */
export function scheduleProblem(iso: string | undefined, now = Date.now()): string | null {
  if (!iso) return "Pick a date and time."
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return "That time doesn’t look right."
  if (t < now + 20 * 60_000) return "Pick a time at least 20 minutes from now."
  if (t > now + 60 * 86_400_000) return "Pick a time within the next 60 days."
  return null
}

// ActiveCampaign API v3 (the owner's API URL + key, header Api-Token). Pure builders + parsers.
// Docs: developers.activecampaign.com/reference (get-user-loggedin, retrieve-all-lists, list-all-contacts,
// create-a-new-message, create-campaign, edit-campaign, create-a-campaign-message, schedule-a-campaign).
// A draft campaign is 4 calls: message → campaign → edit (list) → campaignMessages. Scheduling = edit
// (scheduledDate) + enable.
import type { Contact } from "@/lib/email-campaigns/store"
import type { PushInput, RemoteList } from "../types"
import { cleanEmail, clip, contact, num } from "./common"

/** Only ActiveCampaign's own hosts ("https://<account>.api-us1.com" or "<account>.activehosted.com"). */
export function acBase(raw: string): string | null {
  const t = raw.trim().replace(/\/+$/, "").replace(/\/api\/3$/, "")
  const m = /^https:\/\/([a-z0-9][a-z0-9-]{0,62})\.(api-[a-z]{2}\d{1,2}\.com|activehosted\.com)$/i.exec(t)
  return m ? `https://${m[1].toLowerCase()}.${m[2].toLowerCase()}` : null
}
export const acAccountName = (base: string) => new URL(base).hostname.split(".")[0]
export const acHeaders = (key: string) => ({ "Api-Token": key, accept: "application/json", "content-type": "application/json" })
export const AC_KEY_RE = /^[A-Za-z0-9]{30,120}$/
export const AC_PAGE = 100

export function parseAcUser(j: unknown): { account: string; email: string | null } | null {
  const u = (j as { user?: { email?: string; firstName?: string; lastName?: string; username?: string } })?.user
  if (!u) return null
  return { account: clip([u.firstName, u.lastName].filter(Boolean).join(" "), 120) || clip(u.username, 120) || "ActiveCampaign", email: cleanEmail(u.email) }
}

export function parseAcLists(j: unknown): { lists: RemoteList[]; total: number } {
  const r = j as { lists?: { id?: string; name?: string; active_subscribers?: string | number }[]; meta?: { total?: string | number } }
  const lists = (r?.lists ?? []).filter((l) => l.id && l.name).map((l) => ({ id: String(l.id), name: clip(l.name, 120), count: num(l.active_subscribers) }))
  return { lists, total: num(r?.meta?.total) ?? lists.length }
}

/** Asked with status=1 (active on that list), so every row is subscribed. Bad emails are skipped. */
export function parseAcContacts(j: unknown, at: string): { contacts: Contact[]; skipped: number; total: number } {
  const r = j as { contacts?: { email?: string; firstName?: string; lastName?: string }[]; meta?: { total?: string | number } }
  const contacts: Contact[] = []
  let skipped = 0
  for (const c of r?.contacts ?? []) {
    const e = cleanEmail(c.email)
    if (!e) { skipped++; continue }
    contacts.push(contact(e, c.firstName, c.lastName, at, "activecampaign"))
  }
  return { contacts, skipped, total: num(r?.meta?.total) ?? 0 }
}

export const acContactsPath = (listId: string, offset: number) => `/api/3/contacts?listid=${encodeURIComponent(listId)}&status=1&limit=${AC_PAGE}&offset=${offset}`

export function acMessageBody(p: PushInput) {
  return { message: { fromname: clip(p.fromName, 100), fromemail: p.fromEmail ?? p.replyTo, reply2: p.replyTo, subject: clip(p.subject, 150), preheader_text: clip(p.preview, 150), html: p.html, text: p.text, name: clip(p.title, 100), format: "html", priority: 3, charset: "utf-8", encoding: "quoted-printable" } }
}
export const acCampaignBody = (p: PushInput) => ({ name: clip(p.title, 100), type: "single", canSplitContent: false })
export const acEditBody = (p: PushInput) => ({ name: clip(p.title, 100), listIds: [Number(p.listId)] })
export const acCampaignMessageBody = (campaignId: string, messageId: string) => ({ campaignMessage: { campaignid: Number(campaignId), messageid: Number(messageId), percentage: 100 } })
/** ISO 8601 with an offset, as in the API's own examples. */
export const acScheduleBody = (iso: string) => ({ scheduledDate: new Date(iso).toISOString().replace(/\.\d{3}Z$/, "+00:00") })

export const parseAcId = (j: unknown, key?: "message" | "campaignMessage"): string | null => {
  const o = j as Record<string, { id?: string | number } | undefined> & { id?: string | number }
  const id = key ? o?.[key]?.id : o?.id
  return id != null ? String(id) : null
}
/** PUT /campaigns/{id}/enable answers 200 even when it refuses: read `succeeded`. */
export const acEnabled = (j: unknown) => (j as { succeeded?: number | string })?.succeeded == 1

export const acEditUrl = (base: string) => `https://${acAccountName(base)}.activehosted.com/app/campaigns`

/** { errors: [{ title, detail }] } or { message }. */
export function acError(j: unknown): string {
  const e = j as { errors?: { title?: string; detail?: string }[]; message?: string }
  const first = e?.errors?.[0]
  return clip(first?.detail || first?.title || e?.message || "ActiveCampaign said no", 240)
}

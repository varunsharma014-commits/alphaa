// Brevo API v3 (the owner's API key, header api-key). Pure builders + parsers.
// Docs: developers.brevo.com/reference (get-account, get-senders, get-lists, get-contacts-from-list,
// create-email-campaign, update-email-campaign).
import type { Contact } from "@/lib/email-campaigns/store"
import type { PushInput, RemoteList, RemoteSender } from "../types"
import { cleanEmail, clip, contact, isoZ, num } from "./common"

export const BREVO_API = "https://api.brevo.com/v3"
export const BREVO_KEY_RE = /^xkeysib-[A-Za-z0-9-]{20,200}$/
export const brevoHeaders = (key: string) => ({ "api-key": key, accept: "application/json", "content-type": "application/json" })
export const BREVO_PAGE = 50
export const BREVO_CONTACT_PAGE = 500

export function parseBrevoAccount(j: unknown): { account: string; email: string | null } | null {
  const a = j as { companyName?: string; email?: string; firstName?: string; lastName?: string }
  if (!a?.email && !a?.companyName) return null
  return { account: clip(a.companyName, 120) || clip([a.firstName, a.lastName].filter(Boolean).join(" "), 120) || "Brevo", email: cleanEmail(a.email) }
}

/** Only active (verified) senders can send. */
export function parseBrevoSenders(j: unknown): RemoteSender[] {
  const rows = (j as { senders?: { id?: number; name?: string; email?: string; active?: boolean }[] })?.senders ?? []
  return rows.filter((s) => s.active === true).flatMap((s) => { const e = cleanEmail(s.email); return e && s.id != null ? [{ id: String(s.id), email: e, name: clip(s.name, 100) || null }] : [] })
}

export function parseBrevoLists(j: unknown): { lists: RemoteList[]; total: number } {
  const r = j as { lists?: { id?: number; name?: string; uniqueSubscribers?: number; totalSubscribers?: number }[]; count?: number }
  const lists = (r?.lists ?? []).filter((l) => l.id != null && l.name).map((l) => ({ id: String(l.id), name: clip(l.name, 120), count: num(l.uniqueSubscribers) ?? num(l.totalSubscribers) }))
  return { lists, total: num(r?.count) ?? lists.length }
}

/** Skips anyone blocklisted for email, unsubscribed from THIS list, or unsubscribed in a consent group. */
export function parseBrevoContacts(j: unknown, listId: string, at: string): { contacts: Contact[]; skipped: number; total: number } {
  type Row = { email?: string; emailBlacklisted?: boolean; listUnsubscribed?: (number | string)[]; attributes?: Record<string, unknown>; consentGroups?: { status?: string }[] }
  const r = j as { contacts?: Row[]; count?: number }
  const contacts: Contact[] = []
  let skipped = 0
  for (const c of r?.contacts ?? []) {
    const e = cleanEmail(c.email)
    const out = c.emailBlacklisted === true || (c.listUnsubscribed ?? []).map(String).includes(listId) || (c.consentGroups ?? []).some((g) => g.status === "unsubscribed")
    if (!e || out) { skipped++; continue }
    contacts.push(contact(e, c.attributes?.FIRSTNAME, c.attributes?.LASTNAME, at, "brevo"))
  }
  return { contacts, skipped, total: num(r?.count) ?? 0 }
}

/** POST /emailCampaigns without scheduledAt = a draft. sender by id (never id + email together). */
export function brevoCampaignBody(p: PushInput) {
  return {
    name: clip(p.title, 100),
    subject: clip(p.subject, 150),
    previewText: clip(p.preview, 150),
    sender: p.senderId ? { name: clip(p.fromName, 100), id: Number(p.senderId) } : { name: clip(p.fromName, 100), email: p.fromEmail ?? "" },
    replyTo: p.replyTo,
    htmlContent: p.html,
    recipients: { listIds: [Number(p.listId)] },
  }
}

/** PUT /emailCampaigns/{id} → 204. */
export const brevoScheduleBody = (iso: string) => ({ scheduledAt: isoZ(iso) })
export const BREVO_EDIT_URL = "https://app.brevo.com/marketing-campaign/list"

export function brevoError(j: unknown): string {
  const e = j as { message?: string; code?: string }
  return clip(e?.message || e?.code || "Brevo said no", 240)
}

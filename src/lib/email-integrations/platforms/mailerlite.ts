// MailerLite (new API, https://connect.mailerlite.com/api, Bearer key). Pure builders + parsers.
// Docs: developers.mailerlite.com/docs (groups, campaigns, timezones).
import type { Contact } from "@/lib/email-campaigns/store"
import type { PushInput, RemoteList } from "../types"
import { cleanEmail, clip, contact, num } from "./common"

export const ML_API = "https://connect.mailerlite.com/api"
export const mlHeaders = (key: string) => ({ Authorization: `Bearer ${key}`, accept: "application/json", "content-type": "application/json" })
/** New-API tokens are long JWT-style strings. */
export const ML_KEY_RE = /^[A-Za-z0-9._-]{40,2000}$/

export function parseMlGroups(j: unknown): { lists: RemoteList[]; lastPage: number } {
  const r = j as { data?: { id?: string | number; name?: string; active_count?: number }[]; meta?: { last_page?: number } }
  const lists = (r?.data ?? []).filter((g) => g.id != null && g.name).map((g) => ({ id: String(g.id), name: clip(g.name, 120), count: num(g.active_count) }))
  return { lists, lastPage: num(r?.meta?.last_page) ?? 1 }
}

/** filter[status]=active is asked for; anything not "active" is still skipped. Cursor paging. */
export function parseMlSubscribers(j: unknown, at: string): { contacts: Contact[]; skipped: number; next: string | null } {
  const r = j as { data?: { email?: string; status?: string; fields?: { name?: string; last_name?: string } }[]; meta?: { next_cursor?: string | null } }
  const contacts: Contact[] = []
  let skipped = 0
  for (const s of r?.data ?? []) {
    const e = cleanEmail(s.email)
    if (!e || s.status !== "active") { skipped++; continue }
    contacts.push(contact(e, s.fields?.name, s.fields?.last_name, at, "mailerlite"))
  }
  const next = r?.meta?.next_cursor
  return { contacts, skipped, next: typeof next === "string" && /^[A-Za-z0-9_=-]{1,500}$/.test(next) ? next : null }
}

/** POST /campaigns: a regular campaign, saved as a draft. `from` must be verified in MailerLite. */
export function mlCampaignBody(p: PushInput) {
  return {
    name: clip(p.title, 100),
    type: "regular",
    emails: [{ subject: clip(p.subject, 150), from_name: clip(p.fromName, 100), from: p.fromEmail ?? "", reply_to: p.replyTo, content: p.html }],
    groups: [p.listId],
  }
}

export function parseMlCampaign(j: unknown): { id: string; canSchedule: boolean | null } | null {
  const d = (j as { data?: { id?: string | number; can_be_scheduled?: boolean } })?.data
  return d?.id != null ? { id: String(d.id), canSchedule: typeof d.can_be_scheduled === "boolean" ? d.can_be_scheduled : null } : null
}

/** GET /timezones → the id of UTC, so a schedule never depends on the account's own zone. */
export function mlUtcZone(j: unknown): number | string | null {
  const rows = (j as { data?: { id?: number | string; name?: string; name_for_humans?: string; offset?: number | string }[] })?.data ?? []
  const hit = rows.find((z) => /^(Etc\/)?(UTC|GMT|Universal)$/i.test(z.name ?? "")) ?? rows.find((z) => /^\(?(UTC|GMT)\)?$/i.test((z.name_for_humans ?? "").trim()))
  return hit?.id ?? null
}

/** POST /campaigns/{id}/schedule: delivery "scheduled" only (never "instant"). Date/time in UTC. */
export function mlScheduleBody(iso: string, utcZone: number | string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return { delivery: "scheduled", schedule: { date: d.toISOString().slice(0, 10), hours: pad(d.getUTCHours()), minutes: pad(d.getUTCMinutes()), timezone_id: utcZone } }
}

export const ML_EDIT_URL = "https://dashboard.mailerlite.com/campaigns"

/** { message, errors: { field: [..] } } */
export function mlError(j: unknown): string {
  const e = j as { message?: string; errors?: Record<string, string[]> }
  const first = e?.errors ? Object.entries(e.errors).find(([, v]) => Array.isArray(v) && v[0]) : null
  return clip(first ? `${first[0]}: ${first[1][0]}` : e?.message || "MailerLite said no", 240)
}

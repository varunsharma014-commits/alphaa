// Kit (formerly ConvertKit) API v4 (the owner's v4 API key, header X-Kit-Api-Key). Pure builders + parsers.
// Docs: developers.kit.com/api-reference (accounts/get-current-account, tags/list-tags,
// tags/list-subscribers-for-a-tag, broadcasts/create-a-broadcast, broadcasts/update-a-broadcast).
import type { Contact } from "@/lib/email-campaigns/store"
import type { PushInput, RemoteList, RemoteSender } from "../types"
import { cleanEmail, clip, contact, isoZ, num } from "./common"

export const KIT_API = "https://api.kit.com/v4"
export const kitHeaders = (key: string) => ({ "X-Kit-Api-Key": key, accept: "application/json", "content-type": "application/json" })
export const KIT_KEY_RE = /^[A-Za-z0-9_-]{20,200}$/

/** GET /account → name + verified sending addresses (the only list of senders Kit has). */
export function parseKitAccount(j: unknown): { account: string; email: string | null; senders: RemoteSender[] } | null {
  const r = j as { user?: { email?: string }; account?: { name?: string; primary_email_address?: string; sending_addresses?: { email_address?: string; from_name?: string; is_verified?: boolean; is_default?: boolean }[] } }
  if (!r?.account && !r?.user) return null
  const senders = (r.account?.sending_addresses ?? [])
    .filter((s) => s.is_verified === true)
    .sort((a, b) => Number(!!b.is_default) - Number(!!a.is_default))
    .flatMap((s) => { const e = cleanEmail(s.email_address); return e ? [{ id: null, email: e, name: clip(s.from_name, 100) || null }] : [] })
  return { account: clip(r.account?.name, 120) || "Kit", email: cleanEmail(r.account?.primary_email_address ?? r.user?.email), senders }
}

type Page = { pagination?: { has_next_page?: boolean; end_cursor?: string | null } }
export function kitNext(j: unknown): string | null {
  const p = (j as Page)?.pagination
  return p?.has_next_page && typeof p.end_cursor === "string" && /^[A-Za-z0-9_=-]{1,500}$/.test(p.end_cursor) ? p.end_cursor : null
}

export function parseKitTags(j: unknown): { lists: RemoteList[]; next: string | null } {
  const rows = (j as { tags?: { id?: number; name?: string; subscriber_count?: number }[] })?.tags ?? []
  return { lists: rows.filter((t) => t.id != null && t.name).map((t) => ({ id: String(t.id), name: clip(t.name, 120), count: num(t.subscriber_count) })), next: kitNext(j) }
}

/** Asked with status=active; any other state (inactive, bounced, complained, cancelled) is skipped. */
export function parseKitSubscribers(j: unknown, at: string): { contacts: Contact[]; skipped: number; next: string | null } {
  const rows = (j as { subscribers?: { email_address?: string; first_name?: string | null; state?: string }[] })?.subscribers ?? []
  const contacts: Contact[] = []
  let skipped = 0
  for (const s of rows) {
    const e = cleanEmail(s.email_address)
    if (!e || s.state !== "active") { skipped++; continue }
    contacts.push(contact(e, s.first_name, "", at, "kit"))
  }
  return { contacts, skipped, next: kitNext(j) }
}

/** POST /broadcasts with send_at null = a draft, not public. Sent to people with the picked tag. */
export function kitBroadcastBody(p: PushInput, now = Date.now()) {
  return {
    subject: clip(p.subject, 150),
    preview_text: clip(p.preview, 150),
    description: clip(p.title, 100),
    content: p.html,
    public: false,
    published_at: new Date(now).toISOString(),
    send_at: null,
    email_address: p.fromEmail ?? null,
    subscriber_filter: [{ all: [{ type: "tag", ids: [Number(p.listId)] }] }],
  }
}

export const parseKitBroadcast = (j: unknown): string | null => { const id = (j as { broadcast?: { id?: number | string } })?.broadcast?.id; return id != null ? String(id) : null }

/** PUT /broadcasts/{id}: Kit's docs say scheduling needs public true + send_at. */
export const kitScheduleBody = (iso: string) => ({ public: true, send_at: isoZ(iso) })
export const KIT_EDIT_URL = "https://app.kit.com/campaigns"

/** { errors: ["…"] } */
export function kitError(j: unknown): string {
  const e = (j as { errors?: unknown[] })?.errors?.[0]
  return clip(typeof e === "string" ? e : "Kit said no", 240)
}

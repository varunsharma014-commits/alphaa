// Drives the owner's email platform (adapters.ts) for their own account: connect, list their lists,
// import subscribed people into the Alphaa list, and hand an approved email over as a DRAFT campaign.
// Scheduling happens only when the owner picks a time; nothing here sends on its own.
// One platform per brand: connecting a second one is refused until the first is disconnected.
import { dec } from "@/lib/social/store"
import { db } from "@/lib/db"
import { realEmail } from "@/lib/sites"
import { getAgentSettings } from "@/lib/agent/settings"
import { logActivity } from "@/lib/activity"
import { render, type Sender } from "@/lib/email-campaigns/render"
import { addContacts, getCampaign, updateCampaign, MAX_CONTACTS, type Contact } from "@/lib/email-campaigns/store"
import { ADAPTERS, type ConnectPatch, type Ctx, type R } from "./adapters"
import { MERGE } from "./payloads"
import { EMAIL_RE } from "./platforms/common"
import { getIntegration, listIntegrations, saveIntegration, type EmailIntegration } from "./store"
import { PLATFORMS, PROVIDER_NAME, scheduleProblem, type Provider, type PushInput, type RemoteList, type RemoteSender } from "./types"

export type { R }

async function markBroken(userId: string, p: Provider, error: string) {
  await saveIntegration(userId, p, { status: "broken", error }).catch(() => null)
}

/** Another platform already connected on this brand (one per brand). */
export async function otherPlatform(userId: string, p: Provider): Promise<Provider | null> {
  const all = await listIntegrations(userId)
  return all.find((i) => i.provider !== p)?.provider ?? null
}
const oneOnly = (other: Provider) => `You’re connected to ${PROVIDER_NAME[other]}. I use one email platform per brand, so disconnect it first.`

async function save(userId: string, p: Provider, patch: ConnectPatch) {
  const { token, refresh, ...rest } = patch
  await saveIntegration(userId, p, { ...rest, token, refresh: refresh ?? undefined, connectedAt: new Date().toISOString(), list: null, lastImport: undefined })
  await logActivity(userId, "email_integration_connected", `Connected ${PROVIDER_NAME[p]}`, "", { provider: p })
}

// ── Connecting ────────────────────────────────────────────────────────────────

/** API key platforms (Klaviyo, Brevo, MailerLite, Kit) and ActiveCampaign (API URL + key). */
export async function connectKey(userId: string, p: Provider, key: string, url?: string): Promise<R<{ account: string }>> {
  const a = ADAPTERS[p]
  if (!a.connectKey) return { ok: false, error: `${PROVIDER_NAME[p]} connects by signing in.` }
  const other = await otherPlatform(userId, p)
  if (other) return { ok: false, error: oneOnly(other) }
  const r = await a.connectKey(key, url)
  if (!r.ok) return r
  await save(userId, p, r.patch)
  return { ok: true, account: r.patch.account }
}

/** OAuth platforms: where to send the owner, or why not. */
export async function authStart(userId: string, p: Provider, state: string): Promise<R<{ url: string }>> {
  const other = await otherPlatform(userId, p)
  if (other) return { ok: false, error: oneOnly(other) }
  const url = ADAPTERS[p].authUrl?.(state)
  return url ? { ok: true, url } : { ok: false, error: `${PROVIDER_NAME[p]} isn’t open yet.` }
}

export async function connectOAuth(userId: string, p: Provider, code: string): Promise<R<{ account: string }>> {
  const a = ADAPTERS[p]
  if (!a.exchange) return { ok: false, error: "unknown" }
  const other = await otherPlatform(userId, p)
  if (other) return { ok: false, error: oneOnly(other) }
  const r = await a.exchange(code)
  if (!r.ok) return r
  await save(userId, p, r.patch)
  return { ok: true, account: r.patch.account }
}

// ── Tokens (refresh before they run out; one refresh at a time, refresh tokens rotate) ──

const refreshing = new Map<string, Promise<string | null>>()
async function tokenFor(userId: string, i: EmailIntegration): Promise<string | null> {
  const a = ADAPTERS[i.provider]
  const soon = i.expiresAt ? Date.parse(i.expiresAt) - Date.now() < 120_000 : false
  if (!soon || !a.refresh || !i.refreshEnc) return dec(i.tokenEnc)
  const key = `${userId}:${i.provider}`
  const running = refreshing.get(key)
  if (running) return running
  const job = (async () => {
    const fresh = await getIntegration(userId, i.provider) // another request may have refreshed already
    if (fresh?.expiresAt && Date.parse(fresh.expiresAt) - Date.now() >= 120_000) return dec(fresh.tokenEnc)
    const r = await a.refresh!(fresh ?? i, dec((fresh ?? i).refreshEnc!))
    if (!r.ok) { if (r.auth) await markBroken(userId, i.provider, "Login expired"); return null }
    const { token, refresh, ...rest } = r.patch
    await saveIntegration(userId, i.provider, { ...rest, token, refresh: refresh ?? undefined })
    return token
  })().finally(() => setTimeout(() => refreshing.delete(key), 0))
  refreshing.set(key, job)
  return job
}

async function ctxFor(userId: string, p: Provider): Promise<R<{ c: Ctx }>> {
  const i = await getIntegration(userId, p)
  if (!i) return { ok: false, error: `Connect ${PROVIDER_NAME[p]} first.` }
  const token = await tokenFor(userId, i)
  if (!token) return { ok: false, error: `${PROVIDER_NAME[p]} logged me out. Connect it again.` }
  return { ok: true, c: { i, token } }
}
/** Runs one adapter call; an auth failure marks the connection broken. */
async function run<T>(userId: string, p: Provider, f: (c: Ctx) => Promise<R<T>>): Promise<R<T & { c: Ctx }>> {
  const got = await ctxFor(userId, p)
  if (!got.ok) return got
  const r = await f(got.c)
  if (!r.ok) {
    if (r.auth) await markBroken(userId, p, "Access refused")
    return r
  }
  return { ...r, c: got.c }
}

// ── Lists + senders ─────────────────────────────────────────────────────────────

export async function remoteLists(userId: string, p: Provider): Promise<R<{ lists: RemoteList[] }>> {
  const r = await run(userId, p, (c) => ADAPTERS[p].lists(c))
  return r.ok ? { ok: true, lists: r.lists } : r
}

export async function pickList(userId: string, p: Provider, listId: string): Promise<R<{ list: RemoteList }>> {
  const got = await remoteLists(userId, p)
  if (!got.ok) return got
  const list = got.lists.find((l) => l.id === listId)
  if (!list) return { ok: false, error: "I can’t find that list any more." }
  await saveIntegration(userId, p, { list })
  return { ok: true, list }
}

/** Verified From addresses (pick platforms) or null when the owner types it. */
export async function remoteSenders(userId: string, p: Provider): Promise<R<{ senders: RemoteSender[] | null }>> {
  const a = ADAPTERS[p]
  if (PLATFORMS[p].sender !== "pick" || !a.senders) return { ok: true, senders: null }
  const r = await run(userId, p, (c) => a.senders!(c))
  return r.ok ? { ok: true, senders: r.senders } : r
}

/** The owner picks (Brevo, Constant Contact, Kit) or types (MailerLite, ActiveCampaign) the From address. */
export async function setSender(userId: string, p: Provider, email: string, name?: string): Promise<R<{ email: string }>> {
  const e = email.trim().toLowerCase()
  if (!EMAIL_RE.test(e)) return { ok: false, error: "That email address doesn’t look right." }
  if (PLATFORMS[p].sender === "default") return { ok: false, error: `${PROVIDER_NAME[p]} uses the sender set in your account.` }
  if (PLATFORMS[p].sender === "pick") {
    const got = await remoteSenders(userId, p)
    if (!got.ok) return got
    const s = got.senders?.find((x) => x.email === e)
    if (!s) return { ok: false, error: `${e} isn’t a verified sender in ${PROVIDER_NAME[p]}. Verify it there first.` }
    await saveIntegration(userId, p, { fromEmail: s.email, senderId: s.id, fromName: s.name })
    return { ok: true, email: s.email }
  }
  await saveIntegration(userId, p, { fromEmail: e, senderId: null, fromName: name?.trim().slice(0, 100) || null })
  return { ok: true, email: e }
}

// ── Import into the Alphaa list ───────────────────────────────────────────────

const IMPORT_MAX = MAX_CONTACTS + 500

export async function importList(userId: string, p: Provider): Promise<R<{ added: number; already: number; optedOut: number; overCap: number; skipped: number; total: number; listName: string }>> {
  const i = await getIntegration(userId, p)
  if (!i?.list) return { ok: false, error: "Pick which list to use first." }
  const list = i.list
  const at = new Date().toISOString()
  const r = await run(userId, p, (c) => ADAPTERS[p].members(c, list.id, IMPORT_MAX, at))
  if (!r.ok) return r
  const contacts: Contact[] = r.contacts
  const consent = `Imported from my ${PROVIDER_NAME[p]} ${PLATFORMS[p].listWord} “${list.name}”: only people subscribed to email there. ${PROVIDER_NAME[p]} keeps their sign up record.`
  const added = await addContacts(userId, contacts, `${p}:${list.id}`, consent)
  await saveIntegration(userId, p, { lastImport: { at, added: added.added, skipped: r.skipped, listId: list.id } })
  return { ok: true, ...added, skipped: r.skipped, listName: list.name }
}

// ── Hand an approved email to their platform ───────────────────────────────────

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
export function pushInput(c: Parameters<typeof render>[0], s: Sender & { replyEmail: string }, p: Provider, listId: string, from?: { email?: string | null; id?: string | null } | string | null): PushInput {
  const { html, text } = render(c, s, {}, MERGE[p].unsub, { mergeHi: MERGE[p].hi })
  const f = typeof from === "string" || from == null ? { email: from ?? null, id: null } : from
  return { subject: c.subject, preview: c.preview, title: `${c.subject} (from Alphaa)`, fromName: s.biz, fromEmail: f.email ?? undefined, senderId: f.id ?? null, replyTo: s.replyEmail, html, text, listId }
}

const pushing = new Set<string>()

export async function pushCampaign(userId: string, p: Provider, campaignId: string, when?: string): Promise<R<{ url: string | null; scheduledFor?: string; listName: string }>> {
  if (pushing.has(campaignId)) return { ok: false, error: "I’m already adding that email. Give me a moment." }
  pushing.add(campaignId)
  try {
    const [i, row, s] = await Promise.all([getIntegration(userId, p), getCampaign(userId, campaignId), senderFor(userId)])
    if (!i) return { ok: false, error: `Connect ${PROVIDER_NAME[p]} first.` }
    if (!i.list) return { ok: false, error: "Pick which list it goes to first." }
    // Never twice, never also through another way: only a draft that nobody handed off or sent.
    if (!row || row.c.status !== "draft" || row.c.via) return { ok: false, error: "That email isn’t a draft any more." }
    if (!s) return { ok: false, error: "I need your business mailing address first. The law requires it on every marketing email." }
    if (when) { const bad = scheduleProblem(when); if (bad) return { ok: false, error: bad } }
    const list = i.list
    const input = pushInput(row.c, s, p, list.id, { email: i.fromEmail, id: i.senderId })
    const made = await run(userId, p, (c) => ADAPTERS[p].draft(c, input))
    if (!made.ok) return made
    const at = new Date().toISOString()
    await updateCampaign(campaignId, { status: "sent", startedAt: at, via: { provider: p, remoteId: made.remoteId, listName: list.name, at, url: made.url } })
    await logActivity(userId, "email_campaign_handoff", `Put “${row.c.subject}” in your ${PROVIDER_NAME[p]} as a draft for “${list.name}”`, "", { campaignId, provider: p })
    if (when) {
      const sch = await scheduleCampaign(userId, p, campaignId, when)
      if (!sch.ok) return { ok: false, error: `It’s in ${PROVIDER_NAME[p]} as a draft, but scheduling didn’t work: ${sch.error}` }
      return { ok: true, url: made.url, scheduledFor: sch.scheduledFor, listName: list.name }
    }
    return { ok: true, url: made.url, listName: list.name }
  } finally {
    pushing.delete(campaignId)
  }
}

/** The owner picked a time: their platform sends it then. */
export async function scheduleCampaign(userId: string, p: Provider, campaignId: string, when: string): Promise<R<{ scheduledFor: string }>> {
  const bad = scheduleProblem(when)
  if (bad) return { ok: false, error: bad }
  const row = await getCampaign(userId, campaignId)
  if (!row?.c.via || row.c.via.provider !== p) return { ok: false, error: `Put it in ${PROVIDER_NAME[p]} first.` }
  if (row.c.via.scheduledFor) return { ok: false, error: `It’s already scheduled. Change it in ${PROVIDER_NAME[p]}.` }
  const via = row.c.via
  const r = await run(userId, p, (c) => ADAPTERS[p].schedule(c, via.remoteId, when))
  if (!r.ok) return r
  await updateCampaign(campaignId, { via: { ...via, scheduledFor: r.scheduledFor }, sentAt: r.scheduledFor })
  await logActivity(userId, "email_campaign_scheduled", `Scheduled “${row.c.subject}” in ${PROVIDER_NAME[p]}`, "", { campaignId, provider: p, scheduledFor: r.scheduledFor })
  return { ok: true, scheduledFor: r.scheduledFor }
}

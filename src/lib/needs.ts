// "Ask at the moment of need" (owner decision 2026-11-29): the ONE server helper every surface
// uses to answer "what does this item need that's missing?" (Briefing, Social Studio, calendar,
// DraftSheet / ReadySheet, Email, Reviews, Google listing posts, the first-run screen), and the
// approvals that wait for a connection. Rules are pure: lib/needs-rules.ts.
//
//   connState(user)                  what's connected right now, from real state
//   needForItem(user, kind)          the Need for a piece of work, or null
//   holdForConnection(...)           the owner approved it, its connection is missing: keep the OK
//   releaseWaiting(userId, keys)     a connection was just made: send what was approved, as planned
//   waitingView(user)                "Approved, waiting for a connection" groups (Briefing, Tracking, badge)
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { getAgentSettings, saveAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { tierOf } from "@/lib/agent/setup"
import { hasMarketing, hasPro } from "@/lib/billing"
import { listAccounts, listPosts, savePost } from "@/lib/social/store"
import { PROVIDERS, providerConfigured } from "@/lib/social/types"
import { GA_SCOPE, LISTING_SCOPE, SEARCH_SCOPE, grantedScopes } from "@/lib/google-scopes"
import { gaScopeAllowed } from "@/lib/google"
import { can } from "@/lib/team/permissions"
import { getActor } from "@/lib/team/actor"
import {
  WAIT_ITEM, WAIT_KINDS, WAIT_NEED, addWaiting, blocked, dropWaiting, needFor, releasable, waitingBlocked,
  type ConnState, type ItemKind, type Need, type NeedKey, type SocialProviderKey, type WaitKind, type Waiting,
} from "@/lib/needs-rules"

export type { Need, ItemKind, NeedKey, Waiting, WaitKind } from "@/lib/needs-rules"

/** May the signed-in person connect accounts on this brand? (No request context, e.g. a cron: yes, it's the brand's own work.) */
export async function mayConnect(): Promise<boolean> {
  const a = await getActor().catch(() => null)
  return a ? can(a, "connect") : true
}

export async function connState(user: User, o: { settings?: AgentSettings; canConnect?: boolean } = {}): Promise<ConnState> {
  const pro = hasPro(user)
  const [s, integ, accounts, emails, canConnect] = await Promise.all([
    o.settings ?? getAgentSettings(user.id),
    db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gaPropertyId: true, gscSiteUrl: true } }),
    hasMarketing(user) ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    pro ? import("@/lib/email-integrations/store").then((m) => m.listIntegrations(user.id)).catch(() => []) : Promise.resolve([]),
    o.canConnect ?? mayConnect(),
  ])
  const scopes = grantedScopes(s.googleScopes, integ)
  return {
    tier: tierOf(user),
    canConnect,
    social: accounts.some((a) => a.status === "active"),
    socialOpen: (["meta", "linkedin", "linkedin_pages"] as SocialProviderKey[]).filter((p) => PROVIDERS.includes(p) && providerConfigured(p)),
    google: !!integ?.gmbLocationId,
    site: !!(s.wp || s.site?.platform),
    email: emails.length > 0,
    tracking: !!s.tracking?.on,
    search: !!integ?.gscSiteUrl,
    analytics: !!integ?.gaPropertyId,
    analyticsOpen: gaScopeAllowed(user.email),
    pick: { listing: scopes.includes(LISTING_SCOPE), search: scopes.includes(SEARCH_SCOPE), analytics: scopes.includes(GA_SCOPE) },
  }
}

/** What this item needs that's missing, or null. The same answer on every surface. */
export async function needForItem(user: User, kind: ItemKind, st?: ConnState): Promise<Need | null> {
  return needFor(kind, st ?? (await connState(user)))
}

/** Several kinds from one read of the state (a page that shows more than one kind of work). */
export async function needsFor<K extends ItemKind>(user: User, kinds: K[], st?: ConnState): Promise<Record<K, Need | null>> {
  const state = st ?? (await connState(user))
  return Object.fromEntries(kinds.map((k) => [k, needFor(k, state)])) as Record<K, Need | null>
}

async function titleOf(userId: string, kind: WaitKind, id: string): Promise<string | null> {
  if (kind === "social") {
    const r = await db.mockActivity.findFirst({ where: { id, userId, type: "social_post" }, select: { metadata: true } })
    const m = (r?.metadata ?? {}) as { title?: string | null; text?: string }
    return (m.title || m.text || "").slice(0, 90) || null
  }
  if (kind === "gbp") {
    const g = await db.gbpPost.findFirst({ where: { id, userId }, select: { content: true } })
    return g?.content.slice(0, 90) ?? null
  }
  if (kind === "review") {
    const r = await db.gmbReview.findFirst({ where: { id, userId }, select: { authorName: true } })
    return r ? `Reply to ${r.authorName}’s review`.slice(0, 90) : null
  }
  if (kind === "email") {
    const c = await import("@/lib/email-campaigns/store").then((m) => m.getCampaign(userId, id))
    return c ? `Email: ${c.c.subject}`.slice(0, 90) : null
  }
  const d = await db.mockActivity.findFirst({ where: { id, userId, type: "post_draft" }, select: { metadata: true } })
  return ((d?.metadata ?? {}) as { title?: string }).title?.slice(0, 90) ?? null
}

/**
 * The owner approved this piece but the place it goes isn't connected: keep the approval
 * ("Approved, waiting for a connection") and say what to connect. Nothing is published or
 * scheduled; `releaseWaiting` sends it as planned the moment the connection is made.
 */
export async function holdForConnection(user: User, kind: WaitKind, id: string, o: { /** No session (an email link): say whether this person may connect. */ canConnect?: boolean } = {}): Promise<{ waiting: Waiting; need: Need | null }> {
  const s = await getAgentSettings(user.id)
  const w: Waiting = { kind, id, at: new Date().toISOString(), title: await titleOf(user.id, kind, id).catch(() => null) }
  await saveAgentSettings(user.id, { waiting: addWaiting(s.waiting, w) })
  return { waiting: w, need: await needForItem(user, WAIT_ITEM[kind], await connState(user, { settings: s, canConnect: o.canConnect })) }
}

/** The answer every approval route gives when it kept the OK instead of publishing (200, nothing went out). */
export function heldBody(need: Need | null): { ok: true; waiting: true; at: null; need: Need | null; message: string } {
  return { ok: true, waiting: true, at: null, need, message: need?.held ?? "Approved. It goes out as soon as its connection is made." }
}

/** The owner changed their mind (Undo): the piece goes back to a plain draft. */
export async function dropHeld(userId: string, kind: WaitKind, id: string): Promise<void> {
  const s = await getAgentSettings(userId)
  if (s.waiting?.some((w) => w.kind === kind && w.id === id)) await saveAgentSettings(userId, { waiting: dropWaiting(s.waiting, kind, id) })
}

const PAYOFF_NEED: Record<string, NeedKey> = { google: "google", site: "site", social: "social", email: "email" }
const GONE = /isn’t here any more|isn’t a draft any more/

type Sent = { ok: true } | { ok: false; error: string; /** Its connection still isn't usable: it keeps waiting. */ still?: boolean }
/** One approved piece through its usual approval path. Nothing new is decided here: the owner already said yes. */
async function sendWaiting(userId: string, w: Waiting): Promise<Sent> {
  if (w.kind === "review") {
    // The reply the owner approved (their edit was kept as the newest draft) is posted to Google.
    const r = await import("@/lib/approvals").then((m) => m.approveReviewReply(userId, w.id))
    return r.ok ? { ok: true } : { ok: false, error: r.error, still: !!r.need }
  }
  if (w.kind === "email") {
    // Into their platform as a DRAFT, never scheduled or sent: they press send there.
    const { readyPlatform, pushCampaign } = await import("@/lib/email-integrations/client")
    const p = await readyPlatform(userId)
    if (!p) return { ok: false, error: "Pick the list it goes to first.", still: true }
    const r = await pushCampaign(userId, p, w.id)
    return r.ok ? { ok: true } : { ok: false, error: r.error, still: /Pick which list|Connect .* first/.test(r.error) }
  }
  const { scheduleMade } = await import("@/lib/workspace/schedule")
  const r = await scheduleMade(userId, w.kind, w.id, false)
  return r.ok ? { ok: true } : { ok: false, error: r.error, still: !!r.need }
}

/**
 * A connection was just made (every connect callback runs its payoff, lib/agent/payoff.ts):
 * approved pieces that waited for it go out through the usual approval path, as planned (social
 * keeps its planned day, Google at its next run, a page publishes). Social drafts written before
 * any account existed are pointed at the new accounts. A piece that can't go (a banned word, a
 * [placeholder]) goes back to its usual queue with the reason on record.
 */
export async function releaseWaiting(userId: string, keys: string[]): Promise<{ sent: number; kept: number; byKind: Partial<Record<WaitKind, number>> }> {
  const byKind: Partial<Record<WaitKind, number>> = {}
  const made = keys.map((k) => PAYOFF_NEED[k]).filter((k): k is NeedKey => !!k)
  if (!made.length) return { sent: 0, kept: 0, byKind }
  if (made.includes("social")) await adoptAccounts(userId).catch((e) => console.error("[needs] adopt", e instanceof Error ? e.message : e))
  const s = await getAgentSettings(userId)
  const todo = releasable(s.waiting, made)
  if (!todo.length) return { sent: 0, kept: 0, byKind }
  let sent = 0, kept = 0
  const problems: string[] = []
  let list = s.waiting ?? []
  for (const w of todo) {
    const r: Sent = await sendWaiting(userId, w).catch((e) => ({ ok: false as const, error: e instanceof Error ? e.message : "It didn’t go through." }))
    // What was connected can't take it yet (the custom script can't publish a page; an email
    // platform with no list picked): the approval keeps waiting, nothing is lost.
    if (!r.ok && r.still) continue
    // Connected now, so it no longer waits on a connection either way: sent, or back in its
    // usual "ready for your OK" queue with the reason on record.
    list = dropWaiting(list, w.kind, w.id)
    if (r.ok) { sent++; byKind[w.kind] = (byKind[w.kind] ?? 0) + 1 }
    else if (!GONE.test(r.error)) { kept++; problems.push(`${w.title ?? "One item"}: ${r.error}`.slice(0, 240)) }
  }
  await saveAgentSettings(userId, { waiting: list })
  if (sent || kept) await db.mockActivity.create({ data: { userId, type: "waiting_released", title: `Sent ${sent} approved item${sent === 1 ? "" : "s"} that waited for a connection`, metadata: { sent, kept, problems, keys: made } } }).catch(() => null)
  return { sent, kept, byKind }
}

/** Posts written before any social account was connected have nowhere to go: give them the active accounts. Drafts and waiting posts only. */
async function adoptAccounts(userId: string): Promise<void> {
  const [accounts, posts] = await Promise.all([listAccounts(userId), listPosts(userId, 60)])
  const active = accounts.filter((a) => a.status === "active").map((a) => a.id)
  if (!active.length) return
  for (const p of posts) {
    if (p.status !== "draft" || p.accountIds.length) continue
    await savePost(userId, { ...p, accountIds: active })
  }
}

export type WaitingGroup = { need: Need; items: Waiting[] }
/** Approved work still blocked by a missing connection, grouped by what to connect. */
export async function waitingView(user: User, st?: ConnState, settings?: AgentSettings): Promise<WaitingGroup[]> {
  const s = settings ?? (await getAgentSettings(user.id))
  if (!s.waiting?.length) return []
  const state = st ?? (await connState(user, { settings: s }))
  const open = blocked(s.waiting, state)
  // One group per connection: a Google update and a review reply both wait for the listing.
  const groups: WaitingGroup[] = []
  for (const kind of WAIT_KINDS) {
    const items = open.filter((w) => w.kind === kind)
    if (!items.length) continue
    const same = groups.find((g) => g.need.key === WAIT_NEED[kind])
    if (same) { same.items.push(...items); continue }
    const need = needFor(WAIT_ITEM[kind], state)
    if (need) groups.push({ need, items })
  }
  return groups
}

/** How many approved pieces a missing connection is holding back (the sidebar badge). Settings only: no outside calls. */
export function waitingCount(s: AgentSettings, st: Pick<ConnState, "social" | "google" | "site"> & { /** Not known without a read: an email only waits while its platform can't take it, so it counts. */ email?: boolean }): number {
  return waitingBlocked(s.waiting, { ...st, email: st.email ?? false })
}

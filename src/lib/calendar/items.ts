// Everything scheduled or published, across channels, for the content calendar. Real rows only:
//   social   social_post (lib/social/store), one item per post, per platform it goes to
//   google   GbpPost (scheduled by the week run / approvals, published by /api/cron/due + gbp-posts)
//   website  post_draft rows (scheduled site posts, published by /api/cron/site-posts)
//   email    email_campaign rows handed to the business’s email platform (it sends them; not movable)
// Drafts with no time sit in the "waiting" tray; dropping one on the calendar schedules it.
import { hasPlaceholders } from "@/lib/brackets" // site posts: Markdown links are not placeholders
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { hasMarketing, hasPro } from "@/lib/billing"
import { getAgentSettings, type AgentSettings } from "@/lib/agent/settings"
import { consentCurrent } from "@/lib/auto-approve-text"
import { listAccounts } from "@/lib/social/store"
import type { SocialPlatform, SocialPost } from "@/lib/social/types"
import { PLATFORM_NAME } from "@/lib/social/types"
import { listCampaigns } from "@/lib/email-campaigns/store"
import { PROVIDER_NAME } from "@/lib/email-integrations/types"
import { imageUrl } from "@/lib/images"
import { mdPlain } from "@/lib/markdown"
import { headlineOf, short } from "@/lib/workspace/common"
import { statsLine } from "@/lib/social/stats"
import { windowEndFor } from "./rules"
import type { Channel } from "./best-time"

export type CalKind = "social" | "gbp" | "site" | "email"
export type CalStatus = "scheduled" | "planned" | "draft" | "published" | "failed" | "sending" | "handed"
export type CalItem = {
  key: string
  kind: CalKind
  id: string
  channels: Channel[]
  title: string
  text: string
  image: string | null
  status: CalStatus
  /** ISO time it goes out / went out; null = waiting in the tray. */
  at: string | null
  movable: boolean
  /** Why it can't be moved (shown in the picker). */
  why: string | null
  /** The only thing in the way is a missing connection: the picker shows the shared ask (lib/needs.ts). */
  needKind?: "social" | "gbp" | "site" | null
  ownerOk: boolean
  /** Autopilot stop window end, when one applies (scheduled by Autopilot, not yet OK'd by the owner). */
  windowEnd: string | null
  links: { label: string; url: string }[]
  result: string | null
}

const BRACKETS = /\[[^\]]{2,}\]/
const WAITING_DAYS = 45

type SiteMeta = { title?: string; markdown?: string; status?: string; scheduledFor?: string; publishedAt?: string; url?: string; imageId?: string | null; ownerOk?: boolean; stopUntil?: string | null; scheduleError?: string | null }

export const autopilotOn = (s: AgentSettings) => !!(s.autoApprove && consentCurrent(s))

/** GbpPost has no metadata column: the ids the owner OK'd on the calendar live in settings. */
export const gbpOk = (s: AgentSettings, id: string) => !!s.calendar?.okGbp?.includes(id)

/** Social posts with their row's createdAt (the stop-window fallback). */
export async function socialRows(userId: string, take = 200, id?: string): Promise<(SocialPost & { createdAt: Date })[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: "social_post", ...(id ? { id } : {}) }, orderBy: { createdAt: "desc" }, take })
  return rows.map((r) => ({ ...(r.metadata as Omit<SocialPost, "id">), id: r.id, createdAt: r.createdAt }))
}

export async function calendarItems(user: User, from: Date, to: Date): Promise<CalItem[]> {
  const userId = user.id
  const pro = hasPro(user)
  const marketing = hasMarketing(user)
  const [s, accounts, posts, gbp, drafts, campaigns, integ] = await Promise.all([
    getAgentSettings(userId),
    marketing ? listAccounts(userId).catch(() => []) : Promise.resolve([]),
    marketing ? socialRows(userId).catch(() => []) : Promise.resolve([]),
    db.gbpPost.findMany({
      where: { userId, OR: [{ scheduledFor: { gte: from, lte: to } }, { postedAt: { gte: from, lte: to } }, { status: "draft", scheduledFor: null, createdAt: { gte: new Date(Date.now() - WAITING_DAYS * 86_400_000) } }] },
      orderBy: { createdAt: "desc" }, take: 200,
    }),
    db.mockActivity.findMany({ where: { userId, type: "post_draft" }, orderBy: { createdAt: "desc" }, take: 150, select: { id: true, createdAt: true, metadata: true } }),
    pro ? listCampaigns(userId, 40).catch(() => []) : Promise.resolve([]),
    db.integration.findUnique({ where: { userId }, select: { gmbAccountId: true, gmbLocationId: true } }),
  ])
  const inRange = (iso: string | null | undefined) => { if (!iso) return false; const t = Date.parse(iso); return t >= from.getTime() && t <= to.getTime() }
  const recent = (d: Date) => Date.now() - d.getTime() < WAITING_DAYS * 86_400_000
  const auto = autopilotOn(s)
  const out: CalItem[] = []
  const byId = new Map(accounts.map((a) => [a.id, a]))

  // Social
  for (const p of posts) {
    const plats = Array.from(new Set(p.accountIds.map((id) => byId.get(id)?.platform).filter((x): x is SocialPlatform => !!x)))
    const done = p.status === "published" || p.status === "partial"
    const at = done ? p.publishedAt ?? p.scheduledFor ?? null : p.scheduledFor ?? null
    const status: CalStatus = done ? "published" : p.status === "failed" ? "failed" : p.status === "publishing" ? "sending" : p.status === "scheduled" ? "scheduled" : at ? "planned" : "draft"
    if (at ? !inRange(at) : !(status === "draft" && recent(p.createdAt))) continue
    const waitingOk = status === "scheduled" || status === "planned" || status === "draft"
    const why = !waitingOk ? (done ? "It already went out." : status === "sending" ? "It’s going out right now." : "It didn’t post. Open Social Studio and I’ll try again.") : !plats.length ? "Connect a social account and I’ll post it." : null
    const ok = (p.results ?? []).filter((r) => r.ok)
    const stats = ok.map((r) => { const l = statsLine(r.stats, r.platform); return l && ok.length > 1 ? `${PLATFORM_NAME[r.platform]}: ${l}` : l }).filter(Boolean)
    out.push({
      key: `social:${p.id}`, kind: "social", id: p.id, channels: plats.length ? plats : ["facebook"],
      title: p.title?.trim() || headlineOf(p.text), text: short(p.text, 220), image: p.imageId ? imageUrl(p.imageId) : null,
      status, at, movable: !why, why, needKind: why?.startsWith("Connect a social account") ? "social" : null, ownerOk: !!p.ownerOk,
      windowEnd: status === "scheduled" && auto && !p.ownerOk ? new Date(windowEndFor(p.stopUntil, p.createdAt)).toISOString() : null,
      links: ok.filter((r) => r.url).map((r) => ({ label: PLATFORM_NAME[r.platform], url: r.url! })),
      result: stats.length ? stats.join(" · ") : null,
    })
  }

  // Google listing
  const listing = !!(integ?.gmbAccountId && integ.gmbLocationId)
  for (const g of gbp) {
    const done = g.status === "posted"
    const at = done ? (g.postedAt ?? g.scheduledFor)?.toISOString() ?? null : g.scheduledFor?.toISOString() ?? null
    const status: CalStatus = done ? "published" : g.status === "failed" ? "failed" : g.status === "scheduled" ? "scheduled" : at ? "planned" : "draft"
    if (at ? !inRange(at) : !(status === "draft" && recent(g.createdAt))) continue
    const why = done ? "It already went out." : status === "failed" ? "Google didn’t accept it. Open it in chat to fix it." : !marketing ? "Google listing posts come with a paid plan." : !listing ? "Connect your Google listing and I’ll post it." : BRACKETS.test(g.content) ? "It has [bracketed] facts only you know. Fill them in and it’s ready." : null
    const ok = gbpOk(s, g.id)
    out.push({
      key: `gbp:${g.id}`, kind: "gbp", id: g.id, channels: ["google"], title: headlineOf(g.content), text: short(g.content, 220), image: null,
      status, at, movable: !why, why, needKind: why?.startsWith("Connect your Google listing") ? "gbp" : null, ownerOk: ok,
      windowEnd: status === "scheduled" && auto && !ok ? new Date(windowEndFor(null, g.createdAt)).toISOString() : null,
      links: [], result: null,
    })
  }

  // Website posts
  const site = !!(s.wp || s.site)
  let waitingSite = 0
  for (const r of drafts) {
    const m = (r.metadata ?? {}) as SiteMeta
    const done = m.status === "published"
    // Published rows from before 2026-11-28 have no publishedAt: their schedule time, else when the draft was made.
    const at = done ? m.publishedAt ?? m.scheduledFor ?? r.createdAt.toISOString() : m.status === "scheduled" ? m.scheduledFor ?? null : null
    const status: CalStatus = done ? "published" : m.status === "scheduled" ? "scheduled" : "draft"
    if (at ? !inRange(at) : !(status === "draft" && m.status === "ready" && recent(r.createdAt) && waitingSite++ < 12)) continue
    const why = done ? "It’s already live." : !site ? "Connect your website and I’ll publish it there." : hasPlaceholders(m.markdown ?? "") ? "This draft has [bracketed] facts only you know. Fill them in and it’s ready." : null
    out.push({
      key: `site:${r.id}`, kind: "site", id: r.id, channels: ["site"], title: m.title?.trim() || "New post", text: short(mdPlain(m.markdown ?? "").replace(/^\s*[-*+]\s+/gm, "").replace(/\s+/g, " ").trim(), 220), image: m.imageId ? imageUrl(m.imageId) : null,
      status, at, movable: !why, why, needKind: why?.startsWith("Connect your website") ? "site" : null, ownerOk: !!m.ownerOk,
      windowEnd: status === "scheduled" && auto && !m.ownerOk ? new Date(windowEndFor(m.stopUntil, r.createdAt)).toISOString() : null,
      links: done && m.url ? [{ label: "Live post", url: m.url }] : [], result: m.scheduleError && status === "draft" ? `Didn’t publish. ${m.scheduleError}` : null,
    })
  }

  // Email: I never send customer emails (owner decision 2026-11-28). A handed-off email shows at the
  // time the owner picked in their platform ("Scheduled in Mailchimp"), else at the hand-off
  // ("Handed to Mailchimp"); a draft waits in the tray. None can be moved here.
  for (const r of campaigns) {
    const c = r.c
    const tool = c.via ? PROVIDER_NAME[c.via.provider] ?? "your email platform" : null
    const at = c.via ? c.via.scheduledFor ?? c.via.at : null
    const status: CalStatus = c.via ? (c.via.scheduledFor ? "scheduled" : "handed") : "draft"
    if (at ? !inRange(at) : !(status === "draft" && recent(r.createdAt))) continue
    const why = c.via
      ? (c.via.scheduledFor ? `${tool} sends it at this time. Change it in ${tool}.` : `It waits in ${tool} as a draft. Send or schedule it there.`)
      : !s.emailOutreach?.address ? "Add your business mailing address and it’s ready. The law requires one on every email." : "Put it in your email platform from Email & Flows. You pick the time there."
    out.push({
      key: `email:${r.id}`, kind: "email", id: r.id, channels: ["email"], title: c.subject, text: short(c.preview || c.paragraphs?.[0] || "", 220), image: null,
      status, at, movable: false, why, ownerOk: status === "scheduled", windowEnd: null,
      links: c.via?.url ? [{ label: `Open in ${tool}`, url: c.via.url }] : [],
      result: c.via ? (c.via.scheduledFor ? `Scheduled in ${tool} for “${c.via.listName}”` : `Handed to ${tool} for “${c.via.listName}”`) : null,
    })
  }

  return out.sort((a, b) => (a.at ? Date.parse(a.at) : Infinity) - (b.at ? Date.parse(b.at) : Infinity))
}

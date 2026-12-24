// What the workspace shell needs on every page: sidebar badges, the status island and the
// chat greeting. Cheap DB reads only (no outside calls), so every page stays fast.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { getAgentSettings } from "@/lib/agent/settings"
import { hasGrowth, hasMarketing, hasPro, isComped } from "@/lib/billing"
import { listAccounts, listPosts } from "@/lib/social/store"
import { listIntegrations } from "@/lib/email-integrations/store"
import { getAccess } from "@/lib/metaads/store"
import { getGadsAccount } from "@/lib/gads/store"
import { healthItems } from "@/lib/tracking-health"
import { eventDays } from "@/lib/tracking-events"
import { getDone } from "./briefing"
import { blockingCount } from "@/lib/needs-rules"
import { waitingCount } from "@/lib/needs"
import { scheduledSitePosts } from "./site-posts"
import { PRO_RE } from "@/lib/agent/autopilot"
import { consentCurrent } from "@/lib/auto-approve-text"
import type { Role } from "@/lib/team/permissions"

export type ShellData = {
  businessName: string
  firstName: string | null
  pro: boolean
  /** Any paid plan or a comped account: social posts, Google posts and review replies (lib/billing.ts hasMarketing). */
  marketing: boolean
  /** Pro plan or higher by plan name (auto-publishing Google + website posts). */
  planPro: boolean
  growth: boolean
  /** Every feature at no charge (founder / staff accounts): the plan reads "Full access", like billing. */
  comped?: boolean
  autopilot: boolean
  /** Autopilot is on under an older declaration wording: ask again (lib/auto-approve-text.ts). */
  consentStale: boolean
  /** Scheduled posts in the next 7 days. */
  goingOut: number
  socialScheduled: number
  channels: number
  /** Lead-tracking checks that pass / all (Pro and up with tracking on), else null. */
  signals: { ok: number; total: number } | null
  /** Only what blocks work the owner approved: approvals waiting for a connection, and an expired social login with posts scheduled behind it. Optional connections never count (lib/needs-rules.ts blockingCount). */
  trackingNeeds: number
  doneThisWeek: number
  /** The signed-in person's role on this brand (lib/team): "owner" unless they're a team member. */
  role: Role
}

export async function getShellData(user: User, viewer?: { role: Role; name: string | null; email: string | null }): Promise<ShellData> {
  const pro = hasPro(user)
  const marketing = hasMarketing(user)
  const growth = hasGrowth(user)
  const week = new Date(Date.now() + 7 * 86_400_000)
  const [s, integ, accounts, posts, gbpSoon, emailTools, meta, gacc, done] = await Promise.all([
    getAgentSettings(user.id),
    db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gaPropertyId: true, gscSiteUrl: true } }),
    marketing ? listAccounts(user.id).catch(() => []) : Promise.resolve([]),
    marketing ? listPosts(user.id, 30).catch(() => []) : Promise.resolve([]),
    db.gbpPost.count({ where: { userId: user.id, status: "scheduled", scheduledFor: { gte: new Date(), lte: week } } }),
    pro ? listIntegrations(user.id).catch(() => []) : Promise.resolve([]),
    growth ? getAccess(user.id).catch(() => null) : Promise.resolve(null),
    growth ? getGadsAccount(user.id).catch(() => null) : Promise.resolve(null),
    getDone(user.id).then((d) => d.length).catch(() => 0),
  ])
  const sitePosts = (await scheduledSitePosts(user.id).catch(() => [])).filter((p) => Date.parse(p.m.scheduledFor!) < week.getTime()).length
  const socialScheduled = posts.filter((p) => p.status === "scheduled" && p.scheduledFor && Date.parse(p.scheduledFor) > Date.now() && Date.parse(p.scheduledFor) < week.getTime()).length
  const channels = [
    !!integ?.gmbLocationId,
    !!(integ?.gaPropertyId || integ?.gscSiteUrl),
    !!(s.wp || s.site?.platform || s.tagSeen || s.tagCheck?.inHtml),
    accounts.length > 0,
    emailTools.some((t) => !!t.list && t.status !== "broken"),
    !!meta,
    !!gacc?.customerId,
  ].filter(Boolean).length
  let signals: ShellData["signals"] = null
  if (pro && s.tracking?.on) {
    const items = healthItems(s, s.tracking.check, await eventDays(user.id, 30).catch(() => [])).filter((i) => !i.soft)
    if (items.length) signals = { ok: items.filter((i) => i.ok).length, total: items.length }
  }
  return {
    businessName: user.businessName?.trim() || user.websiteUrl || "your business",
    // A team member is greeted by their own name, never the owner's.
    firstName: viewer && viewer.role !== "owner" ? viewer.name?.trim().split(/\s+/)[0] || null : user.fullName?.trim().split(/\s+/)[0] || null,
    pro,
    marketing,
    comped: isComped(user.email),
    planPro: PRO_RE.test(user.plan),
    growth,
    autopilot: !!s.autoApprove,
    consentStale: !!s.autoApprove && !consentCurrent(s),
    goingOut: socialScheduled + gbpSoon + sitePosts,
    socialScheduled,
    channels,
    signals,
    doneThisWeek: done,
    trackingNeeds: blockingCount({
      waiting: waitingCount(s, { social: accounts.some((a) => a.status === "active"), google: !!integ?.gmbLocationId, site: !!(s.wp || s.site?.platform) }),
      brokenWithScheduled: socialScheduled > 0 && accounts.some((a) => a.status === "expired" || (!!a.expiresAt && Date.parse(a.expiresAt) < Date.now() && !a.refreshEnc)) ? 1 : 0,
    }),
    role: viewer?.role ?? "owner",
  }
}

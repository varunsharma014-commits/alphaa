// ONE place that turns "yes, send this" into the existing publish paths, for the surfaces that are
// not a button on a page: the chat's confirm chip (lib/chat) and the email approve links
// (/approve → POST /api/agent/approve) for social posts, customer emails and the week's plan.
// It adds no new way to publish: every branch calls the same helper the page button calls
// (scheduleMade, approve, moveItem, pushCampaign), so plan gates, quotas, banned words, the
// originality check and "Approved, waiting for a connection" behave exactly as on the page.
// Team roles are the CALLER's job (goLive / requireCan) before this runs.
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { hasPro, hasMarketing } from "@/lib/billing"
import { approve } from "@/lib/approvals"
import { scheduleMade } from "@/lib/workspace/schedule"
import { moveItem } from "@/lib/calendar/move"
import { getPost, savePost } from "@/lib/social/store"
import { holdSitePost } from "@/lib/workspace/site-posts"
import { getAgentSettings } from "@/lib/agent/settings"
import { holdForConnection, type Need } from "@/lib/needs"
import { WEEK_RUN, type WeekRun } from "@/lib/agent/week"
import { publishableWithoutBlanks } from "@/lib/brackets"
import { planTargets } from "./plan-targets"

export type GoKind = "social" | "gbp" | "site" | "review" | "email"
export const GO_KINDS: GoKind[] = ["social", "gbp", "site", "review", "email"]

export type GoResult =
  | { ok: true; waiting?: false; said: string; url?: string | null; at?: string | null }
  /** Approved, but the place it goes isn't connected: the OK is kept (lib/needs.ts). */
  | { ok: true; waiting: true; need: Need | null; said: string }
  | { ok: false; error: string; status: number; banned?: string; quota?: boolean }

const whenText = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" }) : "soon")

/** A customer email: into their own email platform as a DRAFT (never sent or scheduled by me). */
async function approveEmail(user: User, id: string, o: { canConnect?: boolean }): Promise<GoResult> {
  if (!hasPro(user)) return { ok: false, error: "Email to your customers comes with the Pro plan.", status: 403 }
  const [{ getCampaign }, { readyPlatform, pushCampaign }, s] = await Promise.all([import("@/lib/email-campaigns/store"), import("@/lib/email-integrations/client"), getAgentSettings(user.id)])
  const row = await getCampaign(user.id, id)
  if (!row || row.c.status !== "draft" || row.c.via) return { ok: false, error: "That email isn’t a draft any more.", status: 409 }
  if (!s.emailOutreach?.address?.trim()) return { ok: false, error: "I need your business mailing address first. The law requires it on every marketing email.", status: 409 }
  const p = await readyPlatform(user.id)
  if (!p) {
    const held = await holdForConnection(user, "email", id, o.canConnect === undefined ? {} : { canConnect: o.canConnect })
    return { ok: true, waiting: true, need: held.need, said: held.need?.held ?? "Approved. It goes into your email platform as soon as one is connected." }
  }
  const r = await pushCampaign(user.id, p, id)
  if (!r.ok) return { ok: false, error: r.error, status: 409 }
  return { ok: true, said: `Done. It’s in your email platform as a draft for “${r.listName}”. You press send there.`, url: r.url }
}

/**
 * Approve one finished item. `at` (ISO) = the owner picked a time (calendar rules apply, the tap
 * is their OK); none = the usual path of the "Schedule" / "Approve" button.
 */
export async function approveItem(user: User, kind: GoKind, id: string, o: { at?: string | null; canConnect?: boolean; trim?: boolean } = {}): Promise<GoResult> {
  const hold = async (wk: GoKind): Promise<GoResult> => {
    const held = await holdForConnection(user, wk, id, o.canConnect === undefined ? {} : { canConnect: o.canConnect })
    return { ok: true, waiting: true, need: held.need, said: held.need?.held ?? "Approved. It goes out as soon as its connection is made." }
  }
  if (kind === "email") return approveEmail(user, id, o)
  if (kind === "review") {
    const r = await approve(user.id, "review", id)
    if (r.ok) return { ok: true, said: "Posted. Your reply is live on your Google listing." }
    if (r.need) return hold("review")
    return { ok: false, error: r.error, status: r.quota ? 429 : 409, banned: r.banned, quota: r.quota }
  }
  if ((kind === "social" || kind === "gbp") && !hasMarketing(user)) return { ok: false, error: kind === "social" ? "Social media comes with a paid plan." : "Google posts come with the Pro plan.", status: 403 }
  // "Publish without those lines": save the post without its [blanks] first (the original stays in its
  // history), so the saved draft is exactly what goes out.
  if (kind === "site" && o.trim) {
    const { getDraft, saveDraftText } = await import("@/lib/draft-versions")
    const d = await getDraft(user.id, id)
    if (!d) return { ok: false, error: "That post isn’t here any more.", status: 404 }
    const t = d.status === "published" ? null : publishableWithoutBlanks({ title: d.title, markdown: d.markdown })
    if (t) {
      const saved = await saveDraftText(user.id, id, { ...t, by: "owner" })
      if (!saved.ok) return { ok: false, error: saved.error, status: saved.status }
    }
  }
  if (o.at) {
    const r = await moveItem(user, kind, id, o.at, true)
    if (r.ok) return { ok: true, said: `Done. It’s set for ${whenText(r.at)}.`, at: r.at }
    return { ok: false, error: r.error, status: r.status ?? 409 }
  }
  const r = await scheduleMade(user.id, kind, id, false)
  // An approved social post counts for its image's layout and style (lib/image-style/store.ts).
  if (r.ok && kind === "social") void getPost(user.id, id).then((p) => (p?.imageId ? import("@/lib/image-style/store").then((m) => m.feedbackForImage(user.id, p.imageId!, true)) : null)).catch(() => null)
  if (r.ok) return { ok: true, said: r.url ? "Done. It’s live." : r.at ? `Approved. It goes out ${whenText(r.at)}.` : "Approved.", url: r.url ?? null, at: r.at }
  if (r.need) return hold(kind)
  return { ok: false, error: r.error, status: r.quota ? 429 : 409, banned: r.banned, quota: r.quota }
}

/** Stop a scheduled item (back to a draft, nothing goes out) or put it back. Same rules as POST /api/workspace/hold. */
export async function holdItem(user: User, kind: "social" | "gbp" | "site", id: string, op: "stop" | "undo"): Promise<{ ok: true; status: string; scheduledFor?: string | null } | { ok: false; error: string; status: number }> {
  const soon = () => new Date(Date.now() + 5 * 60_000)
  if (kind === "site") {
    const r = await holdSitePost(user.id, id, op)
    return r.ok ? { ok: true, status: r.status } : { ok: false, error: r.error, status: 409 }
  }
  if (kind === "social") {
    if (!hasMarketing(user)) return { ok: false, error: "Social media comes with a paid plan.", status: 403 }
    const p = await getPost(user.id, id)
    if (!p) return { ok: false, error: "That post isn’t here any more.", status: 404 }
    if (op === "stop") {
      if (p.status !== "scheduled") return { ok: false, error: p.status === "published" ? "It already went out." : "It isn’t scheduled any more, so there’s nothing to stop. Refresh to see where it is.", status: 409 }
      p.status = "draft"
    } else {
      if (p.status !== "draft") return { ok: false, error: "It isn’t on hold any more. Refresh to see where it is.", status: 409 }
      p.status = "scheduled"
      if (!p.scheduledFor || Date.parse(p.scheduledFor) < Date.now()) p.scheduledFor = soon().toISOString()
    }
    await savePost(user.id, p)
    return { ok: true, status: p.status, scheduledFor: p.scheduledFor }
  }
  const g = await db.gbpPost.findFirst({ where: { id, userId: user.id }, select: { id: true, status: true, scheduledFor: true } })
  if (!g) return { ok: false, error: "That update isn’t here any more.", status: 404 }
  if (op === "stop") {
    if (g.status !== "scheduled") return { ok: false, error: g.status === "posted" ? "It already went out." : "It isn’t scheduled any more, so there’s nothing to stop. Refresh to see where it is.", status: 409 }
    // Updating only where it's still scheduled, so a cron run that just published it wins.
    const r = await db.gbpPost.updateMany({ where: { id: g.id, status: "scheduled" }, data: { status: "draft" } })
    if (!r.count) return { ok: false, error: "It already went out.", status: 409 }
    return { ok: true, status: "draft" }
  }
  if (g.status !== "draft") return { ok: false, error: "It isn’t on hold any more. Refresh to see where it is.", status: 409 }
  const at = g.scheduledFor && g.scheduledFor > new Date() ? g.scheduledFor : soon()
  await db.gbpPost.update({ where: { id: g.id }, data: { status: "scheduled", scheduledFor: at } })
  return { ok: true, status: "scheduled", scheduledFor: at.toISOString() }
}

export { planTargets, type PlanTarget } from "./plan-targets"

export type PlanResult = { ok: true; done: number; problems: string[]; waiting: number; needs: Need[] } | { ok: false; error: string; status: number }
/**
 * "Approve this week's plan": every item of the run that waits for an OK goes through the usual
 * path (scheduleMade): social posts keep their planned day, Google posts go out on the next run,
 * pages publish now. A missing connection keeps the OK waiting (lib/needs.ts), as on the Briefing.
 */
export async function approvePlan(user: User, runId: string, o: { canConnect?: boolean } = {}): Promise<PlanResult> {
  const row = await db.mockActivity.findFirst({ where: { id: runId, userId: user.id, type: WEEK_RUN } })
  if (!row) return { ok: false, error: "That plan isn’t here any more.", status: 404 }
  const run = row.metadata as WeekRun
  let done = 0
  let waiting = 0
  const problems: string[] = []
  const needs: Need[] = []
  const targets = new Map(planTargets(run).map((t) => [t.id, t]))
  for (const it of run.items ?? []) {
    const target = targets.get((it.kind === "social" ? it.socialId : it.kind === "google" ? it.postId : it.draftId) ?? "")
    if (!target) continue
    const r = await scheduleMade(user.id, target.kind, target.id, false)
    if (r.ok) {
      done++
      // Keep the run's record in step, so the Briefing doesn't ask again.
      if (target.kind === "social") it.socialStatus = "scheduled"
      it.status = target.kind === "site" ? "published" : "scheduled"
    } else if (r.need) {
      const h = await holdForConnection(user, target.kind, target.id, o.canConnect === undefined ? {} : { canConnect: o.canConnect })
      waiting++
      if (h.need && !needs.some((n) => n.key === h.need!.key)) needs.push(h.need)
    } else problems.push(`${it.title}: ${r.error}`)
  }
  if (done) await db.mockActivity.update({ where: { id: row.id }, data: { metadata: run as object } })
  return { ok: true, done, problems, waiting, needs }
}

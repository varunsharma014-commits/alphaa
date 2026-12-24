// Rescheduling from the content calendar (drag-and-drop or the date/time picker). Writes the REAL
// time the publishers use: social_post.scheduledFor (/api/cron/social-publish), GbpPost.scheduledFor
// (/api/cron/due + gbp-posts) and post_draft metadata.scheduledFor (/api/cron/site-posts). Emails
// can't be moved: the business's own email platform sends them. Rules in rules.ts: no past times,
// the Autopilot stop window needs the owner's explicit OK to cut short, and a move is the owner's
// OK when Autopilot is off or the item was waiting for them.
import { hasPlaceholders } from "@/lib/brackets" // site posts: Markdown links are not placeholders
import type { User } from "@prisma/client"
import { db } from "@/lib/db"
import { hasMarketing } from "@/lib/billing"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { savePost } from "@/lib/social/store"
import { decideMove, windowEndFor } from "./rules"
import { autopilotOn, gbpOk, socialRows, type CalKind } from "./items"
import { calendarTz, whenLabel } from "./tz"
import { gateSocialStep } from "@/lib/social-os/run"

export type MoveResult =
  | { ok: true; at: string; approved: boolean }
  | { ok: false; error: string; needsOk?: boolean; earliest?: string | null; status?: number }

const BRACKETS = /\[[^\]]{2,}\]/

export async function moveItem(user: User, kind: CalKind, id: string, atIso: string, confirm = false): Promise<MoveResult> {
  const userId = user.id
  const s = await getAgentSettings(userId)
  const tz = calendarTz(user, s.calendar).tz
  const target = Date.parse(atIso)
  const now = Date.now()
  const auto = autopilotOn(s)
  const label = (t: number) => whenLabel(t, tz)
  const decide = (status: "draft" | "scheduled", ownerOk: boolean, windowEnd: number | null, currentAt: number | null) => {
    // Moving later never shortens the time the owner has to stop it.
    const end = windowEnd != null && currentAt != null ? Math.min(windowEnd, currentAt) : windowEnd
    return decideMove({ now, target, autopilotOn: auto, status, ownerOk, windowEnd: end, confirm }, label)
  }
  const refuse = (d: Exclude<ReturnType<typeof decideMove>, { ok: true }>): MoveResult => ({ ok: false, error: d.message, needsOk: d.reason === "window", earliest: d.earliest ? new Date(d.earliest).toISOString() : null, status: d.reason === "window" ? 409 : 400 })
  const at = new Date(target).toISOString()

  if (kind === "social") {
    if (!hasMarketing(user)) return { ok: false, error: "Social media comes with a paid plan.", status: 403 }
    const [p] = await socialRows(userId, 1, id)
    if (!p) return { ok: false, error: "That post isn’t here any more.", status: 404 }
    if (p.status !== "draft" && p.status !== "scheduled") return { ok: false, error: p.status === "published" || p.status === "partial" ? "It already went out." : "It can’t be moved right now.", status: 409 }
    if (!p.accountIds.length) return { ok: false, error: "Connect a social account and I’ll post it.", status: 409 }
    const cur = p.scheduledFor ? Date.parse(p.scheduledFor) : null
    const d = decide(p.status, !!p.ownerOk, p.status === "scheduled" ? windowEndFor(p.stopUntil, p.createdAt) : null, p.status === "scheduled" ? cur : null)
    if (!d.ok) return refuse(d)
    const { createdAt: _c, ...post } = p
    void _c
    // SOCIAL-OS v1.0 gate (lib/social-os): moving a post may not break the plan's weekly cap or the 36 hours.
    const sg = await gateSocialStep("schedule", userId, post, { ownerOk: d.ownerOk || !!p.ownerOk, at }).catch(() => null)
    if (sg?.block) return { ok: false, error: sg.block, status: 409 }
    await savePost(userId, { ...post, status: "scheduled", scheduledFor: at, ownerOk: d.ownerOk || !!p.ownerOk })
    return { ok: true, at, approved: d.approves }
  }

  if (kind === "gbp") {
    if (!hasMarketing(user)) return { ok: false, error: "Google listing posts come with a paid plan.", status: 403 }
    const g = await db.gbpPost.findFirst({ where: { id, userId } })
    if (!g) return { ok: false, error: "That Google post isn’t here any more.", status: 404 }
    if (g.status !== "draft" && g.status !== "scheduled") return { ok: false, error: g.status === "posted" ? "It already went out." : "It can’t be moved right now.", status: 409 }
    const integ = await db.integration.findUnique({ where: { userId }, select: { gmbAccountId: true, gmbLocationId: true } })
    if (!integ?.gmbAccountId || !integ.gmbLocationId) return { ok: false, error: "Connect your Google listing and I’ll post it.", status: 409 }
    if (BRACKETS.test(g.content)) return { ok: false, error: "It has [bracketed] facts only you know. Fill them in and it’s ready.", status: 409 }
    const st = g.status as "draft" | "scheduled"
    const ok = gbpOk(s, g.id)
    const d = decide(st, ok, st === "scheduled" ? windowEndFor(null, g.createdAt) : null, st === "scheduled" ? g.scheduledFor?.getTime() ?? null : null)
    if (!d.ok) return refuse(d)
    // Only while it's still waiting, so a publisher run that just posted it wins.
    const r = await db.gbpPost.updateMany({ where: { id: g.id, status: { in: ["draft", "scheduled"] } }, data: { status: "scheduled", scheduledFor: new Date(target) } })
    if (!r.count) return { ok: false, error: "It already went out.", status: 409 }
    if (d.ownerOk && !ok) {
      const cur = await getAgentSettings(userId)
      await saveAgentSettings(userId, { calendar: { ...(cur.calendar ?? {}), okGbp: [...(cur.calendar?.okGbp ?? []), g.id].slice(-300) } })
    }
    return { ok: true, at, approved: d.approves }
  }

  if (kind === "site") {
    const row = await db.mockActivity.findFirst({ where: { id, userId, type: "post_draft" } })
    if (!row) return { ok: false, error: "That post isn’t here any more.", status: 404 }
    const m = (row.metadata ?? {}) as { status?: string; markdown?: string; scheduledFor?: string; ownerOk?: boolean; stopUntil?: string | null }
    if (m.status === "published") return { ok: false, error: "It’s already live.", status: 409 }
    if (!s.wp && !s.site) return { ok: false, error: "Connect your website and I’ll publish it there.", status: 409 }
    if (hasPlaceholders(m.markdown ?? "")) return { ok: false, error: "This draft has [bracketed] facts only you know. Fill them in and it’s ready.", status: 409 }
    const st = m.status === "scheduled" ? "scheduled" : "draft"
    const d = decide(st, !!m.ownerOk, st === "scheduled" ? windowEndFor(m.stopUntil, row.createdAt) : null, st === "scheduled" && m.scheduledFor ? Date.parse(m.scheduledFor) : null)
    if (!d.ok) return refuse(d)
    await db.mockActivity.update({ where: { id: row.id }, data: { metadata: { ...(row.metadata as object), status: "scheduled", scheduledFor: at, ownerOk: d.ownerOk || !!m.ownerOk, scheduleError: null } } })
    return { ok: true, at, approved: d.approves }
  }


  // Email: I never send or schedule customer emails (owner decision 2026-11-28). Their email
  // platform sends them; the time is picked in the hand-off sheet or in their platform.
  return { ok: false, error: EMAIL_IN_PLATFORM, status: 409 }
}

export const EMAIL_IN_PLATFORM = "Emails go out from your email platform. Pick the time when you put it there (Email & Flows), or change it in your platform."

/** Emails have no Agent Winnie send time any more, so there is nothing to stop or put back here. */
export async function holdEmail(): Promise<{ ok: false; error: string }> {
  return { ok: false, error: EMAIL_IN_PLATFORM }
}

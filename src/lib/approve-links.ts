// Everything the weekly email can approve with one link (lib/approve-token.ts), and what the
// /approve page shows for it before the second tap. Review replies, Google posts and website
// posts come from lib/approvals.ts; this adds social posts, customer emails and the ONE
// "Approve this week's plan" link (2026-11-30). The page never publishes on a GET (mail scanners
// open links): the person sees the item and taps once more → POST /api/agent/approve.
import { db } from "@/lib/db"
import { approvalPreview, type ApprovalKind } from "@/lib/approvals"
import { getPost, listAccounts, listPosts } from "@/lib/social/store"
import { PLATFORM_NAME } from "@/lib/social/types"
import { WEEK_RUN, type WeekRun } from "@/lib/agent/week"
import { planTargets, type PlanTarget } from "@/lib/workspace/approve-item"
import { getAgentSettings } from "@/lib/agent/settings"
import { hasMarketing } from "@/lib/billing"
import type { WaitKind } from "@/lib/needs-rules"

import { LINK_KINDS, type LinkKind } from "@/lib/approve-token"
export { LINK_KINDS, type LinkKind }
export const isLinkKind = (k: unknown): k is LinkKind => typeof k === "string" && (LINK_KINDS as readonly string[]).includes(k)
export const isApprovalKind = (k: LinkKind): k is ApprovalKind => k === "review" || k === "gbp" || k === "post"
/** The "Approved, waiting for a connection" kind of a link (a plan holds item by item). */
export const LINK_WAIT: Record<Exclude<LinkKind, "plan">, WaitKind> = { review: "review", gbp: "gbp", post: "site", social: "social", email: "email" }

export type LinkPreview = {
  title: string
  text: string
  /** Nothing left to do: already live, scheduled, handed over or approved. */
  done: boolean
  doneText?: string
  /** A plan: its items, one per line. */
  items?: string[]
  /** Button words when they differ from "Approve & publish". */
  label?: string
  busyLabel?: string
}

const KIND_WORD: Record<PlanTarget["kind"], string> = { social: "Social post", gbp: "Google post", site: "Website post" }
const listOf = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)

/** The plan items a link would still approve (waiting for an OK, not already held for a connection). */
export async function planWaiting(userId: string, runId: string): Promise<{ run: WeekRun; targets: PlanTarget[] } | null> {
  const row = await db.mockActivity.findFirst({ where: { id: runId, userId, type: WEEK_RUN }, select: { metadata: true } })
  if (!row) return null
  const run = row.metadata as WeekRun
  const held = new Set(((await getAgentSettings(userId)).waiting ?? []).map((w) => w.id))
  return { run, targets: planTargets(run).filter((t) => !held.has(t.id)) }
}

export async function linkPreview(userId: string, kind: LinkKind, id: string): Promise<LinkPreview | null> {
  if (isApprovalKind(kind)) return approvalPreview(userId, kind, id)
  if (kind === "social") {
    const p = await getPost(userId, id).catch(() => null)
    if (!p) return null
    const accounts = await listAccounts(userId).catch(() => [])
    const where = [...new Set(p.accountIds.map((a) => accounts.find((x) => x.id === a)).filter((a): a is NonNullable<typeof a> => !!a).map((a) => PLATFORM_NAME[a.platform]))]
    const done = p.status !== "draft"
    return {
      title: where.length ? `A post for ${listOf(where)}` : "A social post",
      text: p.text,
      done,
      doneText: p.status === "scheduled" ? "Already approved. It’s on the schedule." : "Already posted. Nothing else to do.",
      label: "Approve it",
      busyLabel: "Approving…",
    }
  }
  if (kind === "email") {
    const { getCampaign } = await import("@/lib/email-campaigns/store")
    const row = await getCampaign(userId, id).catch(() => null)
    if (!row || row.c.status === "deleted") return null
    return {
      title: `An email to your customers: “${row.c.subject}”`,
      text: row.c.paragraphs.join("\n\n"),
      done: row.c.status !== "draft" || !!row.c.via,
      doneText: "Already in your email platform. You press send there.",
      label: "Put it in my email platform",
      busyLabel: "Adding it as a draft…",
    }
  }
  const plan = await planWaiting(userId, id)
  if (!plan) return null
  const all = planTargets(plan.run)
  const items = plan.targets.map((t) => `${KIND_WORD[t.kind]}: ${t.title}`)
  return {
    title: plan.targets.length === 1 ? "This week’s plan: 1 piece is ready" : `This week’s plan: ${plan.targets.length} pieces are ready`,
    text: items.join("\n") || "Everything in this week’s plan is already approved.",
    items,
    done: plan.targets.length === 0,
    doneText: all.length ? "Already approved. The rest waits for a connection." : "Already approved. Nothing else to do.",
    label: "Approve this week’s plan",
    busyLabel: "Approving…",
  }
}

export type EmailExtra = { kind: "social" | "email"; id: string; title: string; text: string }
/**
 * Finished work the weekly email lists beside review replies, Google posts and website posts:
 * waiting social drafts (Pro, newest plan first, at most `max`) and the customer email draft
 * (only once the mailing address is saved: without it the hand-off can't happen).
 */
export async function emailExtras(user: { id: string; plan: string; email?: string | null }, max = 3): Promise<EmailExtra[]> {
  if (!hasMarketing(user)) return []
  const out: EmailExtra[] = []
  const [posts, accounts, s] = await Promise.all([listPosts(user.id, 20).catch(() => []), listAccounts(user.id).catch(() => []), getAgentSettings(user.id)])
  const held = new Set((s.waiting ?? []).map((w) => w.id))
  const seen = new Set<string>()
  const drafts = posts.filter((p) => p.status === "draft" && !held.has(p.id)).sort((a, b) => Date.parse(a.scheduledFor ?? "9999") - Date.parse(b.scheduledFor ?? "9999"))
  for (const p of drafts) {
    const key = p.text.trim().slice(0, 80).toLowerCase()
    if (seen.has(key) || out.length >= max) continue
    seen.add(key)
    const where = [...new Set(p.accountIds.map((a) => accounts.find((x) => x.id === a)).filter((a): a is NonNullable<typeof a> => !!a).map((a) => PLATFORM_NAME[a.platform]))]
    out.push({ kind: "social", id: p.id, title: where.length ? `A post for ${listOf(where)}` : "A social post I wrote for you", text: p.text })
  }
  if (s.emailOutreach?.address?.trim()) {
    const { listCampaigns } = await import("@/lib/email-campaigns/store")
    const draft = (await listCampaigns(user.id, 6).catch(() => [])).find((r) => r.c.status === "draft" && !r.c.via && !held.has(r.id))
    if (draft) out.push({ kind: "email", id: draft.id, title: `This month’s email to your customers: “${draft.c.subject}”`, text: draft.c.paragraphs.join("\n\n") })
  }
  return out
}

/** The newest week plan (7 days) with 2+ pieces still waiting for an OK: the ONE "Approve this week's plan" link. Reads only. */
export async function emailPlan(userId: string): Promise<{ runId: string; count: number; summary: string } | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: WEEK_RUN, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } }, orderBy: { createdAt: "desc" }, select: { id: true, metadata: true } })
  const run = row?.metadata as WeekRun | undefined
  if (!row || !run || run.status !== "done") return null
  const held = new Set(((await getAgentSettings(userId)).waiting ?? []).map((w) => w.id))
  const t = planTargets(run).filter((x) => !held.has(x.id))
  if (t.length < 2) return null
  const n = (k: PlanTarget["kind"]) => t.filter((x) => x.kind === k).length
  const parts = [n("social") ? `${n("social")} social ${n("social") === 1 ? "post" : "posts"}` : "", n("gbp") ? `${n("gbp")} Google ${n("gbp") === 1 ? "post" : "posts"}` : "", n("site") ? `${n("site")} website ${n("site") === 1 ? "post" : "posts"}` : ""].filter(Boolean)
  return { runId: row.id, count: t.length, summary: listOf(parts) }
}

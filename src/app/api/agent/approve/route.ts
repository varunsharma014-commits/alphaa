export const dynamic = "force-dynamic"
export const maxDuration = 60

import { apiError } from "@/lib/api-error"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { usageCtx } from "@/lib/usage"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { approve, draftReviewReply, savedReviewDraft, REVIEW_DRAFT, type ApprovalKind } from "@/lib/approvals"
import { readApproveToken } from "@/lib/approve-token"
import { GuardrailError } from "@/lib/guardrails"
import { saveDraftText } from "@/lib/draft-versions"
import { holdSitePost } from "@/lib/workspace/site-posts"
import { getActor, type Actor } from "@/lib/team/actor"
import { goLive, type ReviewKind } from "@/lib/team/review"
import { can, goLiveMode, isMemberRole } from "@/lib/team/permissions"
import { heldBody, holdForConnection } from "@/lib/needs"
import type { WaitKind } from "@/lib/needs-rules"
import { approveItem, approvePlan } from "@/lib/workspace/approve-item"
import { roleMessage } from "@/lib/team/permissions"

// One-tap approvals from the briefing. Signed in: any of the brand's items, by the person's role
// on the brand (lib/team/review.ts: publishers publish, reviewers approve for a publisher,
// creators send for review). From the email: a signed token that names exactly one item (no
// login); an owner's link publishes, a member's link uses that member's CURRENT role.
const body = z.object({
  kind: z.enum(["review", "gbp", "post", "social", "email", "plan"]),
  id: z.string().min(1).max(40),
  action: z.enum(["publish", "draft"]).default("publish"),
  text: z.string().max(30_000).optional(),
  t: z.string().max(600).optional(),
})

const REVIEW_KIND: Record<ApprovalKind, ReviewKind> = { review: "review", gbp: "gbp", post: "site" }
const WAIT_KIND: Record<ApprovalKind, WaitKind> = { review: "review", gbp: "gbp", post: "site" }

export async function POST(req: Request) {
  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return apiError("bad_request")
  }
  let userId: string | null = null
  let actor: Actor | null = null
  if (input.t) {
    const c = readApproveToken(input.t)
    if (!c || c.k !== input.kind || c.i !== input.id) return NextResponse.json({ error: "This link has expired. Open Agent Winnie to approve it." }, { status: 401 })
    userId = c.u
    // No session on this path: tell the audit trail who acted (lib/activity.ts).
    usageCtx().actor = { clerkId: "", role: "owner" }
    if (c.m) {
      // A member's link: only while they're still an active member, with today's role.
      const m = await db.teamMember.findFirst({ where: { id: c.m, brandId: c.u, status: "active" }, select: { id: true, clerkId: true, role: true, email: true, name: true } })
      if (!m || !m.clerkId || !isMemberRole(m.role)) return NextResponse.json({ error: "This link no longer works. Open Agent Winnie to see what’s waiting." }, { status: 401 })
      actor = { clerkId: m.clerkId, role: m.role, brandClerkId: "", memberId: m.id, email: m.email, name: m.name }
      if (goLiveMode(m.role) !== "publish" && goLiveMode(m.role) !== "approve") return NextResponse.json({ error: "Your role can’t approve from email. Open Agent Winnie to see what’s waiting.", role: true }, { status: 403 })
      usageCtx().actor = { clerkId: m.clerkId, role: m.role, email: m.email, name: m.name, memberId: m.id }
    }
  } else {
    userId = (await currentUser())?.id ?? null
    actor = await getActor()
  }
  if (!userId) return apiError("signed_out")

  try {
    // Social posts, customer emails and "Approve this week's plan" (2026-11-30): the same paths as
    // the page buttons (lib/workspace/approve-item.ts). A reviewer's link approves for a publisher;
    // a missing connection keeps the OK waiting; a customer email only ever becomes a DRAFT in
    // their own email platform.
    if (input.kind === "social" || input.kind === "email" || input.kind === "plan") {
      if (input.action !== "publish") return apiError("bad_request")
      const brand = await db.user.findUnique({ where: { id: userId } })
      if (!brand) return apiError("no_account")
      // From an email link there is no session: the link's own person decides the connect button.
      const canConnect = input.t ? (actor ? can(actor, "connect") : true) : undefined
      if (input.kind === "plan") {
        if (actor && !can(actor, "publish")) return NextResponse.json({ error: roleMessage(actor.role, "publish"), role: true }, { status: 403 })
        const r = await approvePlan(brand, input.id, { canConnect })
        if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
        if (!r.done && r.waiting) return NextResponse.json({ ...heldBody(r.needs[0] ?? null), message: `Approved. ${r.waiting === 1 ? "It goes" : `All ${r.waiting} go`} out as soon as ${r.needs[0]?.thing ?? "the connection"} is connected.` })
        const said = [
          r.done ? `Done. ${r.done} ${r.done === 1 ? "piece is" : "pieces are"} approved and on the schedule.` : "Nothing was waiting. This week’s plan is already approved.",
          r.waiting ? `${r.waiting} more ${r.waiting === 1 ? "waits" : "wait"} for a connection. Open Agent Winnie to connect it.` : "",
          r.problems.length ? `${r.problems.length} need a look first: ${r.problems.slice(0, 2).join(" ")}` : "",
        ].filter(Boolean).join(" ")
        return NextResponse.json({ ok: true, said, done: r.done, waiting: false, problems: r.problems })
      }
      if (actor && actor.role !== "owner") {
        const held = await goLive(userId, input.kind, input.id, actor)
        if (held) return held
      }
      const r = await approveItem(brand, input.kind, input.id, { canConnect })
      if (!r.ok) {
        if (r.banned) return NextResponse.json({ error: r.error, banned: r.banned, confirmBanned: true }, { status: 409 })
        return NextResponse.json({ error: r.error, ...(r.quota ? { quota: true, buy: true } : {}) }, { status: r.status })
      }
      if (r.waiting) return NextResponse.json(heldBody(r.need))
      return NextResponse.json({ ok: true, said: r.said, url: r.url ?? null })
    }
    if (input.action === "draft") {
      if (input.kind !== "review") return apiError("bad_request")
      const text = (await savedReviewDraft(userId, input.id)) ?? (await draftReviewReply(userId, input.id))
      return text ? NextResponse.json({ text }) : NextResponse.json({ error: "I couldn’t write it just now. Try again in a minute." }, { status: 502 })
    }
    // Team members who can't publish: the item is marked (approved / sent for review), not published.
    if (actor && actor.role !== "owner") {
      const own = await itemBelongs(userId, input.kind, input.id)
      if (!own) return NextResponse.json({ error: "That isn’t here any more." }, { status: 404 })
      if (input.text?.trim() && goLiveMode(actor.role) !== "publish") await keepEdit(userId, input.kind, input.id, input.text.trim())
      const held = await goLive(userId, REVIEW_KIND[input.kind], input.id, actor)
      if (held) return held
    }
    const r = await approve(userId, input.kind, input.id, input.text)
    // Everything is right except the connection: the OK is kept ("Approved, waiting for a
    // connection") and it goes out as planned the moment it is connected (lib/needs.ts). Nothing
    // is published here. From an email link there is no session, so the link's own person decides
    // whether the connect button shows (the owner, or a member with connect rights).
    if (!r.ok && r.need) {
      const brand = await db.user.findUnique({ where: { id: userId } })
      if (brand) {
        if (input.text?.trim() && input.kind !== "post") await keepEdit(userId, input.kind, input.id, input.text.trim())
        const held = await holdForConnection(brand, WAIT_KIND[input.kind], input.id, input.t ? { canConnect: actor ? can(actor, "connect") : true } : {})
        return NextResponse.json(heldBody(held.need))
      }
    }
    if (!r.ok && r.banned) return NextResponse.json({ error: r.error, banned: r.banned, confirmBanned: true }, { status: 409 })
    return r.ok ? NextResponse.json({ ok: true, url: r.url ?? null }) : NextResponse.json({ error: r.error, ...(r.quota ? { quota: true, buy: true } : {}) }, { status: r.quota ? 429 : 400 })
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    if (err instanceof GuardrailError) return NextResponse.json({ error: err.message, guardrail: true }, { status: 409 })
    console.error("[approve]", err)
    return NextResponse.json({ error: "Something went wrong on my side. Nothing was published. Try again, or open your Briefing and approve it there." }, { status: 500 })
  }
}

/** A reviewer's or creator's edits are kept on the draft, so the publisher sees what they approved. */
async function keepEdit(userId: string, kind: ApprovalKind, id: string, text: string): Promise<void> {
  if (kind === "gbp") {
    // An edited update that was scheduled comes off the schedule: the new text waits for a publisher.
    await db.gbpPost.updateMany({ where: { id, userId, status: { not: "posted" } }, data: { content: text.slice(0, 1500), status: "draft" } })
  } else if (kind === "review") {
    await db.mockActivity.create({ data: { userId, type: REVIEW_DRAFT, title: "Edited a review reply", metadata: { reviewId: id, text: text.slice(0, 4000) } } })
  } else {
    const r = await saveDraftText(userId, id, { markdown: text, by: "owner" }).catch(() => null)
    if (r?.ok && r.draft.status === "scheduled") await holdSitePost(userId, id, "stop").catch(() => null)
  }
}

/** The item is this brand's (so a member can't mark another brand's ids). */
async function itemBelongs(userId: string, kind: ApprovalKind, id: string): Promise<boolean> {
  if (kind === "review") return !!(await db.gmbReview.findFirst({ where: { id, userId }, select: { id: true } }))
  if (kind === "gbp") return !!(await db.gbpPost.findFirst({ where: { id, userId }, select: { id: true } }))
  return !!(await db.mockActivity.findFirst({ where: { id, userId, type: "post_draft" }, select: { id: true } }))
}

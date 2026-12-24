import { apiError } from "@/lib/api-error"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { hasMarketing } from "@/lib/billing"
import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { approveReviewReply, draftReviewReply, savedReviewDraft, REVIEW_DRAFT } from "@/lib/approvals"
import { GuardrailError } from "@/lib/guardrails"
import { goLive } from "@/lib/team/review"
import { db } from "@/lib/db"
import { heldBody, holdForConnection } from "@/lib/needs"
import { gateSavedData } from "@/lib/local-os/client"

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Approve-before-post flow. One route, two explicit actions:
//   { action: "generate" }           → the reply written overnight, or a new
//                                      one (kept for later). Nothing is posted.
//   { action: "post", text: string } → posts the owner-approved (possibly
//                                      edited) text to the Google review.
// Logic lives in lib/approvals.ts (shared with the briefing email links).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasMarketing(user)) return NextResponse.json({ error: "Review replies come with a paid plan." }, { status: 403 })
  const { id } = await params
  const body = (await request.json().catch(() => null)) as { action?: unknown; text?: unknown } | null
  try {
    if (body?.action === "generate") {
      // LOCAL-OS: saved Google data older than 30 days is refreshed before I write from it.
      const saved = await gateSavedData(user.id)
      if (saved?.block) return NextResponse.json({ error: saved.block }, { status: 409 })
      const reply = (await savedReviewDraft(user.id, id)) ?? (await draftReviewReply(user.id, id))
      if (!reply) return NextResponse.json({ error: "I couldn’t write a reply this time. Try again in a minute." }, { status: 500 })
      return NextResponse.json({ reply })
    }
    if (body?.action === "post") {
      const text = typeof body.text === "string" ? body.text.trim() : ""
      if (!text) return NextResponse.json({ error: "The reply is empty. Write a line or two and I’ll post it." }, { status: 400 })
      const own = await db.gmbReview.findFirst({ where: { id, userId: user.id }, select: { id: true } })
      if (!own) return NextResponse.json({ error: "That review isn’t here any more." }, { status: 404 })
      const held = await goLive(user.id, "review", id)
      if (held) {
        await db.mockActivity.create({ data: { userId: user.id, type: REVIEW_DRAFT, title: "Edited a review reply", metadata: { reviewId: id, text: text.slice(0, 4000) } } })
        return held
      }
      const r = await approveReviewReply(user.id, id, text)
      // The listing isn't connected (any more): keep the OK and the exact words, post it once it is.
      if (!r.ok && r.need) {
        await db.mockActivity.create({ data: { userId: user.id, type: REVIEW_DRAFT, title: "Approved a review reply", metadata: { reviewId: id, text: text.slice(0, 4000) } } })
        const held = await holdForConnection(user, "review", id)
        return NextResponse.json(heldBody(held.need))
      }
      if (!r.ok && r.banned) return NextResponse.json({ error: r.error, banned: r.banned, confirmBanned: true }, { status: 409 })
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
      return NextResponse.json({ success: true, reply: text })
    }
    return apiError("bad_request")
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    if (err instanceof GuardrailError) return NextResponse.json({ error: err.message, guardrail: true }, { status: 409 })
    console.error("[GBP] review reply error:", err)
    return NextResponse.json({ error: "I couldn’t reach Google just now. Your reply wasn’t posted. Try again in a minute." }, { status: 500 })
  }
}

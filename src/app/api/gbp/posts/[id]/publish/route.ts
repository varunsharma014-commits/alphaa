import { apiError } from "@/lib/api-error"
import { checkQuota, quotaBody, refundQuota } from "@/lib/quotas"
import { hasMarketing } from "@/lib/billing"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { postToGmb, containsPlaceholders } from "@/lib/gbp-poster"
import { logActivity } from "@/lib/activity"
import { resolveAccessToken } from "@/lib/gmb"
import { bannedBody, ownerBannedHit } from "@/lib/owner-edit-check"
import { requireCan } from "@/lib/team/actor"
import { gatePost } from "@/lib/local-os/client"

export const dynamic = "force-dynamic"

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  { const denied = await requireCan("publish"); if (denied) return denied } // teams (lib/team)
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const { id } = await params

    const user = await db.user.findUnique({
      where: { clerkId },
      include: { integration: true },
    })

    if (!user) {
      return apiError("no_account")
    }
    if (!hasMarketing(user)) {
      return NextResponse.json({ error: "Google listing posts come with a paid plan." }, { status: 403 })
    }

    const post = await db.gbpPost.findUnique({
      where: { id },
      select: { id: true, userId: true, content: true, postType: true, status: true },
    })

    if (!post || post.userId !== user.id) {
      return apiError("not_found")
    }

    // Refuse to publish drafts that still contain bracket placeholders like
    // "[City]" — those are unfilled facts, not content.
    if (containsPlaceholders(post.content)) {
      return NextResponse.json(
        { error: "This draft still has a blank like [City]. Fill it in and I’ll post it." },
        { status: 400 }
      )
    }

    // The owner's own edits: banned words are flagged before it goes out (they can confirm).
    const hit = await ownerBannedHit(user.id, [post.content])
    if (hit) return NextResponse.json(...bannedBody(hit))

    // LOCAL-OS: checked before it goes to Google. The owner tapping Post is the person reading it.
    const gate = await gatePost(user.id, { text: post.content, byOwner: true })
    if (gate?.block) return NextResponse.json({ error: gate.block, localOs: true }, { status: 409 })

    const integration = user.integration
    if (!integration || !integration.gmbAccountId || !integration.gmbLocationId) {
      return apiError("no_listing")
    }

    // One Google post on the plan's publish quota (lib/quotas.ts publish:gbp).
    const q = await checkQuota(user, "publish:gbp")
    if (!q.allowed) return NextResponse.json(...quotaBody(q))

    // Drafts from the cron can sit for days before "Post it" — refresh the
    // Google token if it has expired rather than failing on a stale one.
    const accessToken = await resolveAccessToken(integration)

    const result = await postToGmb(
      accessToken,
      integration.gmbAccountId,
      integration.gmbLocationId,
      post.content,
      post.postType,
      user.websiteUrl
    )

    if (!result.success) {
      refundQuota(user.id, "publish:gbp")
      await db.gbpPost.update({
        where: { id },
        data: { status: "failed" },
      })
      return apiError("google_post", { raw: result.error ?? "no error text", tag: "gbp publish" })
    }

    const updated = await db.gbpPost.update({
      where: { id },
      data: {
        status: "posted",
        gmbPostId: result.gmbPostId ?? null,
        postedAt: new Date(),
      },
    })

    await logActivity(
      user.id,
      "gbp_post",
      "Published a Google post for you",
      `${post.content.slice(0, 60)}${post.content.length > 60 ? "…" : ""}`
    )

    return NextResponse.json({ post: updated })
  } catch (err) {
    console.error("[GBP] publish post error:", err)
    return apiError("google_post", { status: 500 })
  }
}

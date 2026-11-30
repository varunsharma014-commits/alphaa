import { apiError } from "@/lib/api-error"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { track } from "@/lib/track"

export const dynamic = "force-dynamic"

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const { id } = await params

    const user = await db.user.findUnique({
      where: { clerkId },
      select: { id: true },
    })

    if (!user) {
      return apiError("no_account")
    }

    const post = await db.gbpPost.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true },
    })

    if (!post || post.userId !== user.id) {
      return apiError("not_found")
    }

    if (post.status !== "draft") {
      return NextResponse.json(
        { error: "That post is already on Google, so I can’t delete it from here. Delete it on your Google listing." },
        { status: 400 }
      )
    }

    await db.gbpPost.delete({ where: { id } })
    void track(user.id, "draft_deleted", { kind: "gbp", id })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[GBP] delete post error:", err)
    return NextResponse.json({ error: "I couldn’t delete that just now. Nothing changed. Try again in a minute." }, { status: 500 })
  }
}

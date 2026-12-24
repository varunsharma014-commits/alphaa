import { apiError } from "@/lib/api-error"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { hasMarketing } from "@/lib/billing"
import { voiceFor } from "@/lib/voice"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateGbpPost } from "@/lib/gbp-poster"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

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

    const body = (await request.json()) as { postType?: string; topic?: string }
    const rawPostType = body.postType?.toUpperCase()
    const postType: "UPDATE" | "OFFER" | "EVENT" =
      rawPostType === "OFFER" ? "OFFER" : rawPostType === "EVENT" ? "EVENT" : "UPDATE"
    const topic = body.topic?.trim() || undefined

    // Derive business info from integration or user record
    const businessName =
      user.integration?.gmbLocationName ?? user.businessName ?? "Our Business"
    const businessType = user.businessType ?? "local business"
    const city = user.city ?? "your city"

    const generated = await generateGbpPost(businessName, businessType, city, postType, topic, await voiceFor(user.id).catch(() => null))

    const post = await db.gbpPost.create({
      data: {
        userId: user.id,
        content: generated.content,
        postType,
        status: "draft",
      },
    })

    return NextResponse.json({ post, callToAction: generated.callToAction })
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    console.error("[GBP] generate error:", err)
    return NextResponse.json(
      { error: "I couldn’t write that post just now. Try again in a minute." },
      { status: 500 }
    )
  }
}

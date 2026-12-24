import { apiError } from "@/lib/api-error"
import { isQuotaError } from "@/lib/quotas"
import { hasMarketing } from "@/lib/billing"
import { NextResponse } from "next/server"
import { voiceFor } from "@/lib/voice"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateGbpPost } from "@/lib/gbp-poster"

export const dynamic = "force-dynamic"

const POST_TYPES: Array<"UPDATE" | "OFFER" | "EVENT"> = [
  "UPDATE",
  "OFFER",
  "EVENT",
  "UPDATE",
  "OFFER",
  "UPDATE",
  "EVENT",
  "UPDATE",
]

const TOPICS = [
  "What makes us different from the competition",
  "This week's special deal for new customers",
  "Upcoming community event we're excited about",
  "Customer success story and recent results",
  "Seasonal promotion — limited time only",
  "Behind the scenes — how we serve our customers",
  "Free workshop or consultation this month",
  "Top tip from our team for local customers",
]

export async function POST() {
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

    const businessName =
      user.integration?.gmbLocationName ?? user.businessName ?? "Our Business"
    const businessType = user.businessType ?? "local business"
    const city = user.city ?? "your city"

    const voice = await voiceFor(user.id).catch(() => null)
    const posts = []
    let note: string | null = null
    for (let i = 0; i < 8; i++) {
      const postType = POST_TYPES[i]
      const topic = TOPICS[i]

      try {
        const generated = await generateGbpPost(
          businessName,
          businessType,
          city,
          postType,
          topic,
          voice
        )

        const post = await db.gbpPost.create({
          data: {
            userId: user.id,
            content: generated.content,
            postType,
            status: "draft",
          },
        })

        posts.push(post)
      } catch (err) {
        // Out of Google posts for this week/month: stop and say so (lib/quotas.ts content_piece:gbp).
        if (isQuotaError(err)) { note = err.message; break }
        console.error(`[GBP] generate-month post ${i + 1} error:`, err)
        // Continue generating remaining posts
      }
    }

    if (!posts.length && note) return NextResponse.json({ error: note, quota: true, buy: true, posts, count: 0 }, { status: 429 })
    return NextResponse.json({ posts, count: posts.length, ...(note ? { note } : {}) })
  } catch (err) {
    console.error("[GBP] generate-month error:", err)
    return NextResponse.json(
      { error: "I couldn’t write this month’s posts just now. Try again in a minute." },
      { status: 500 }
    )
  }
}

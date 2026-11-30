import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const user = await db.user.findUnique({
      where: { clerkId },
      select: { id: true },
    })

    if (!user) {
      return apiError("no_account")
    }

    const posts = await db.gbpPost.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ posts })
  } catch (err) {
    console.error("[GBP] posts list error:", err)
    return NextResponse.json({ error: "I couldn’t load your Google posts just now. Nothing changed. Refresh in a minute." }, { status: 500 })
  }
}

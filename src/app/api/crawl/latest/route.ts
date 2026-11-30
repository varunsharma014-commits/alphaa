export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(): Promise<NextResponse> {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const user = await db.user.findUnique({ where: { clerkId } })
    if (!user) {
      return apiError("no_account")
    }

    const result = await db.crawlResult.findFirst({
      where: { userId: user.id },
      orderBy: { crawledAt: "desc" },
    })

    return NextResponse.json({ result })
  } catch (err) {
    console.error("Crawl latest error:", err)
    return NextResponse.json(
      { error: "I couldn’t load your website check just now. Refresh in a minute." },
      { status: 500 }
    )
  }
}

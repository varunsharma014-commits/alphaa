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

    const reports = await db.weeklyReport.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ reports })
  } catch (err) {
    console.error("Reports fetch error:", err)
    return NextResponse.json({ error: "I couldn’t load your reports just now. Refresh in a minute." }, { status: 500 })
  }
}

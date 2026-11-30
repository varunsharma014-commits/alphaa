export const dynamic = "force-dynamic"
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET() {
  const { userId } = await auth()
  if (!userId) return apiError("signed_out")

  const user = await db.user.findUnique({ where: { clerkId: userId }, select: { subscriptionStatus: true, trialEndsAt: true, plan: true } })
  if (!user) return apiError("not_found")

  const daysRemaining = user.trialEndsAt
    ? Math.max(0, Math.ceil((user.trialEndsAt.getTime() - Date.now()) / 86400000))
    : null

  return NextResponse.json({ status: user.subscriptionStatus, daysRemaining, plan: user.plan })
}

export const dynamic = "force-dynamic"
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { hasPaidPlan, isComped, isPausedPlan } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"

/**
 * "Start free": the free plan (lib/plan-limits.ts) needs no card and no checkout. It sets the
 * account's plan to "free" once setup is finished. Never touches Stripe, never overwrites a paid,
 * paused or comped account, and does nothing for an account that has not finished setup.
 */
export async function POST() {
  { const denied = await requireCan("billing"); if (denied) return denied }
  const { userId } = await auth()
  if (!userId) return apiError("signed_out")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) return apiError("no_account")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ""
  if (hasPaidPlan(user) || isPausedPlan(user) || isComped(user.email)) return NextResponse.json({ url: `${appUrl}/dashboard` })
  if (!user.onboardingCompleted) return NextResponse.json({ error: "Finish setting up your business first, then you can start free." }, { status: 409 })
  if (user.plan !== "free") {
    await db.user.update({ where: { id: user.id }, data: { plan: "free", trialEndsAt: null } })
    await db.mockActivity.create({ data: { userId: user.id, type: "plan_free", title: "Started on the free plan", metadata: { from: user.plan } } }).catch(() => null)
  }
  return NextResponse.json({ url: `${appUrl}/dashboard` })
}

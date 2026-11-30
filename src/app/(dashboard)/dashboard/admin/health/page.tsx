export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { realAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { isAdmin } from "@/lib/billing"
import { pageTitle } from "@/lib/page-title"
import { activationFunnel, emailStats, eventCounts, healthRows, reasonCounts, suppressedCount } from "@/lib/retention/health"
import { allRetention } from "@/lib/retention/store"
import { HealthView } from "@/components/workspace/settings/HealthView"

export const metadata = { title: pageTitle("Customer health") }

// Admins only (isAdmin, never the comp/reviewer logins): one row per paying or comped-real brand
// with an at-risk flag and the reason, the activation funnel, what owners did in the last 30 days
// (product events), why people started cancelling, and how our own emails performed.
export default async function HealthPage() {
  const { userId } = await realAuth()
  if (!userId) notFound()
  const me = await db.user.findUnique({ where: { clerkId: userId }, select: { email: true } })
  if (!me || !isAdmin(me.email)) notFound()

  const [rows, states, events, emails, suppressed] = await Promise.all([healthRows(), allRetention(), eventCounts(30), emailStats(30), suppressedCount()])
  const funnel = await activationFunnel(rows)
  return <HealthView data={{ rows, funnel, events, reasons: reasonCounts(states, 90), emails, suppressed, webhookOn: !!process.env.RESEND_WEBHOOK_SECRET }} />
}

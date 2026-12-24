export const dynamic = "force-dynamic"

import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { pageTitle } from "@/lib/page-title"
import { getReportsData } from "@/lib/workspace/reports"
import { ReportsView } from "@/components/workspace/ReportsView"
import { getProofReport } from "@/lib/workspace/proof"
import { isFreePlan } from "@/lib/billing"
import { getAgentSettings } from "@/lib/agent/settings"
import { FreePlanCards } from "@/components/workspace/FreePlanCards"
import { monthKey, type SiteSummary } from "@/lib/free-site-summary"

export const metadata = { title: pageTitle("Monday reports") }

export default async function ReportsPage() {
  const { userId: clerkId } = await auth()
  if (!clerkId) redirect("/login")
  const user = await db.user.findUnique({ where: { clerkId }, select: { id: true, email: true, plan: true, subscriptionStatus: true, stripeSubscriptionId: true } })
  if (!user) redirect("/login")
  const [data, proof] = await Promise.all([getReportsData(user), getProofReport(user.id).catch(() => null)])
  if (!isFreePlan(user)) return <ReportsView data={data} proof={proof} />
  // Free plan: this month's one piece (blog or social) and the monthly site check summary.
  const [settings, sum, piece] = await Promise.all([
    getAgentSettings(user.id),
    db.mockActivity.findFirst({ where: { userId: user.id, type: "site_summary" }, orderBy: { createdAt: "desc" }, select: { metadata: true } }),
    db.mockActivity.findFirst({ where: { userId: user.id, type: { in: ["post_draft", "draft_written"] }, createdAt: { gte: new Date(`${monthKey()}-01T00:00:00Z`) } }, orderBy: { createdAt: "desc" }, select: { type: true, title: true } }),
  ])
  return (
    <>
      <FreePlanCards choice={settings.freePiece ?? "blog"} summary={(sum?.metadata as unknown as SiteSummary | null) ?? null} piece={piece ? { title: piece.title.replace(/^(Drafted a post|Wrote a social post): ?/, ""), kind: piece.type === "post_draft" ? "blog" : "social" } : null} />
      <ReportsView data={data} proof={proof} />
    </>
  )
}

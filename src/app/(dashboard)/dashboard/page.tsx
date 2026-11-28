export const dynamic = "force-dynamic"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { connectMessage } from "@/lib/agent/connect-notice"
import { getBriefingData } from "@/lib/workspace/briefing"
import { FirstRunGate } from "@/components/workspace/FirstRunGate"
import { firstRunCtx } from "@/lib/workspace/first-run-ctx"
import { pageTitle } from "@/lib/page-title"

export const metadata = { title: pageTitle("Briefing") }

// The home screen: calls and leads from real sources, one question at most, what goes out on
// its own (with Stop), and what I did (lib/workspace/briefing.ts). The chat lives in the shell's
// ⌘K panel. The older agent-feed home is components/agent/DashboardAgent (now the chat panel).
export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) redirect("/login")
  const data = await getBriefingData(user)
  // Back from connecting a website (?connected= / ?connect_error= / ?connect=): said in the chat.
  const sp = await searchParams
  const notice = connectMessage(sp)
  // Right after paying (?upgraded=) and until it is dismissed: the first-run screen (FirstRunGate
  // asks GET /api/workspace/first-run; no first run = this Briefing as always).
  const ctx = await firstRunCtx(user, data)
  return <FirstRunGate data={data} notice={notice} ctx={ctx} upgraded={typeof sp.upgraded === "string"} />
}

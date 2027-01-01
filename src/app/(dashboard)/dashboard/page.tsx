export const dynamic = "force-dynamic"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { connectMessage } from "@/lib/agent/connect-notice"
import { platformAvailabilityLive } from "@/lib/connector/availability"
import { getBriefingData } from "@/lib/workspace/briefing"
import { FirstRunGate } from "@/components/workspace/FirstRunGate"
import { firstRunCtx } from "@/lib/workspace/first-run-ctx"
import { readFirstRun } from "@/lib/workspace/first-run-view"
import { getFirstRun } from "@/lib/first-run"
import { pageTitle } from "@/lib/page-title"
import { getProofBrief } from "@/lib/workspace/proof"

export const metadata = { title: pageTitle("Briefing") }

// The home screen: calls and leads from real sources, one question at most, what goes out on
// its own (with Stop), and what I did (lib/workspace/briefing.ts). The chat lives in the shell's
// ⌘K panel. The older agent-feed home is components/agent/DashboardAgent (now the chat panel).
export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { userId } = await auth()
  if (!userId) redirect("/login")
  const user = await db.user.findUnique({ where: { clerkId: userId } })
  if (!user) redirect("/login")
  // The first run is read here, on the server, so someone who just paid sees the first-run screen
  // at once (never the Briefing first). A failed read = the gate asks the endpoint itself.
  const [data, firstRun, proof] = await Promise.all([getBriefingData(user), getFirstRun(user.id).then((f) => JSON.parse(JSON.stringify(f)) as unknown, () => undefined), getProofBrief(user.id).catch(() => null)])
  // Proof of value: before and now since they joined, milestones, last month's recap, the day-90 card.
  data.proof = proof
  // Back from connecting a website (?connected= / ?connect_error= / ?connect=): said in the chat.
  const sp = await searchParams
  const notice = connectMessage(sp, sp.connect === "pick" ? await platformAvailabilityLive(user.email) : undefined)
  // Right after paying (?upgraded=) and until it is dismissed: the first-run screen (no first run =
  // this Briefing as always). Its one optional step and that step's promise come from the setup.
  const ctx = await firstRunCtx(user, data)
  const initial = firstRun === undefined ? undefined : readFirstRun(firstRun)
  return <FirstRunGate data={data} notice={notice} ctx={ctx} initial={initial} upgraded={typeof sp.upgraded === "string"} />
}

export const dynamic = "force-dynamic"

// "× Not a competitor": remember the host (agent settings competitorsDismissed, nothing deleted),
// and look for a better match in the background (at most once every 30 minutes per brand).
// op "intel" = "Look again" on what competitors pay for (lib/competitor-intel.ts): Pro and up,
// at most once a day per brand (the monthly refresh runs from the competitors cron).
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { discoverCompetitors } from "@/lib/discover-competitors"
import { dataforseoConfigured } from "@/lib/dataforseo"
import { runAsUser } from "@/lib/usage"
import { hasPro } from "@/lib/billing"
import { intelConfigured, intelRunning, startIntel } from "@/lib/competitor-intel"

const body = z.union([z.object({ op: z.literal("dismiss"), host: z.string().min(3).max(200) }), z.object({ op: z.literal("intel") })])
const lastKick = new Map<string, number>()

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  if (input.op === "intel") {
    if (!hasPro(user)) return NextResponse.json({ error: "This comes with Pro." }, { status: 403 })
    if (!intelConfigured()) return NextResponse.json({ error: "I can’t check this right now." }, { status: 503 })
    if (intelRunning(user.id)) return NextResponse.json({ ok: true, started: false, running: true })
    const started = await startIntel(user.id, { force: true })
    return NextResponse.json({ ok: true, started, running: started })
  }
  const host = input.host.toLowerCase().replace(/^www\./, "")
  const s = await getAgentSettings(user.id)
  const list = Array.from(new Set([...(s.competitorsDismissed ?? []), host])).slice(-300)
  await saveAgentSettings(user.id, { competitorsDismissed: list })

  let looking = false
  const last = lastKick.get(user.id) ?? 0
  if (dataforseoConfigured() && user.businessType && Date.now() - last > 30 * 60_000) {
    lastKick.set(user.id, Date.now())
    looking = true
    void runAsUser(user.id, () => discoverCompetitors(user, 1)).catch(() => 0)
  }
  return NextResponse.json({ ok: true, looking })
}

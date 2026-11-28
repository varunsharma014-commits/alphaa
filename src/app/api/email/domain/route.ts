export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"
import { checkDomain, getSender, removeDomain, startDomain } from "@/lib/email-campaigns/domain"
import { logActivity } from "@/lib/activity"

// "Send from your own domain" (Email & Flows): start = create the domain in Resend from the
// address the owner typed, check = re-verify + read each record, remove = delete it from Resend.
// Answers { sender } (null when none). Team policy: "settings" (lib/team/routes.ts).
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("start"), address: z.string().trim().min(5).max(200), main: z.boolean().optional() }),
  z.object({ op: z.literal("check") }),
  z.object({ op: z.literal("remove") }),
])

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json({ sender: await getSender(user.id) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
  const denied = await requireCan("settings")
  if (denied) return denied
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That didn’t come through. Try again." }, { status: 400 }) }

  if (input.op === "remove") {
    await removeDomain(user.id)
    await logActivity(user.id, "email_domain_removed", "Removed your sending domain. Emails won’t go out until you add one again.", "")
    return NextResponse.json({ sender: null })
  }
  const r = input.op === "start" ? await startDomain(user.id, input.address, !!input.main) : await checkDomain(user.id)
  if (!r.ok) {
    if (r.setup) console.error("[email-domain] needs setup on our side:", r.error)
    return NextResponse.json({ error: r.error }, { status: 400 })
  }
  if (input.op === "start") await logActivity(user.id, "email_domain_added", `Started setting up ${r.sender.domain} so your emails come from ${r.sender.from}`, "")
  return NextResponse.json({ sender: r.sender })
}

export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth } from "@/lib/billing"
import { gadsAvailable, gadsManagerConfigured } from "@/lib/gads/oauth"
import { cancelRequest, checkLink, managerState, removeAccess, requestLink } from "@/lib/gads/manager"
import { parseCustomerId } from "@/lib/gads/manager-api"
import { checkAdAccount } from "@/lib/ad-accounts"
import { requireCan } from "@/lib/team/actor"

// "Connect your ads" on Google, agency-style (docs/ads-agency-access.md): the owner links their ad
// account to Alphaa's manager account. GET = where the link stands (stored data only).
// POST ops: request (send the link request), check (did they accept?), cancel, remove.
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("request"), customerId: z.string().min(1).max(40) }),
  z.object({ op: z.literal("check") }),
  z.object({ op: z.literal("cancel") }),
  z.object({ op: z.literal("remove") }),
])

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!hasGrowth(user) || !gadsAvailable(user)) return NextResponse.json({ state: null })
  return NextResponse.json({ state: await managerState(user) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!hasGrowth(user)) return NextResponse.json({ error: "Google Ads comes with the Growth plan." }, { status: 403 })
  if (!gadsManagerConfigured()) return NextResponse.json({ error: "Linking through my manager account isn’t set up yet." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  // Teams (lib/team/routes.ts "self"): linking or unlinking an ad account is a connection change.
  const denied = await requireCan("connect")
  if (denied) return denied

  if (input.op === "request") {
    // Same allowance as picking an account: one more ad account than the plan covers is refused before anything is sent.
    const id = parseCustomerId(input.customerId)
    const allowed = id ? await checkAdAccount(user, "google", id) : { ok: true as const }
    if (!allowed.ok) return NextResponse.json({ error: allowed.message }, { status: 402 })
  }
  const r = input.op === "request" ? await requestLink(user, input.customerId)
    : input.op === "check" ? await checkLink(user)
    : input.op === "cancel" ? await cancelRequest(user)
    : await removeAccess(user)
  return NextResponse.json(r, { status: 200 })
}

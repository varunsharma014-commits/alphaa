export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireCan } from "@/lib/team/actor"
import { ERRORS } from "@/lib/errors"
import { isReason } from "@/lib/retention/rules"
import { acceptAnnual, acceptOffer, annualSeen, bannerFor, confirmCancel, keptPlan, resumeNow, saveReason, startCancel, undoCancelFor } from "@/lib/retention/flow"

// Our own cancel flow + the plan notices (owner decisions 2026-11-30, lib/retention). Owner only
// (team action "billing"). GET = what the Briefing shows (failed payment, pause, scheduled cancel,
// the yearly offer once). POST ops:
//   start                  what they'd lose, in their real numbers
//   reason {reason, note}  stored, emailed to the founders → the offers that fit, best first
//   accept {offer, months} 50% off 3 months | pause 1-2 months | move to Starter (once per 12 months each)
//   cancel                 cancel at the end of the paid period (Shopify: their plan page)
//   undo                   "Changed my mind" until the period ends
//   keep                   closed the flow without cancelling
//   resume                 end a pause now
//   annual_seen | annual_dismiss | annual_accept   the day-60 yearly offer

const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("start") }),
  z.object({ op: z.literal("reason"), reason: z.string(), note: z.string().max(600).optional().nullable() }),
  z.object({ op: z.literal("accept"), offer: z.string(), months: z.union([z.literal(1), z.literal(2)]).optional() }),
  z.object({ op: z.enum(["cancel", "undo", "keep", "resume", "annual_seen", "annual_dismiss", "annual_accept"]) }),
])

async function owner() {
  const denied = await requireCan("billing") // teams (lib/team): the owner only
  if (denied) return { denied }
  const { userId } = await auth()
  const user = userId ? await db.user.findUnique({ where: { clerkId: userId } }) : null
  return { user }
}

export async function GET() {
  const { denied, user } = await owner()
  // Team members never see billing notices: an empty answer, not an error on every Briefing load.
  if (denied || !user) return NextResponse.json({ dunning: null, pause: null, cancel: null, annual: null })
  return NextResponse.json(await bannerFor(user, { forBriefing: true }))
}

export async function POST(req: NextRequest) {
  const { denied, user } = await owner()
  if (denied) return denied
  if (!user) return NextResponse.json({ error: ERRORS.signed_out, code: "signed_out" }, { status: 401 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }

  const answer = <T extends { ok: boolean }>(r: T) => NextResponse.json(r, { status: r.ok ? 200 : 409 })
  switch (input.op) {
    case "start": return answer(await startCancel(user))
    case "reason":
      if (!isReason(input.reason)) return NextResponse.json({ error: "Pick one of the reasons." }, { status: 400 })
      return answer(await saveReason(user, input.reason, input.note ?? null))
    case "accept": return answer(await acceptOffer(user, input.offer, input.months))
    case "cancel": return answer(await confirmCancel(user))
    case "undo": return answer(await undoCancelFor(user))
    case "resume": return answer(await resumeNow(user))
    case "keep": await keptPlan(user); return NextResponse.json({ ok: true })
    case "annual_seen": await annualSeen(user.id, false); return NextResponse.json({ ok: true })
    case "annual_dismiss": await annualSeen(user.id, true); return NextResponse.json({ ok: true })
    case "annual_accept": return answer(await acceptAnnual(user))
  }
}

export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth } from "@/lib/billing"
import { metaAdsConfigured } from "@/lib/metaads/connect"
import { getAccess } from "@/lib/metaads/store"
import { clearCustomerList, getCustomerList, saveCustomerList } from "@/lib/metaads/audience-ops"
import { AUDIENCE_NAMES, MIN_SOURCE } from "@/lib/metaads/audiences"
import { requireCan } from "@/lib/team/actor"

// Ads → "Your audiences" (Meta): what I made on the owner's ad account when they approved a plan, and
// the customer list they can give me to keep customers out of acquisition ads. Hashes only are kept.
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list_save"), text: z.string().min(3).max(4_000_000), consent: z.boolean() }),
  z.object({ op: z.literal("list_clear") }),
])

async function view(userId: string) {
  const [access, list] = await Promise.all([getAccess(userId).catch(() => null), getCustomerList(userId).catch(() => null)])
  const acct = access?.picks.adAccountId ?? null
  const ids = (acct && access?.audiences?.[acct]) || {}
  const made = (Object.keys(AUDIENCE_NAMES) as (keyof typeof AUDIENCE_NAMES)[]).filter((k) => !!ids[k]).map((k) => AUDIENCE_NAMES[k])
  return { connected: !!access, hasPixel: !!access?.picks.pixelId, made, list: list ? { count: list.count, usable: list.count >= MIN_SOURCE, uploadedAt: list.uploadedAt } : null, min: MIN_SOURCE }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasGrowth(user)) return NextResponse.json({ error: "Ads come with the Growth plan." }, { status: 403 })
  return NextResponse.json(await view(user.id))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasGrowth(user)) return NextResponse.json({ error: "Ads come with the Growth plan." }, { status: 403 })
  if (!metaAdsConfigured()) return NextResponse.json({ error: "Facebook & Instagram ads are opening soon." }, { status: 409 })
  const denied = await requireCan("ads")
  if (denied) return denied
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  if (input.op === "list_clear") {
    await clearCustomerList(user.id)
    return NextResponse.json({ said: "Done. I deleted your list. Audiences I already made on Meta stay there. Remove them in Meta Ads Manager if you want them gone.", ...(await view(user.id)) })
  }
  const r = await saveCustomerList(user.id, input.text, input.consent)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
  return NextResponse.json({ said: r.said, ...(await view(user.id)) })
}

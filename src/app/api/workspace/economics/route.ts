export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { getUnitEconomics } from "@/lib/customer-value"
import { getPromoPlan } from "@/lib/calendar/promos-server"
import { checkDiscount } from "@/lib/calendar/promos"
import { requireCan } from "@/lib/team/actor"

// The owner's own numbers behind cost per customer, lifetime value, payback and the discount ceiling.
// GET reads them; POST saves them (null clears one) or checks one discount against the margin floor.
// Nothing is estimated: a missing number comes back as what I need.
const num = (max: number, min = 0) => z.number().min(min).max(max).nullable().optional()
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("save"), monthlyRevenue: num(10_000_000, 1), monthlyChurnPct: num(100, 0.1), newCustomers30: num(1_000_000, 1), adSpend30: num(100_000_000, 1), marginPct: num(100, 1), customerValue: num(10_000_000, 1), marginFloorPct: num(99, 1) }),
  z.object({ op: z.literal("discount"), discountPct: z.number().min(0.1).max(100) }),
])

async function view(user: { id: string }) {
  const [e, promos, s] = await Promise.all([getUnitEconomics(user), getPromoPlan(user.id), getAgentSettings(user.id)])
  const ec = s.economics ?? {}
  // The numbers the owner typed (as saved), so the form can show them. Ad spend and customers may also come from connected accounts.
  const inputs = { adSpend30: ec.adSpend30 ?? null, newCustomers30: ec.newCustomers30 ?? null, customerValue: ec.customerValue ?? null, monthlyRevenue: ec.monthlyRevenue ?? null, marginPct: ec.marginPct ?? null, monthlyChurnPct: ec.monthlyChurnPct ?? null, marginFloorPct: ec.marginFloorPct ?? null }
  return { inputs, spendFrom: e.spendFrom, customersFrom: e.customersFrom, economics: { cac: e.e.cac, ltv: e.e.ltv, ltvToCac: e.e.ltvToCac, paybackMonths: e.e.paybackMonths, need: e.e.need, lines: e.lines, currency: e.currency }, promos }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json(await view(user))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const denied = await requireCan("settings")
  if (denied) return denied
  const parsed = body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return apiError("bad_request")
  const input = parsed.data
  const s = await getAgentSettings(user.id)
  if (input.op === "discount") {
    return NextResponse.json({ check: checkDiscount(input.discountPct, s.economics?.marginPct ?? null, s.economics?.marginFloorPct ?? null) })
  }
  const next: Record<string, number> = { ...(s.economics ?? {}) } as Record<string, number>
  for (const k of ["monthlyRevenue", "monthlyChurnPct", "newCustomers30", "adSpend30", "marginPct", "customerValue", "marginFloorPct"] as const) {
    const v = input[k]
    if (v === null) delete next[k]
    else if (v !== undefined) next[k] = v
  }
  await saveAgentSettings(user.id, { economics: next })
  return NextResponse.json(await view(user))
}

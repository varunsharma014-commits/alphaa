export const dynamic = "force-dynamic"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { markPurchaseTracked } from "@/lib/plan-activation"

// POST /api/billing/purchase-tracked { sessionId }: the browser handled the purchase event for
// this checkout (fired it, or had no consent to), so the dashboard never offers it again.
export async function POST(req: NextRequest) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = (await req.json().catch(() => ({}))) as { sessionId?: unknown }
  if (typeof body.sessionId !== "string" || !/^cs_[A-Za-z0-9_]{10,200}$/.test(body.sessionId)) return NextResponse.json({ error: "sessionId required" }, { status: 400 })
  const user = await db.user.findUnique({ where: { clerkId }, select: { id: true } })
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
  return NextResponse.json({ ok: await markPurchaseTracked(user.id, body.sessionId) })
}

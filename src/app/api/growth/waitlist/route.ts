export const dynamic = "force-dynamic"
import { NextRequest, NextResponse } from "next/server"
import { realAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { ipOf } from "@/lib/quotas"
import { realEmail } from "@/lib/sites"
import { GROWTH_ON_SALE } from "@/lib/growth"
import { cleanBusiness, cleanWaitlistEmail, joinGrowthWaitlist, waitlistRoom } from "@/lib/growth-waitlist"

// POST /api/growth/waitlist { email?, business?, annual?, source? }: join Growth early access.
// Public (the form on /pricing and the homepage plans). Signed in with no email typed = the
// account's own address and business name (/dashboard/upgrade, /onboarding).
export async function POST(req: NextRequest) {
  if (GROWTH_ON_SALE) return NextResponse.json({ error: "Growth is open now. Pick it on the pricing page." }, { status: 409 })
  const body = (await req.json().catch(() => ({}))) as { email?: unknown; business?: unknown; annual?: unknown; source?: unknown; company?: unknown }
  // Honeypot: a filled hidden field is a bot. Answer OK and store nothing.
  if (typeof body.company === "string" && body.company.trim()) return NextResponse.json({ ok: true })

  let user: { id: string; email: string; businessName: string | null } | null = null
  try {
    const { userId } = await realAuth()
    if (userId) user = await db.user.findUnique({ where: { clerkId: userId }, select: { id: true, email: true, businessName: true } })
  } catch {
    user = null
  }
  const email = cleanWaitlistEmail(body.email) ?? (user ? cleanWaitlistEmail(realEmail(user.email)) : null)
  if (!email) return NextResponse.json({ error: "Type your email and I’ll add you to the list." }, { status: 400 })
  if (!user && !waitlistRoom(ipOf(req))) return NextResponse.json({ error: "That’s a lot of requests from here today. Email hi@agentwinnie.ai and I’ll add you by hand." }, { status: 429 })

  const source = typeof body.source === "string" && /^[a-z0-9_-]{1,24}$/i.test(body.source) ? body.source : "pricing"
  const r = await joinGrowthWaitlist({ email, userId: user?.id ?? null, source, annual: body.annual === true, business: cleanBusiness(body.business) ?? user?.businessName })
  if (!r.ok) return NextResponse.json({ error: "I couldn’t save that just now. Email hi@agentwinnie.ai and I’ll add you by hand." }, { status: 500 })
  return NextResponse.json({ ok: true, already: !r.added })
}

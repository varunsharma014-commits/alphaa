import { NextRequest, NextResponse } from "next/server"
import { realAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { isComped } from "@/lib/billing"
import { MAX_SITES, SITE_COOKIE, isSiteClerkId, listSites, newSiteIdentity, sitePrefix } from "@/lib/sites"
import { membershipsFor } from "@/lib/team/store"
import { onboardingPath, parsePlanKey, resolveChoice } from "@/lib/plan-intent"
import { getIntent, rememberIntent } from "@/lib/plan-intent-store"

export const dynamic = "force-dynamic"

const cookieOpts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 }

// GET /api/sites: the owner's websites, the brands this login is a team member of (with the
// role, lib/team), and which one is open.
export async function GET(req: NextRequest) {
  const { userId } = await realAuth()
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  // Comped logins (founder, app review) count as paid; the tagged email never leaves the server.
  // `billed` = a real live subscription (blocks removal); `paid` also counts comped logins.
  const own = (await listSites(userId)).map(({ email, ...s }) => ({ ...s, billed: s.paid, paid: s.paid || isComped(email), role: "owner" as const }))
  const shared = (await membershipsFor(userId).catch(() => [])).map((m) => ({ id: m.id, name: m.name, url: m.url, paid: true, billed: true, ready: m.ready, extra: false, role: m.role }))
  const sites = [...own, ...shared.filter((m) => !own.some((o) => o.id === m.id))]
  const cookie = req.cookies.get(SITE_COOKIE)?.value
  const activeId = sites.find((s) => s.id === cookie)?.id ?? own[0]?.id ?? null
  return NextResponse.json({ sites, activeId, max: MAX_SITES })
}

// POST /api/sites: add a website. It opens straight away and goes through setup + its own plan.
export async function POST() {
  const { userId } = await realAuth()
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const owner = await db.user.findUnique({ where: { clerkId: userId }, select: { clerkId: true, email: true, fullName: true } })
  if (!owner) return NextResponse.json({ error: "Finish setting up your first website first." }, { status: 409 })
  const count = await db.user.count({ where: { clerkId: { startsWith: sitePrefix(userId) } } })
  if (count + 1 >= MAX_SITES) return NextResponse.json({ error: `You can have up to ${MAX_SITES} websites. Write to hi@alphaa.app for more.` }, { status: 409 })

  const id = newSiteIdentity(owner)
  const site = await db.user.create({
    data: { clerkId: id.clerkId, email: id.email, fullName: owner.fullName, subscriptionStatus: "none" },
    select: { id: true },
  })
  // The new website starts on the plan this owner already has (or last picked), not a default:
  // saved on the new row and carried in the link.
  const first = await db.user.findUnique({ where: { clerkId: userId }, select: { id: true, plan: true } })
  const saved = first ? await getIntent(first.id) : null
  const choice = resolveChoice(parsePlanKey(first?.plan), saved?.plan ? saved : null)
  const pick = { plan: choice.plan, annual: saved?.annual === true }
  await rememberIntent(site.id, { choice: pick }, null)
  const res = NextResponse.json({ id: site.id, next: onboardingPath(pick) })
  res.cookies.set(SITE_COOKIE, site.id, cookieOpts)
  return res
}

// DELETE /api/sites?id=: remove an extra website that has no live plan (e.g. setup abandoned).
export async function DELETE(req: NextRequest) {
  const { userId } = await realAuth()
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const id = req.nextUrl.searchParams.get("id") ?? ""
  const row = await db.user.findFirst({ where: { id, clerkId: { startsWith: sitePrefix(userId) } }, select: { id: true, clerkId: true, stripeSubscriptionId: true, subscriptionStatus: true } })
  if (!row || !isSiteClerkId(row.clerkId)) return NextResponse.json({ error: "Not found" }, { status: 404 })
  if (row.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(row.subscriptionStatus)) {
    return NextResponse.json({ error: "Cancel this website's plan first (Agent preferences → Billing)." }, { status: 409 })
  }
  await db.user.delete({ where: { id: row.id } })
  const res = NextResponse.json({ ok: true })
  if (req.cookies.get(SITE_COOKIE)?.value === row.id) res.cookies.delete(SITE_COOKIE)
  return res
}

export const dynamic = "force-dynamic"
export const maxDuration = 60

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { checkSite, type SiteCheck } from "@/lib/site-check"
import { checkClientTech, type PagesSummary } from "@/lib/site-os/client"
import { safeFetch } from "@/lib/safe-fetch"

// The agent reads the owner's own site with the same 23 checks as /start and
// keeps the latest result (MockActivity "site_check", JSON metadata — no
// migration). Reused for 24h so opening the thread is instant after the first run.
async function latestPages(userId: string): Promise<PagesSummary | undefined> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: "site_pages" }, orderBy: { createdAt: "desc" }, select: { metadata: true } })
  const m = row?.metadata as unknown as PagesSummary | null
  return m && Array.isArray(m.findings) ? m : undefined
}

export async function POST(req: Request) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return apiError("signed_out")
  const user = await db.user.findUnique({ where: { clerkId } })
  if (!user) return apiError("no_account")
  if (!user.websiteUrl) return apiError("no_website")

  const force = new URL(req.url).searchParams.get("force") === "1"
  const cached = await db.mockActivity.findFirst({ where: { userId: user.id, type: "site_check" }, orderBy: { createdAt: "desc" } })
  if (!force && cached && Date.now() - cached.createdAt.getTime() < 86_400_000 && cached.metadata) {
    return NextResponse.json({ check: { ...(cached.metadata as unknown as SiteCheck), pageQuality: await latestPages(user.id) }, at: cached.createdAt, userId: user.id })
  }

  const isLocal = !!(user.city && user.city.trim())
  // The technical checks read the same public pages at the same time; if they can't finish, the site check still answers.
  const [check, tech] = await Promise.all([
    Promise.race([
      checkSite(user.websiteUrl, { isLocal, city: user.city ?? "" }),
      new Promise<null>((r) => setTimeout(() => r(null), 45_000)),
    ]),
    checkClientTech(user.websiteUrl, (url, init) => safeFetch(url, init)),
  ])
  if (check && tech && !check.blocked) check.tech = tech
  if (!check) return NextResponse.json({ error: "Your site took too long to answer. I’ll try again shortly." }, { status: 504 })

  const row = await db.mockActivity.create({
    data: {
      userId: user.id,
      type: "site_check",
      title: `Read ${check.domain} the way AI does: ${check.passed} of ${check.total} checks pass`,
      metadata: check as unknown as object,
    },
  })
  return NextResponse.json({ check: { ...check, pageQuality: await latestPages(user.id) }, at: row.createdAt, userId: user.id })
}

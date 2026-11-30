export const dynamic = "force-dynamic"
export const maxDuration = 300

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { runAutoDiscovery } from "@/lib/discover-competitors"
import { isSearchConfigured } from "@/lib/dataforseo"

// Manual trigger for competitor auto-discovery + content-gap generation.
// Powers the "Find competitors now" button on Competitor Intel.
export async function POST(): Promise<NextResponse> {
  const { userId: clerkId } = await auth()
  if (!clerkId) return apiError("signed_out")

  const user = await db.user.findUnique({ where: { clerkId } })
  if (!user) return apiError("no_account")

  if (!isSearchConfigured()) {
    return NextResponse.json(
      { error: "Finding competitors starts soon on your account. You can add one by hand now." },
      { status: 503 },
    )
  }
  if (!user.businessType) {
    return NextResponse.json(
      { error: "Tell me what your business does in Settings first, then I’ll find your competitors." },
      { status: 400 },
    )
  }

  // Manual re-run: clear previously auto-discovered competitors so the fresh
  // (better-targeted) results replace the old ones. Manually-added competitors
  // are kept.
  const existing = await db.competitor.findMany({ where: { userId: user.id } })
  const autoIds = existing
    .filter((c) => {
      const cd = c.crawlData
      return (
        typeof cd === "object" &&
        cd !== null &&
        (cd as Record<string, unknown>).source === "auto_discovered"
      )
    })
    .map((c) => c.id)
  if (autoIds.length > 0) {
    await db.competitor.deleteMany({ where: { id: { in: autoIds } } })
  }

  // The owner is waiting on this button: live Google results.
  const result = await runAutoDiscovery({
    id: user.id,
    businessName: user.businessName,
    businessType: user.businessType,
    city: user.city,
    state: user.state,
    websiteUrl: user.websiteUrl,
    voiceDescription: user.voiceDescription,
  }, { mode: "live" })

  return NextResponse.json({ success: true, ...result })
}

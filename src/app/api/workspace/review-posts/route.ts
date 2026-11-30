export const dynamic = "force-dynamic"
export const maxDuration = 120

// Reviews as content (lib/learning/reviews.ts). GET = what customers praise (themes from the
// synced Google reviews) + reviews that can become a quote card. POST make = one review → a
// social post DRAFT (their words, word for word, first name only) waiting in Social Studio.
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { z } from "zod"
import { hasPro } from "@/lib/billing"
import { currentUser } from "@/lib/connector/user"
import { latestThemes, makeQuotePost, quoteCardsFor, refreshThemes } from "@/lib/learning/reviews"
import { isQuotaError, quotaBody } from "@/lib/quotas"

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ themes: [], cards: [], of: 0 })
  const [row, cards] = await Promise.all([latestThemes(user.id).catch(() => null), quoteCardsFor(user.id).catch(() => [])])
  // First visit: read the themes in the background; the next load shows them.
  if (!row) void refreshThemes(user).catch(() => null)
  return NextResponse.json({ themes: row?.themes ?? [], of: row?.of ?? 0, at: row?.at ?? null, cards })
}

const body = z.object({ op: z.literal("make"), reviewId: z.string().min(5).max(40) })

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  try {
    const r = await makeQuotePost(user, input.reviewId)
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
    return NextResponse.json(r)
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    console.error("[review-posts]", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "I couldn’t make that post just now. Try again in a minute." }, { status: 502 })
  }
}

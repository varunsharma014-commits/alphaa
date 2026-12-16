export const dynamic = "force-dynamic"
export const maxDuration = 120

// Link requests: pages that name the business without linking to it, each with a drafted request
// the owner sends. GET = the newest stored search (DB only). POST = search again now, live (a person
// is waiting), at most once every 24 hours. I never email a site.
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { currentUser } from "@/lib/connector/user"
import { latestMentions, refreshMentions } from "@/lib/backlinks/mentions"
import { mentionsView } from "@/lib/backlinks/mentions-view"

const WHY: Record<string, string> = {
  plan: "Link requests come with a paid plan.",
  "no website or name": "Add your website and business name first, so I know what to search for.",
  "not configured": "My search service isn’t set up yet.",
  "once a day": "I searched in the last 24 hours. I can look again tomorrow.",
  failed: "I couldn’t search just now. Nothing changed. Try again later.",
}

type U = NonNullable<Awaited<ReturnType<typeof currentUser>>>
async function view(user: U) {
  return mentionsView(user, await latestMentions(user.id), { paid: isComped(user.email) || hasPaidPlan(user) })
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json({ view: await view(user) })
}

export async function POST() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const before = await view(user)
  if (!before.paid) return NextResponse.json({ error: WHY.plan, view: before }, { status: 403 })
  if (!before.hasSite) return NextResponse.json({ error: WHY["no website or name"], view: before }, { status: 422 })
  // The 24 hour limit is checked here from the stored search time, before any paid call.
  if (!before.canSearch) return NextResponse.json({ error: WHY["once a day"], view: before }, { status: 429 })
  const r = await refreshMentions(user, "owner").catch((err) => {
    console.error("[workspace/mentions]", err instanceof Error ? err.message : err)
    return { snapshot: null, skipped: "failed" }
  })
  const after = await view(user)
  if (r.skipped === "once a day") return NextResponse.json({ error: WHY["once a day"], view: after }, { status: 429 })
  if (!r.snapshot) return NextResponse.json({ error: WHY[r.skipped ?? "failed"] ?? WHY.failed, view: after }, { status: 422 })
  return NextResponse.json({ view: after })
}

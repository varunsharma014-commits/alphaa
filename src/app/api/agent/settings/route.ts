export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { consentCurrent } from "@/lib/auto-approve-text"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { networkOf } from "@/lib/checks/profiles"
import { platformAvailabilityLive } from "@/lib/connector/availability"
import { requireCan } from "@/lib/team/actor"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { isSiteClerkId } from "@/lib/sites"
import { isReviewer } from "@/lib/email-gate"
import { isTestBrand, weeklyEmailDefault } from "@/lib/email-rules"

// Small owner-set flags the agent remembers (Bing/Apple listings done, a
// review link). The WordPress connection is only ever set by the plugin.
const body = z.object({
  bingPlacesDone: z.boolean().optional(),
  appleConnectDone: z.boolean().optional(),
  reviewLink: z.string().url().max(500).optional(),
  profileUrl: z.string().url().max(500).optional(), // add one profile
  autoPublishPosts: z.boolean().optional(), // Pro: publish posts with no placeholders without asking
  customerValue: z.number().int().min(1).max(10_000_000).optional(), // owner's own figure replaces my estimate
  hourlyRate: z.number().int().min(10).max(500).optional(), // the owner's own rate for the "about N hours of work" line (lib/proof; default $40)
  weeklyEmail: z.boolean().optional(), // this brand in (or out of) the owner's one weekly briefing email
})

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const s = await getAgentSettings(user.id)
  return NextResponse.json({
    webPersonEmail: s.webPersonEmail ?? null,
    wpConnected: !!s.wp,
    siteConnected: !!s.wp || !!s.site,
    platform: s.wp ? "wordpress" : s.site?.platform ?? null,
    available: await platformAvailabilityLive(user.email),
    autoPublishPosts: !!s.autoPublishPosts,
    canAutoPublish: /pro|full|growth/i.test(user.plan),
    reviewLink: s.reviewLink ?? null,
    // The weekly briefing email for this brand: the saved choice, else the default for its kind.
    weeklyEmail: s.weeklyEmail ?? weeklyEmailDefault({ paid: hasPaidPlan(user), comped: isComped(user.email), extra: isSiteClerkId(user.clerkId) }),
    weeklyEmailBlocked: isReviewer(user.email) ? "This is a review or test login, so I send it no briefing email." : isTestBrand({ name: user.businessName, url: user.websiteUrl }) ? "This is a test brand, so I send it no briefing email." : null,
  })
}

export async function POST(req: Request) {
  { const denied = await requireCan("settings"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 })
  }
  const now = new Date().toISOString()
  if (input.autoPublishPosts !== undefined) {
    if (input.autoPublishPosts && !/pro|full|growth/i.test(user.plan)) return NextResponse.json({ error: "Autopilot comes with the Pro plan.", upgrade: true }, { status: 403 })
    // Publishing without asking needs the accepted auto-approve warning first (the page opens it).
    if (input.autoPublishPosts && !consentCurrent(await getAgentSettings(user.id))) return NextResponse.json({ needsConsent: true, key: "posts", value: "auto", error: "Accept the Autopilot terms first." }, { status: 409 })
    await saveAgentSettings(user.id, { autoPublishPosts: input.autoPublishPosts })
  }
  if (input.weeklyEmail !== undefined) await saveAgentSettings(user.id, { weeklyEmail: input.weeklyEmail })
  if (input.hourlyRate !== undefined) {
    const cur = await getAgentSettings(user.id)
    await saveAgentSettings(user.id, { proof: { ...(cur.proof ?? {}), hourlyRate: input.hourlyRate } })
  }
  if (input.customerValue !== undefined) {
    await saveAgentSettings(user.id, { customerValue: { amount: input.customerValue, source: "owner", at: now } })
  }
  if (input.profileUrl) {
    if (!networkOf(input.profileUrl)) return NextResponse.json({ error: "That isn’t a Facebook, Instagram, LinkedIn, Yelp, YouTube, Nextdoor or Google link. Paste the profile’s full address." }, { status: 400 })
    const s = await getAgentSettings(user.id)
    await saveAgentSettings(user.id, { profiles: Array.from(new Set([...(s.profiles ?? []), input.profileUrl])) })
  }
  await saveAgentSettings(user.id, {
    ...(input.bingPlacesDone !== undefined ? { bingPlacesDone: input.bingPlacesDone ? now : undefined } : {}),
    ...(input.appleConnectDone !== undefined ? { appleConnectDone: input.appleConnectDone ? now : undefined } : {}),
    ...(input.reviewLink ? { reviewLink: input.reviewLink } : {}),
  })
  return NextResponse.json({ ok: true })
}

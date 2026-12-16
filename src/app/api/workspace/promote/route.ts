export const dynamic = "force-dynamic"
export const maxDuration = 120

import { friendlyError } from "@/lib/errors"
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import type { LiTargetInput } from "@/lib/linkedin-ads/resolve"
import { MAX_PER_FIELD, SENIORITY_KEYS, SIZE_KEYS } from "@/lib/linkedin-ads/resolve"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth } from "@/lib/billing"
import { metaAdsConfigured } from "@/lib/metaads/connect"
import { deadShell, getAccess, listCampaigns } from "@/lib/metaads/store"
import { forget } from "@/lib/metaads/report"
import { promoBlocker, promoDefaults, promotePost, startPromotion, stopPromotion, PROMO_DAYS } from "@/lib/metaads/promote"
import { promotablePosts, splitPicks, MIN_VIEWS_TO_RANK } from "@/lib/promote/posts"
import { statsLine } from "@/lib/social/stats"
import { linkedinAdsOn } from "@/lib/linkedin-ads/api"
import { disconnectLiAds, getLiAds, liAdsUsable, listPromos, pickLiAccount, promoteOnLinkedIn, removeFailedLiPromo, setLiPromo } from "@/lib/linkedin-ads/ops"
import { db } from "@/lib/db"
import { requireCan } from "@/lib/team/actor"

// Ads → Promote a post: the owner's best published posts (ranked by real stats where we have
// them, else "recent"), and the paused-then-approve promotion flow on Meta (and LinkedIn once
// LinkedIn grants ads access and LINKEDIN_ADS=1). Google has no promote.
const names = z.array(z.string().trim().min(1).max(80)).max(MAX_PER_FIELD)
// Who sees the LinkedIn ad. Words from the owner; resolve.ts turns them into LinkedIn ids and refuses a name it can't match.
const liTargeting = z.object({
  titles: names, functions: names, industries: names, locations: names, excludeCompanies: names,
  seniority: z.array(z.enum(SENIORITY_KEYS as [string, ...string[]])).max(10),
  sizes: z.array(z.enum(SIZE_KEYS as [string, ...string[]])).max(10),
}).partial()

const id = z.string().min(5).max(40)
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("meta_build"), socialPostId: id, accountId: id, daily: z.number().positive().max(100_000), days: z.number().int() }),
  z.object({ op: z.literal("meta_on"), id }),
  z.object({ op: z.literal("meta_off"), id }),
  z.object({ op: z.literal("li_build"), socialPostId: id, accountId: id, daily: z.number().positive().max(100_000), days: z.number().int(), notPolitical: z.boolean(), targeting: liTargeting.optional() }),
  z.object({ op: z.literal("li_on"), id }),
  z.object({ op: z.literal("li_off"), id }),
  z.object({ op: z.literal("li_remove"), id }),
  z.object({ op: z.literal("li_pick"), id: z.string().min(1).max(30) }),
  z.object({ op: z.literal("li_disconnect") }),
])

type U = NonNullable<Awaited<ReturnType<typeof currentUser>>>

async function view(user: U) {
  const [picks, access, camps, defaults, liRow, accounts] = await Promise.all([
    promotablePosts(user.id).catch(() => []),
    metaAdsConfigured() ? getAccess(user.id).catch(() => null) : null,
    listCampaigns(user.id, 50).then((l) => l.filter((c) => !deadShell(c))).catch(() => []),
    promoDefaults(user).catch(() => null),
    getLiAds(user.id).catch(() => null), // read even with LinkedIn Ads switched off, so a stored connection can always be disconnected
    db.mockActivity.findMany({ where: { userId: user.id, type: "social_account" }, select: { id: true, metadata: true } }),
  ])
  const extOf = new Map(accounts.map((a) => [a.id, (a.metadata as { externalId?: string } | null)?.externalId ?? ""]))
  const li = linkedinAdsOn() ? liRow : null
  const metaOn = !!access
  const liOn = liAdsUsable(li)
  const shown = picks.filter((p) => (p.platform === "linkedin" ? liOn : metaOn))
  const { ranked, recent } = splitPicks(shown)
  const card = (p: (typeof picks)[number]) => ({
    socialPostId: p.socialPostId, accountId: p.accountId, platform: p.platform, accountName: p.accountName, text: p.text, image: p.image, url: p.url, publishedAt: p.publishedAt,
    stats: statsLine(p.stats ?? undefined, p.platform), rate: p.rate,
    blocked: p.platform === "linkedin" ? null : promoBlocker({ from: p.platform, externalId: p.externalId, pageId: access?.picks.pageId, igUserId: access?.picks.igUserId, accountExternalId: extOf.get(p.accountId) ?? "" }),
  })
  return {
    metaOn,
    linkedin: { flag: linkedinAdsOn(), connected: !!liRow, usable: liOn, accounts: li?.accounts ?? [], pick: li?.pick ?? null, promos: liOn ? await listPromos(user.id) : [] },
    ranked: ranked.map(card), recent: recent.map(card), minViews: MIN_VIEWS_TO_RANK,
    defaults, days: PROMO_DAYS,
    promotions: camps.filter((c) => c.promoted && c.status !== "dismissed").map((c) => ({ id: c.id, name: c.name, status: c.status, daily: c.plan.dailyBudget, currency: c.currency, days: c.promoted!.days, endsAt: c.promoted!.endsAt ?? null, from: c.promoted!.from, postUrl: c.promoted!.postUrl ?? null, error: c.error ?? null, text: c.plan.ads[0]?.primaryText ?? "" })),
  }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasGrowth(user)) return NextResponse.json({ error: "Promoting posts comes with the Growth plan." }, { status: 403 })
  return NextResponse.json(await view(user))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  // teams (lib/team, policy "self"): taking a connection away = connect, everything else spends = ads
  { const denied = await requireCan(input.op === "li_disconnect" ? "connect" : "ads"); if (denied) return denied }
  // Disconnecting is never held back by the plan or the LinkedIn Ads switch: access can always be removed.
  if (input.op === "li_disconnect") {
    try {
      const r = await disconnectLiAds(user)
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status ?? 400 })
      return NextResponse.json({ said: r.said, ...(await view(user)) })
    } catch (err) {
      console.error("[promote] li_disconnect", err instanceof Error ? err.message : err)
      return NextResponse.json({ error: friendlyError(err, "That didn’t work. Nothing changed. Try again in a minute.") }, { status: 502 })
    }
  }
  if (!hasGrowth(user)) return NextResponse.json({ error: "Promoting posts comes with the Growth plan." }, { status: 403 })
  const meta = input.op.startsWith("meta")
  if (meta && !metaAdsConfigured()) return NextResponse.json({ error: "Facebook & Instagram ads are opening soon." }, { status: 409 })
  if (!meta && !linkedinAdsOn()) return NextResponse.json({ error: "LinkedIn Ads are opening soon." }, { status: 409 })
  try {
    let r: { ok: true; said: string } | { ok: false; error: string; status?: number }
    switch (input.op) {
      case "meta_build": r = await promotePost(user, input); break
      case "meta_on": r = await startPromotion(user, input.id); break
      case "meta_off": r = await stopPromotion(user, input.id); break
      case "li_build": r = await promoteOnLinkedIn(user, { ...input, targeting: input.targeting as LiTargetInput | undefined }); break
      case "li_on": r = await setLiPromo(user, input.id, true); break
      case "li_off": r = await setLiPromo(user, input.id, false); break
      case "li_remove": r = await removeFailedLiPromo(user, input.id); break
      case "li_pick": r = (await pickLiAccount(user.id, input.id)) ? { ok: true, said: "Got it." } : { ok: false, error: "That ad account isn’t on your LinkedIn login." }; break
    }
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status ?? 400 })
    if (meta) forget(user.id)
    return NextResponse.json({ said: r.said, ...(await view(user)) })
  } catch (err) {
    console.error("[promote]", input.op, err instanceof Error ? err.message : err)
    return NextResponse.json({ error: friendlyError(err, "That didn’t work. Nothing changed. Try again in a minute.") }, { status: 502 })
  }
}

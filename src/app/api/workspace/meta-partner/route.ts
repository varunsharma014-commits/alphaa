export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth, isAdmin, isComped } from "@/lib/billing"
import { checkAdAccount } from "@/lib/ad-accounts"
import { requireCan } from "@/lib/team/actor"
import { esc, sendAs, shell } from "@/lib/connector/mail"
import { metaLoginConfigured, metaPartnerConfigured } from "@/lib/metaads/connect"
import { connectPartner, dropPartnerAssets, findPartnerAssets, partnerBusinessId, partnerBusinessName, partnerMissing } from "@/lib/metaads/partner"
import { PARTNERS_URL, REMOVE_STEPS, normalizeActId, partnerEmail } from "@/lib/metaads/partner-rules"
import { getAccess, listCampaigns, removeAccess, type MetaAdsAccess } from "@/lib/metaads/store"
import { setLive } from "@/lib/metaads/ops"
import { forget } from "@/lib/metaads/report"

// Partner access to a Meta ad account, the way an ad agency gets it (lib/metaads/partner.ts,
// docs/ads-agency-access.md). GET = what the card shows. POST ops: find (is this ad account shared
// with us?), connect ("Check access" + store), send (email the steps to the ads person), disconnect.
// Every check runs here on the server; the system user token never leaves it.
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("find"), adAccount: z.string().min(3).max(200) }),
  z.object({ op: z.literal("connect"), adAccount: z.string().min(3).max(200), page: z.string().min(3).max(200), instagram: z.string().max(40).nullish(), pixel: z.string().max(40).nullish() }),
  z.object({ op: z.literal("send"), email: z.string().email().max(200) }),
  z.object({ op: z.literal("disconnect") }),
])

const founderOf = (u: { email?: string | null }) => isAdmin(u.email) || isComped(u.email)

function view(a: MetaAdsAccess | null) {
  if (!a) return null
  const acct = a.adAccounts.find((x) => x.id === a.picks.adAccountId) ?? null
  const pixel = acct ? (a.pixels[acct.id] ?? []).find((p) => p.id === a.picks.pixelId) ?? null : null
  return {
    kind: a.kind === "partner" ? "partner" as const : "login" as const,
    account: acct ? { id: acct.id, name: acct.name, currency: acct.currency, active: acct.account_status === 1 } : null,
    page: a.picks.pageId ? { id: a.picks.pageId, name: a.picks.pageName ?? a.partner?.pages.find((p) => p.id === a.picks.pageId)?.name ?? "Facebook Page" } : null,
    instagram: a.picks.igUserId ? a.picks.igName ?? a.partner?.igs.find((i) => i.id === a.picks.igUserId)?.name ?? "Instagram" : null,
    pixel: pixel?.name ?? null,
    since: a.connectedAt,
  }
}

async function state(user: { id: string; plan: string; email?: string | null }) {
  const growth = hasGrowth(user)
  const founder = founderOf(user)
  const configured = metaPartnerConfigured()
  const access = growth ? await getAccess(user.id).catch(() => null) : null
  return {
    growth, configured,
    // Founders see which setting is missing (names only). Customers just see "Opening soon".
    missing: founder && !configured ? partnerMissing() : [],
    businessId: configured ? partnerBusinessId() : null,
    // The name Meta shows for the partner (our portfolio), so the owner isn't surprised by it.
    businessName: configured && growth && !access ? await partnerBusinessName() : null,
    partnersUrl: PARTNERS_URL,
    loginHref: metaLoginConfigured() ? "/api/social/connect/meta" : null,
    connection: view(access),
  }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(await state(user))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return fail("That doesn’t look right.") }
  // Teams (lib/team/routes.ts "self"): emailing the steps = publish, the rest = connect.
  const denied = await requireCan(input.op === "send" ? "publish" : "connect")
  if (denied) return denied
  if (!hasGrowth(user)) return fail("Ads come with the Growth plan.", 403)
  const founder = founderOf(user)

  if (input.op === "disconnect") {
    const access = await getAccess(user.id)
    if (!access || access.kind !== "partner") return fail("Partner access wasn’t on.", 409)
    // Pause what I'm running first, so nothing keeps spending without me watching it.
    const running = (await listCampaigns(user.id, 50)).filter((c) => c.status === "active")
    let paused = 0
    for (const c of running) if ((await setLive(user.id, c.id, false)).ok) paused++
    const left = running.length - paused
    await dropPartnerAssets(access).catch(() => null)
    await removeAccess(user.id)
    forget(user.id)
    const said = `Done. I can’t see or change your ads any more.${paused ? ` I paused ${paused} running ${paused === 1 ? "campaign" : "campaigns"} first.` : ""}${left ? ` ${left} couldn’t be paused: pause ${left === 1 ? "it" : "them"} in Meta Ads Manager.` : ""}`
    return NextResponse.json({ ok: true, said, remove: REMOVE_STEPS, ...(await state(user)) })
  }

  if (!metaPartnerConfigured()) return fail("Partner access for Facebook & Instagram ads is opening soon.", 409)

  if (input.op === "send") {
    const today = await db.mockActivity.count({ where: { userId: user.id, type: "handoff_sent", createdAt: { gte: new Date(Date.now() - 86_400_000) } } })
    if (today >= 20) return fail("That’s a lot of emails today. Try again tomorrow.", 429)
    const biz = user.businessName?.trim() || "Our business"
    const mail = partnerEmail({ business: biz, businessId: partnerBusinessId()!, businessName: await partnerBusinessName() })
    const [intro, , ...rest] = mail.text.split("\n")
    const outro = rest[rest.length - 1]
    const html = shell(
      `<p style="margin:0 0 16px">${esc(intro)}</p><ol style="margin:0 0 16px;padding-left:20px">${mail.lines.map((l) => `<li style="margin:0 0 8px">${esc(l)}</li>`).join("")}</ol><p style="margin:0">${esc(outro)}</p>`,
      `Sent by ${esc(biz)} through Alphaa. Replies go to ${esc(biz)}.`,
    )
    try {
      await sendAs({ fromName: `${biz} via Alphaa`, to: input.email, replyTo: user.email, subject: mail.subject, html, text: mail.text })
    } catch (err) {
      console.error("[meta-partner] send", err instanceof Error ? err.message : err)
      return fail("The email didn’t send. Try again in a minute.", 502)
    }
    await db.mockActivity.create({ data: { userId: user.id, type: "handoff_sent", title: `Emailed the Meta partner access steps to ${input.email}`, metadata: { what: "meta_partner", to: input.email } } })
    return NextResponse.json({ ok: true })
  }

  if (input.op === "find") {
    const r = await findPartnerAssets(user.id, input.adAccount, founder)
    if (!r.ok) return fail(r.error, r.status ?? 400)
    return NextResponse.json(r)
  }

  // connect: the ad-account allowance first (same rule as picking an account after a Facebook login).
  const actId = normalizeActId(input.adAccount)
  if (!actId) return fail("That doesn’t look like an ad account ID.")
  const allowed = await checkAdAccount(user, "meta", actId)
  if (!allowed.ok) return fail(allowed.message, 402)
  const r = await connectPartner(user.id, { adAccount: actId, page: input.page, instagram: input.instagram ?? null, pixel: input.pixel ?? null }, founder)
  if (!r.ok) return fail(r.error, r.status ?? 400)
  forget(user.id)
  return NextResponse.json({ ok: true, notes: r.notes, ...(await state(user)) })
}

export const dynamic = "force-dynamic"
export const maxDuration = 60

// Review requests (lib/learning/review-ask.ts, owner decision 2026-11-30): I write the request,
// the business sends it. Agent Winnie sends no customer email and stores no customer names, numbers or
// addresses for this. GET = the kit (email, text message, review link, QR code, which email
// platform is ready); GET ?card=1 = the printable QR card. POST link = save the Google review
// link; POST push = put the request in their own email platform as a DRAFT (never sent from here).
import { NextResponse } from "next/server"
import { apiError } from "@/lib/api-error"
import { z } from "zod"
import { hasPro } from "@/lib/billing"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { reviewLinkFor } from "@/lib/agent/review-link"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { buildAsk, printCardHtml, qrSvg, validReviewLink } from "@/lib/learning/review-ask"
import { pushCampaign, readyPlatform } from "@/lib/email-integrations/client"
import { listIntegrations } from "@/lib/email-integrations/store"
import { PROVIDER_NAME } from "@/lib/email-integrations/types"
import { createCampaign, updateCampaign } from "@/lib/email-campaigns/store"
import { gateAsk } from "@/lib/local-os/client"

const PRO = "Review requests come with the Pro plan."

export async function GET(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: PRO }, { status: 403 })
  const link = await reviewLinkFor(user.id).catch(() => null)
  const input = { businessName: user.businessName, ownerName: user.fullName, link: link ?? "" }
  if (new URL(req.url).searchParams.get("card")) {
    // LOCAL-OS: the printed card is checked like any other ask (Google only, no Yelp, nothing offered).
    const cardGate = link ? gateAsk("Scan to leave us a review on Google", "print_card", link, undefined, [user.businessName, user.fullName]) : null
    if (cardGate?.block) return new NextResponse(cardGate.block, { status: 409, headers: { "Content-Type": "text/plain; charset=utf-8" } })
    const html = link ? printCardHtml(input) : null
    if (!html) return new NextResponse("Add your Google review link first.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } })
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } })
  }
  const [ready, all, s] = await Promise.all([readyPlatform(user.id).catch(() => null), listIntegrations(user.id).catch(() => []), getAgentSettings(user.id)])
  const connected = all.find((i) => i.status !== "broken")?.provider ?? null
  const built = link ? buildAsk(input) : null
  // LOCAL-OS: the request is checked before it is shown. A blocker holds it back and says why; the rest ride along as notes.
  const askGates = built ? [gateAsk(built.emailText, "email", link, undefined, [user.businessName, user.fullName]), gateAsk(built.sms, "sms", link, undefined, [user.businessName, user.fullName])] : []
  const held = askGates.find((g) => g.block)?.block ?? null
  return NextResponse.json({
    link,
    ask: held ? null : built,
    held,
    localNotes: askGates.flatMap((g) => g.warnings),
    qr: link && !held ? qrSvg(link) : null,
    /** Ready = connected with a list picked (a draft can go in now); connected = signed in but not set up yet. */
    platform: ready ? { provider: ready, name: PROVIDER_NAME[ready], ready: true } : connected ? { provider: connected, name: PROVIDER_NAME[connected], ready: false } : null,
    hasAddress: !!s.emailOutreach?.address?.trim(),
  })
}

const body = z.discriminatedUnion("op", [z.object({ op: z.literal("link"), url: z.string().trim().min(8).max(500) }), z.object({ op: z.literal("push") })])

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: PRO }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  // Teams: the link is a setting; putting an email in the platform is the same as handing one off.
  { const denied = await requireCan(input.op === "link" ? "settings" : "publish"); if (denied) return denied }
  if (input.op === "link") {
    const url = validReviewLink(input.url)
    if (!url) return NextResponse.json({ error: "That isn’t a Google review link. On your Google listing, tap “Ask for reviews” and copy the link it shows." }, { status: 400 })
    await saveAgentSettings(user.id, { reviewLink: url })
    return NextResponse.json({ ok: true, link: url })
  }
  const link = await reviewLinkFor(user.id).catch(() => null)
  if (!link) return NextResponse.json({ error: "Paste your Google review link and I’ll write the request.", needLink: true }, { status: 400 })
  const p = await readyPlatform(user.id).catch(() => null)
  if (!p) return NextResponse.json({ error: "Connect your email platform and pick a list, then I’ll put it there.", need: "email" }, { status: 400 })
  const ask = buildAsk({ businessName: user.businessName, ownerName: user.fullName, link })
  const askGate = gateAsk(ask.emailText, "email", link, undefined, [user.businessName, user.fullName])
  if (askGate.block) return NextResponse.json({ error: askGate.block }, { status: 409 })
  const row = await createCampaign(user.id, { v: 1, status: "draft", subject: ask.subject, preview: ask.preview, paragraphs: ask.paragraphs, cta: { label: ask.button, url: link }, topic: "Review request" })
  const r = await pushCampaign(user.id, p, row.id)
  if (!r.ok) {
    // Nothing reached their platform: don't leave a stray draft in Email & Flows.
    await updateCampaign(row.id, { status: "deleted" }).catch(() => null)
    return NextResponse.json({ error: r.error }, { status: 400 })
  }
  return NextResponse.json({ ok: true, platform: PROVIDER_NAME[p], url: r.url, listName: r.listName })
}

export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { hasGrowth } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"
import { connState, dropHeld, heldBody, holdForConnection, needsFor, waitingView } from "@/lib/needs"
import { ADS_CHOICES, WAIT_KINDS, type ItemKind, type WaitKind } from "@/lib/needs-rules"
import { hasPro } from "@/lib/billing"
import { CONNECT_STEPS, connectEmail } from "@/lib/connect-handoff"
import { codeBox, esc, sendAs, shell } from "@/lib/connector/mail"
import { tagSnippet } from "@/lib/connector/script"
import { realEmail } from "@/lib/sites"
import { track } from "@/lib/track"

// "Ask at the moment of need" (lib/needs.ts).
// GET ?kind=social,gbp   what each kind of work needs that's missing: { needs: { social: Need | null, … }, waiting: [{ need, items }] }
// POST (team policy "self"):
//   undo     { kind, id }      take back an approval that waits for a connection (publish)
//   hold     { kind: "email", id }  "Approve it" on a customer email with no email platform connected:
//                              the OK is kept, and it goes into their platform as a draft once one is (publish)
//   skip     { key }           "Skip for now" on the Tracking & Setup next-step card (connect); unskip = show them all again
//   ads      { choice }        "Where should I run your ads?" meta | google | both (ads)
//   handoff  { step, email }   email the steps to the web person / ads person (publish)
const KINDS: ItemKind[] = ["social", "gbp", "review", "calls", "site", "email", "leads", "searches", "visits"]

const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("undo"), kind: z.enum(WAIT_KINDS as [string, ...string[]]), id: z.string().min(5).max(40) }),
  z.object({ op: z.literal("hold"), kind: z.literal("email"), id: z.string().min(5).max(64) }),
  z.object({ op: z.literal("skip"), key: z.string().min(2).max(20).regex(/^[a-z_]+$/) }),
  z.object({ op: z.literal("unskip") }),
  z.object({ op: z.literal("ads"), choice: z.enum(ADS_CHOICES as [string, ...string[]]) }),
  z.object({ op: z.literal("handoff"), step: z.enum(CONNECT_STEPS as [string, ...string[]]), email: z.string().email().max(200) }),
])

export async function GET(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const kinds = (new URL(req.url).searchParams.get("kind") ?? "").split(",").filter((k): k is ItemKind => (KINDS as string[]).includes(k))
  const st = await connState(user)
  const [needs, waiting] = await Promise.all([needsFor(user, kinds, st), waitingView(user, st)])
  return NextResponse.json({ needs, waiting })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  // Teams (lib/team/routes.ts "self").
  const denied = await requireCan(input.op === "undo" || input.op === "hold" || input.op === "handoff" ? "publish" : input.op === "ads" ? "ads" : "connect")
  if (denied) return denied

  if (input.op === "undo") {
    await dropHeld(user.id, input.kind as WaitKind, input.id)
    return NextResponse.json({ ok: true })
  }
  if (input.op === "hold") {
    // The same checks the hand-off makes (lib/email-integrations/client.ts pushCampaign), minus the platform.
    if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
    const [{ getCampaign }, { readyPlatform }, s] = await Promise.all([import("@/lib/email-campaigns/store"), import("@/lib/email-integrations/client"), getAgentSettings(user.id)])
    const row = await getCampaign(user.id, input.id)
    if (!row || row.c.status !== "draft" || row.c.via) return NextResponse.json({ error: "That email isn’t a draft any more." }, { status: 409 })
    if (!s.emailOutreach?.address?.trim()) return NextResponse.json({ error: "I need your business mailing address first. The law requires it on every marketing email." }, { status: 409 })
    if (await readyPlatform(user.id)) return NextResponse.json({ error: "Your email platform is connected, so I can put it there now." }, { status: 409 })
    const held = await holdForConnection(user, "email", input.id)
    return NextResponse.json({ ...heldBody(held.need), message: held.need?.approved ?? heldBody(held.need).message })
  }
  if (input.op === "skip" || input.op === "unskip") {
    const s = await getAgentSettings(user.id)
    const next = input.op === "unskip" ? [] : Array.from(new Set([...(s.connectSkipped ?? []), input.key])).slice(-30)
    await saveAgentSettings(user.id, { connectSkipped: next })
    if (input.op === "skip") void track(user.id, "setup_skipped", { key: input.key })
    return NextResponse.json({ ok: true, skipped: next })
  }
  if (input.op === "ads") {
    if (!hasGrowth(user)) return NextResponse.json({ error: "Ads come with the Growth plan." }, { status: 403 })
    await saveAgentSettings(user.id, { adsPlatforms: { choice: input.choice as "meta" | "google" | "both", at: new Date().toISOString() } })
    return NextResponse.json({ ok: true, choice: input.choice })
  }

  // The steps email. Same daily cap and ledger row as every other hand-off (api/agent/handoff).
  const today = await db.mockActivity.count({ where: { userId: user.id, type: "handoff_sent", createdAt: { gte: new Date(Date.now() - 86_400_000) } } })
  if (today >= 20) return NextResponse.json({ error: "That’s a lot of emails today. Try again tomorrow." }, { status: 429 })
  const biz = user.businessName?.trim() || "Our business"
  const step = input.step as (typeof CONNECT_STEPS)[number]
  let managerId: string | null = null, requestedFor: string | null = null
  if (step === "gads") {
    if (!hasGrowth(user)) return NextResponse.json({ error: "Ads come with the Growth plan." }, { status: 403 })
    const m = await import("@/lib/gads/manager").then((x) => x.managerState(user)).catch(() => null)
    managerId = m?.managerId ?? null
    requestedFor = m?.step === "pending" ? m.customerId : null
  }
  const mail = connectEmail({ step, business: biz, owner: user.fullName, site: user.websiteUrl, snippet: step === "site" || step === "tracking" ? tagSnippet(user.id) : null, ownerEmail: realEmail(user.email), managerId, requestedFor })
  const html = shell(
    `<p style="margin:0 0 16px">Hi,</p><p style="margin:0 0 16px">${esc(mail.intro)}</p><ol style="margin:0 0 16px;padding-left:20px">${mail.lines.map((l) => `<li style="margin:0 0 8px">${esc(l)}</li>`).join("")}</ol>${mail.code ? codeBox(mail.code) : ""}<p style="margin:0">${esc(mail.outro)}</p>`,
    `Sent by ${esc(biz)} through Agent Winnie. Replies go to ${esc(biz)}.`,
  )
  try {
    await sendAs({ fromName: `${biz} via Agent Winnie`, to: input.email, replyTo: user.email, subject: mail.subject, html, text: `Hi,\n\n${mail.text}` })
  } catch (err) {
    console.error("[needs] handoff", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "The email didn’t send. Try again in a minute." }, { status: 502 })
  }
  await saveAgentSettings(user.id, { webPersonEmail: input.email })
  await db.mockActivity.create({ data: { userId: user.id, type: "handoff_sent", title: `Emailed the ${step === "gads" ? "Google Ads link" : step === "search" ? "Search Console" : step === "tracking" ? "lead tracking" : "website connection"} steps to ${input.email}`, metadata: { what: `connect_${step}`, to: input.email } } })
  return NextResponse.json({ ok: true })
}

export const dynamic = "force-dynamic"
export const maxDuration = 120

// Email flows (welcome, cart, win back...): I write the emails, the owner's own email platform sends
// them. GET = which flows I'd start with + the ones already written. POST write = write one flow
// (no sends); POST push = put one email of a written flow in their platform as a DRAFT through
// pushCampaign (QA and the sending-domain check run there; Agent Winnie never sends customer email).
import { NextResponse } from "next/server"
import { z } from "zod"
import { apiError } from "@/lib/api-error"
import { hasPro } from "@/lib/billing"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { runAsUser } from "@/lib/usage"
import { isNeedsOwnerNote } from "@/lib/email-campaigns/facts-rules"
import { FLOWS, recommendFlows, type FlowId } from "@/lib/email-campaigns/flows/specs"
import { listFlows, writeFlow } from "@/lib/email-campaigns/flows/write"
import { createCampaign } from "@/lib/email-campaigns/store"
import { pushCampaign, readyPlatform } from "@/lib/email-integrations/client"
import { PROVIDER_NAME } from "@/lib/email-integrations/types"

const IDS = Object.keys(FLOWS) as [FlowId, ...FlowId[]]
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("write"), flow: z.enum(IDS), facts: z.string().trim().max(1200).optional() }),
  z.object({ op: z.literal("push"), flowRowId: z.string().max(64), index: z.number().int().min(0).max(9) }),
])
const PRO = "Email flows come with the Pro plan."

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: PRO }, { status: 403 })
  const [written, ready] = await Promise.all([listFlows(user.id, 20).catch(() => []), readyPlatform(user.id).catch(() => null)])
  const type = user.businessType ?? ""
  const order = recommendFlows({ hasStore: /shop|store|retail|boutique|e-?commerce/i.test(type), hasList: !!ready, takesBookings: /salon|clinic|dental|spa|studio|repair|massage|barber|trainer|coach/i.test(type) })
  return NextResponse.json({
    platform: ready ? PROVIDER_NAME[ready] : null,
    suggested: order.map((id) => ({ id, name: FLOWS[id].name, trigger: FLOWS[id].trigger, done: written.some((w) => w.pack.flow === id) })),
    written: written.map((w) => ({ id: w.id, flow: w.pack.flow, name: w.pack.name, trigger: w.pack.trigger, exit: w.pack.exit, howTo: w.pack.howTo, emails: w.pack.emails.map((e) => ({ subject: e.subject, delayDays: e.delayDays })) })),
  })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: PRO }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  { const denied = await requireCan("publish"); if (denied) return denied }
  if (input.op === "write") {
    try {
      const pack = await runAsUser(user.id, () => writeFlow(user.id, input.op === "write" ? input.flow : "welcome", { ownerFacts: input.op === "write" ? input.facts : undefined }))
      return NextResponse.json({ ok: true, name: pack.name, count: pack.emails.length })
    } catch (e) {
      if (isNeedsOwnerNote(e)) return NextResponse.json({ error: "I need one real detail first: what do you sell or do, and what makes it worth coming back for? Send it and I’ll write these." }, { status: 422 })
      return NextResponse.json({ error: "I couldn’t write that one this time. Nothing changed. Try again in a minute." }, { status: 500 })
    }
  }
  const p = await readyPlatform(user.id).catch(() => null)
  if (!p) return NextResponse.json({ error: "Pick your email platform first, then I can put it in as a draft." }, { status: 400 })
  const row = (await listFlows(user.id, 20)).find((f) => f.id === input.flowRowId)
  const e = row?.pack.emails[input.index]
  if (!row || !e) return NextResponse.json({ error: "I can’t find that email. Refresh and try again." }, { status: 404 })
  const camp = await createCampaign(user.id, {
    v: 1, status: "draft", subject: e.subject, preview: e.preview, paragraphs: e.ps ? [...e.paragraphs, e.ps] : e.paragraphs,
    ...(row.pack.url && e.button ? { cta: { label: e.button, url: row.pack.url } } : {}), topic: `flow:${row.pack.flow}:${e.key}`,
  })
  const r = await pushCampaign(user.id, p, camp.id)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 })
  return NextResponse.json({ ok: true, url: r.url, warnings: r.warnings ?? [], note: `It’s in ${PROVIDER_NAME[p]} as a draft. Set it to start ${row.pack.trigger.toLowerCase()} there. Nothing goes out until you turn it on.` })
}

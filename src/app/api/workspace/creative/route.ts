export const dynamic = "force-dynamic"
export const maxDuration = 120

// The creative review's owner actions (lib/creative/actions.ts): "Try another headline" on a
// waiting social post or a first ad, "Improve this post" (a proposal, applied only by
// "Use this version"). Nothing here publishes; published posts can't change.
import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasGrowth, hasPro, hasMarketing } from "@/lib/billing"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { GuardrailError } from "@/lib/guardrails"
import { requireCan } from "@/lib/team/actor"
import { getPost } from "@/lib/social/store"
import { improveSocial, swapAd, swapSocial, applyImproved } from "@/lib/creative/actions"
import { creativeView } from "@/lib/creative/view"
import { imageUrl } from "@/lib/images"

const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("swap"), id: z.string().min(5).max(40), option: z.number().int().min(0).max(5) }),
  z.object({ op: z.literal("improve"), id: z.string().min(5).max(40) }),
  z.object({ op: z.literal("use_improved"), id: z.string().min(5).max(40) }),
  z.object({ op: z.literal("ad_swap"), which: z.union([z.number().int().min(0).max(9), z.literal("google")]), option: z.number().int().min(0).max(5) }),
])

// One improve per post at a time (a double tap answers with the same promise).
const running = new Map<string, Promise<unknown>>()

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }

  if (input.op === "ad_swap") {
    if (!hasPro(user) && !hasGrowth(user)) return NextResponse.json({ error: "I write your ad plan on Pro. Running the ads comes with Growth." }, { status: 403 })
    const denied = await requireCan("create")
    if (denied) return denied
    const r = await swapAd(user, input.which, input.option)
    return r.ok ? NextResponse.json({ ok: true, headline: r.headline, image: r.image, view: creativeView(r.creative, imageUrl) }) : NextResponse.json({ error: r.error }, { status: r.status })
  }

  if (!hasMarketing(user)) return NextResponse.json({ error: "Social media comes with a paid plan." }, { status: 403 })
  // A post already on the schedule goes out on its own: changing it is a publisher's call.
  const p = await getPost(user.id, input.id)
  if (!p) return NextResponse.json({ error: "That post isn’t here any more." }, { status: 404 })
  const denied = await requireCan(p.status === "scheduled" ? "publish" : "create")
  if (denied) return denied
  try {
    if (input.op === "swap") {
      const r = await swapSocial(user, input.id, input.option)
      return r.ok ? NextResponse.json({ ok: true, text: r.text, texts: r.texts ?? null, headline: r.headline, image: r.image, view: creativeView(r.creative, imageUrl) }) : NextResponse.json({ error: r.error }, { status: r.status })
    }
    if (input.op === "use_improved") {
      const r = await applyImproved(user, input.id)
      return r.ok ? NextResponse.json({ ok: true, text: r.text, texts: r.texts ?? null, headline: r.headline, image: r.image, view: creativeView(r.creative, imageUrl) }) : NextResponse.json({ error: r.error }, { status: r.status })
    }
    const key = `${user.id}:${input.id}`
    const run = (running.get(key) as ReturnType<typeof improveSocial> | undefined) ?? improveSocial(user, input.id)
    running.set(key, run)
    const r = await run.finally(() => running.delete(key))
    // A proposal only: the post's own text and picture stay as they are.
    return r.ok ? NextResponse.json({ ok: true, view: creativeView(r.creative, imageUrl) }) : NextResponse.json({ error: r.error }, { status: r.status })
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    if (err instanceof GuardrailError) return NextResponse.json({ error: err.message, guardrail: true }, { status: 409 })
    console.error("[workspace/creative]", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "I couldn’t do that just now. Try again in a minute." }, { status: 502 })
  }
}

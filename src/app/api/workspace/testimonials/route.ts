export const dynamic = "force-dynamic"

// Customer quotes the owner has collected. GET = the stored list; POST save = keep a quote with its
// source, date and whether the customer agreed to be quoted; POST consent = record the customer's
// answer or withdraw it. Only consented, non-withdrawn quotes reach the writers (lib/learning/facts.ts).
import { NextResponse } from "next/server"
import { z } from "zod"
import { apiError } from "@/lib/api-error"
import { hasPaidPlan, isComped } from "@/lib/billing"
import { currentUser } from "@/lib/connector/user"
import { requireCan } from "@/lib/team/actor"
import { listTestimonials, saveTestimonial, updateConsent } from "@/lib/reputation/testimonials"
import { citeLine, usable } from "@/lib/reputation/testimonials-rules"

const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("save"), quote: z.string().max(1500), name: z.string().max(80).nullish(), source: z.string().max(80), sourceUrl: z.string().max(300).nullish(), date: z.string().max(30).nullish(), consent: z.enum(["granted", "asked", "none"]), consentNote: z.string().max(200).nullish() }),
  z.object({ op: z.literal("consent"), id: z.string().min(5).max(64), consent: z.enum(["granted", "asked", "none"]).optional(), consentNote: z.string().max(200).nullish(), withdrawn: z.boolean().optional() }),
])
const PAID = "Saving customer quotes comes with every paid plan."

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  const list = await listTestimonials(user.id)
  return NextResponse.json({ testimonials: list, usable: usable(list).map(citeLine) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!isComped(user.email) && !hasPaidPlan(user)) return NextResponse.json({ error: PAID }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  { const denied = await requireCan("settings"); if (denied) return denied }
  if (input.op === "save") {
    const r = await saveTestimonial(user.id, input)
    return r.ok ? NextResponse.json({ ok: true, testimonial: r.testimonial }) : NextResponse.json({ error: r.error }, { status: 422 })
  }
  const t = await updateConsent(user.id, input.id, { consent: input.consent, consentNote: input.consentNote, withdrawn: input.withdrawn })
  return t ? NextResponse.json({ ok: true, testimonial: t }) : NextResponse.json({ error: "I can’t find that quote." }, { status: 404 })
}

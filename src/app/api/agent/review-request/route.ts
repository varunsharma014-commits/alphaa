export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { hasPro } from "@/lib/billing"
import { NextResponse } from "next/server"
import { createHash } from "crypto"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/connector/user"
import { reviewLinkFor } from "@/lib/agent/review-link"
import { sendAs } from "@/lib/connector/mail"
import { reviewRequestEmail } from "@/lib/review-request-email"
import { reviewRequestOptedOut, reviewRequestUnsubLinks } from "@/lib/unsubscribe"
import { footerAddress } from "@/lib/marketing-email"
import { requireCan } from "@/lib/team/actor"

// Ask a real customer for a Google review. Email goes out from
// "<Business> via Alphaa" with replies to the owner; for a phone number we hand
// back a pre-written text for the owner to send from their own phone.
// Everyone gets the same neutral ask — no filtering for happy customers,
// which Google's review policy forbids.
const body = z.object({
  name: z.string().trim().min(1).max(80),
  contact: z.string().trim().min(5).max(200),
  consent: z.literal(true),
})

const DAILY_CAP = 50

export async function POST(req: Request) {
  { const denied = await requireCan("publish"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: "Review requests come with the Pro plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try {
    input = body.parse(await req.json())
  } catch {
    return NextResponse.json({ error: "Add their first name, an email or mobile number, and tick the box." }, { status: 400 })
  }
  const link = await reviewLinkFor(user.id)
  if (!link) return NextResponse.json({ error: "I need your Google review link first.", needLink: true }, { status: 400 })

  const first = input.name.split(/\s+/)[0]
  const sms = reviewRequestEmail({ first, business: user.businessName, owner: user.fullName, link, address: "", unsubscribeUrl: "" }).sms
  const isEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.contact)
  const phone = input.contact.replace(/[^\d+]/g, "")
  if (!isEmail && phone.replace(/\D/g, "").length < 7) return NextResponse.json({ error: "That isn’t an email address or a phone number." }, { status: 400 })

  const since = new Date(Date.now() - 86_400_000)
  const recent = await db.mockActivity.findMany({ where: { userId: user.id, type: "review_request", createdAt: { gte: new Date(Date.now() - 90 * 86_400_000) } }, select: { metadata: true, createdAt: true } })
  if (recent.filter((r) => r.createdAt >= since).length >= DAILY_CAP) return NextResponse.json({ error: `That’s ${DAILY_CAP} today. I’ll pick up again tomorrow.` }, { status: 429 })
  // Only a one-way fingerprint is kept, to avoid asking the same person twice.
  const key = createHash("sha256").update(isEmail ? input.contact.toLowerCase() : phone.replace(/\D/g, "")).digest("hex")
  if (recent.some((r) => (r.metadata as { to?: string } | null)?.to === key)) return NextResponse.json({ error: `You already asked ${first} in the last 90 days. I don’t ask twice.` }, { status: 409 })

  if (isEmail) {
    if (await reviewRequestOptedOut(key)) return NextResponse.json({ error: `${first} has opted out of review request emails, so I won’t send one.` }, { status: 409 })
    const unsub = reviewRequestUnsubLinks(user.id, key)
    if (!unsub) return NextResponse.json({ error: "Email isn’t set up right now. Try again later." }, { status: 503 })
    const mail = reviewRequestEmail({ first, business: user.businessName, owner: user.fullName, city: user.city, link, address: footerAddress(), unsubscribeUrl: unsub.pageUrl })
    try {
      await sendAs({ fromName: mail.fromName, to: input.contact, replyTo: user.email, kind: "review_request", subject: mail.subject, html: mail.html, text: mail.text })
    } catch (err) {
      console.error("[review-request]", err instanceof Error ? err.message : err)
      return NextResponse.json({ error: "The email didn’t send. Try again in a minute." }, { status: 502 })
    }
  }
  await db.mockActivity.create({ data: { userId: user.id, type: "review_request", title: `Asked ${first} for a review (${isEmail ? "email" : "text"})`, metadata: { to: key, via: isEmail ? "email" : "sms" } } })
  return NextResponse.json(isEmail ? { ok: true, via: "email" } : { ok: true, via: "sms", smsHref: `sms:${phone}?&body=${encodeURIComponent(sms)}`, message: sms })
}

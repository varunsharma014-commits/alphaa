export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { Webhook } from "svix"
import { db } from "@/lib/db"
import { inboxKey } from "@/lib/email-rules"
import { parseResendEvent } from "@/lib/retention/resend-events"

// Resend → us, for OUR email only (welcome, briefing, nurture, billing notices…; Agent Winnie never
// sends customer campaigns). Signed with Svix (RESEND_WEBHOOK_SECRET, "whsec_…" from the Resend
// dashboard → Webhooks). Each delivered / opened / clicked / bounced / complained event becomes
// one EmailLog row (once per email + status), which gives per-email stats on
// /dashboard/admin/health; a hard bounce or a spam complaint stops future sends to that address
// (lib/email-gate.ts). Without the secret the route refuses everything.
export async function POST(req: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 })
  const body = await req.text()
  let payload: unknown
  try {
    payload = new Webhook(secret).verify(body, {
      "svix-id": req.headers.get("svix-id") ?? "",
      "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
      "svix-signature": req.headers.get("svix-signature") ?? "",
    })
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  const ev = parseResendEvent(payload)
  if (!ev) return NextResponse.json({ received: true, kept: false })

  try {
    for (const to of ev.to) {
      const inbox = inboxKey(to)
      // Once per email + status (Resend retries, and an email can be opened many times).
      const seen = await db.emailLog.findFirst({ where: { inbox, status: ev.status, meta: { path: ["emailId"], equals: ev.emailId } }, select: { id: true } })
      if (seen) continue
      // Which of our emails this was: the newest send to that inbox with the same subject.
      const sent = await db.emailLog.findFirst({
        where: { inbox, status: "sent", createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) }, ...(ev.subject ? { subject: ev.subject } : {}) },
        orderBy: { createdAt: "desc" },
        select: { kind: true, userId: true },
      })
      await db.emailLog.create({ data: { inbox, kind: sent?.kind ?? "unknown", status: ev.status, subject: ev.subject, userId: sent?.userId ?? null, reason: ev.detail, meta: { emailId: ev.emailId } } })
      if (ev.status === "bounced" || ev.status === "complained") console.log(`[resend] ${ev.status}: ${inbox} will not be emailed again${ev.detail ? ` (${ev.detail})` : ""}`)
    }
  } catch (e) {
    console.error("[resend] webhook", e instanceof Error ? e.message : e)
    return NextResponse.json({ error: "retry" }, { status: 500 })
  }
  return NextResponse.json({ received: true, kept: true })
}

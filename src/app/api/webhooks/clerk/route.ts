export const dynamic = "force-dynamic"
import { NextRequest, NextResponse } from "next/server"
import { Webhook } from "svix"
import { db } from "@/lib/db"
import { disconnectSite } from "@/lib/connector/connection"
import { cleanIntent } from "@/lib/plan-intent"
import { rememberIntent } from "@/lib/plan-intent-store"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const headers = {
    "svix-id": req.headers.get("svix-id") ?? "",
    "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
    "svix-signature": req.headers.get("svix-signature") ?? "",
  }

  let event: any
  try {
    const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET!)
    event = wh.verify(body, headers)
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  if (event.type === "user.created") {
    const { id, email_addresses, first_name, last_name } = event.data
    const email = email_addresses[0]?.email_address ?? ""
    const fullName = [first_name, last_name].filter(Boolean).join(" ") || null
    const created = await db.user.create({ data: { clerkId: id, email, fullName, subscriptionStatus: "none" } })

    // The plan picked before signing up (/signup?plan=…&scan=… puts it in Clerk's unsafe
    // metadata): saved on the account now, so any later link restores it even if this person
    // never reaches /onboarding today. User-writable, so it goes through cleanIntent().
    const picked = cleanIntent((event.data.unsafe_metadata as { intent?: unknown } | null | undefined)?.intent)
    if (picked) await rememberIntent(created.id, { choice: picked.plan ? { plan: picked.plan, annual: picked.annual === true } : null, scan: picked.scan }, null)

    // No email here: an account without a plan is not "live". The welcome email goes out when
    // a plan turns on (lib/welcome.ts, from lib/plan-activation.ts / Shopify billing / a comped
    // account's setup). Unpaid accounts are followed up by the convert emails (/api/cron/convert).
  }

  if (event.type === "user.deleted") {
    // The login and every extra website it owns (lib/sites.ts). Revoke website tokens first
    // (Webflow: revoke_authorization), best effort; the rows (and tokens) are deleted below.
    const rows = await db.user.findMany({ where: { OR: [{ clerkId: event.data.id }, { clerkId: { startsWith: `site:${event.data.id}:` } }] }, select: { id: true } })
    for (const r of rows) await disconnectSite(r.id).catch((e) => console.error("[Clerk Webhook] disconnect on delete", e))
    await db.user.deleteMany({ where: { OR: [{ clerkId: event.data.id }, { clerkId: { startsWith: `site:${event.data.id}:` } }] } })
    // Teams: a deleted login leaves every brand it worked on.
    if (event.data.id) await db.teamMember.updateMany({ where: { clerkId: event.data.id }, data: { status: "removed", briefing: false } }).catch(() => null)
  }

  return NextResponse.json({ received: true })
}

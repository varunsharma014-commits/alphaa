export const dynamic = "force-dynamic"
export const maxDuration = 60

import { NextResponse } from "next/server"
import { verifyWixWebhook, wixEventKind, wixPublicKeyPem } from "@/lib/connector/wix-app"
import { wixInstalled, wixRemoved } from "@/lib/connector/wix-attach"
import { reconcileWixBilling } from "@/lib/connector/wix-billing"

// POST /api/webhooks/wix
// One address for every Wix app-instance event (set in the Wix app dashboard → Webhooks):
//   App Instance Installed          → a site we already know is connected again (a reinstall)
//   App Instance Removed            → the connection and the Wix-paid state for that install go; the account stays
//   Paid Plan Purchased / Changed / Auto Renewal Cancelled (and converted, reactivated, transferred)
//                                   → re-read what the site pays for from Wix and apply it
// The body is a JWT signed with the app's key pair (RS256); we hold the public key (WIX_PUBLIC_KEY).
// Anything not signed by Wix is refused. Wix expects 200 once we have it, so an event we don't use
// is answered 200 and ignored; a failure of OURS answers 500 so Wix sends it again.
export async function POST(req: Request) {
  if (!wixPublicKeyPem()) {
    console.error("[wix webhook] WIX_PUBLIC_KEY is not set: refusing every event")
    return NextResponse.json({ error: "not configured" }, { status: 503 })
  }
  const body = await req.text()
  const event = verifyWixWebhook(body)
  if (!event) return NextResponse.json({ error: "bad signature" }, { status: 401 })

  const kind = wixEventKind(event.eventType)
  try {
    if (kind === "removed") {
      const r = await wixRemoved(event.instanceId)
      return NextResponse.json({ ok: true, kind, ...r })
    }
    if (kind === "installed") {
      const r = await wixInstalled(event.instanceId)
      return NextResponse.json({ ok: true, kind, result: r })
    }
    if (kind === "plan") {
      const n = await reconcileWixBilling(event.instanceId)
      return NextResponse.json({ ok: true, kind, paid: n })
    }
    return NextResponse.json({ ok: true, ignored: event.eventType.slice(0, 80) })
  } catch (e) {
    console.error("[wix webhook]", event.eventType.slice(0, 80), e instanceof Error ? e.message : e)
    return NextResponse.json({ error: "try again" }, { status: 500 })
  }
}

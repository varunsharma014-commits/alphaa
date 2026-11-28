export const dynamic = "force-dynamic"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { fingerprint, optOut, updateCampaign } from "@/lib/email-campaigns/store"
import { attachMailbox } from "@/lib/email-mailbox/connect"
import { mailboxByAccount, patchMailbox, readMailboxState, removeMailboxRow } from "@/lib/email-mailbox/store"
import { parseWebhook, verifySignature } from "@/lib/email-mailbox/unipile"

// Unipile events for business mailboxes (lib/email-mailbox). Signed: `unipile-signature`
// (HMAC-SHA256 of "<t>.<raw body>" with UNIPILE_WEBHOOK_SECRET). The Unipile license is shared
// with GIGABOOST, so events for accounts that aren't one of our mailboxes are ignored.
//   email.new.bounce  → that address is opted out of THAT brand (reason bounced) + counted on its newest mailbox campaign
//   account.*         → the mailbox is marked broken / running / removed
//   account.add       → a sign-in whose tab was closed before the callback: attached (or refused + deleted) the same way
export async function POST(req: NextRequest) {
  const secret = process.env.UNIPILE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: "Not configured" }, { status: 503 })
  const raw = await req.text()
  if (!verifySignature(secret, req.headers.get("unipile-signature"), raw)) return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  let json: unknown
  try { json = JSON.parse(raw) } catch { return NextResponse.json({ ok: true, ignored: "not json" }) }
  const ev = parseWebhook(json)

  if (ev.kind === "added") {
    const st = readMailboxState(ev.state, Date.now())
    if (!st) return NextResponse.json({ ok: true, ignored: "not ours" })
    const r = await attachMailbox(st.u, ev.accountId, st.t).catch(() => null)
    return NextResponse.json({ ok: true, attached: !!r?.ok })
  }
  if (ev.kind === "ignore") return NextResponse.json({ ok: true, ignored: ev.event })
  const hit = await mailboxByAccount(ev.accountId)
  if (!hit) return NextResponse.json({ ok: true, ignored: "not one of our mailboxes" })

  if (ev.kind === "account") {
    if (ev.status === "removed") await removeMailboxRow(hit.userId)
    else await patchMailbox(hit.userId, ev.status === "running" ? { status: "ok", error: undefined } : { status: "broken", error: "Your mailbox needs you to sign in again." })
    return NextResponse.json({ ok: true })
  }

  // Bounce: only addresses a mailbox campaign of this brand went to.
  const rows = await db.mockActivity.findMany({ where: { userId: hit.userId, type: "email_campaign", metadata: { path: ["channel"], equals: "mailbox" } }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, metadata: true } })
  let changed = 0
  let campaignId: string | null = null
  let count = 0
  for (const email of ev.addresses) {
    const row = rows.find((r) => ((r.metadata as { to?: { e: string }[] } | null)?.to ?? []).some((t) => t.e === email))
    if (!row) continue
    if (await optOut(hit.userId, fingerprint(email), "bounced")) {
      changed++
      if (!campaignId) { campaignId = row.id; count = (row.metadata as { bounced?: number } | null)?.bounced ?? 0 }
      if (campaignId === row.id) count++
    }
  }
  if (campaignId) await updateCampaign(campaignId, { bounced: count })
  return NextResponse.json({ ok: true, removed: changed })
}

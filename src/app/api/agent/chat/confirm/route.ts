export const dynamic = "force-dynamic"
export const maxDuration = 120

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { getActor, requireCan } from "@/lib/team/actor"
import { goLive, type GoLiveBody } from "@/lib/team/review"
import { goLiveMode } from "@/lib/team/permissions"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { GuardrailError } from "@/lib/guardrails"
import { moveItem } from "@/lib/calendar/move"
import { approveItem } from "@/lib/workspace/approve-item"
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { readConfirmToken } from "@/lib/chat/confirm"
import { saveMemory, saveTurn } from "@/lib/chat/memory"
import { logChat } from "@/lib/chat/deps"
import { BLANKS_ASK, EDIT, blanksChip } from "@/lib/chat/exec"
import { calendarTz, whenLabel } from "@/lib/calendar/tz"
import { getAgentSettings } from "@/lib/agent/settings"
import { getDraft } from "@/lib/draft-versions"

// The tap on a chat confirm chip ("Post it now?", "Schedule it for Thursday?", "Remember this?").
// The signed token names ONE action for this brand and this person (lib/chat/confirm.ts, 30 min).
// It runs through the same helpers as the page buttons (lib/workspace/approve-item.ts): team
// roles first (a reviewer's tap approves for a publisher, a creator's sends for review), then
// plan gates, quotas, banned words, the originality check, and "Approved, waiting for a
// connection". Team policy "self" (lib/team/routes.ts).
const body = z.object({ t: z.string().min(20).max(1500) })

const NOUN = { social: "social post", gbp: "Google post", site: "website post", review: "review reply", email: "customer email" } as const

export async function POST(req: Request) {
  const user = await currentUser()
  const actor = await getActor()
  if (!user || !actor) return apiError("signed_out")
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return apiError("bad_request") }
  const claim = readConfirmToken(input.t)
  if (!claim || claim.userId !== user.id || claim.person !== actor.clerkId) return NextResponse.json({ error: "That button has expired. Ask me again and I’ll bring it back." }, { status: 410 })
  const a = claim.action

  const done = async (blocks: Block[], summary: string, ok = true) => {
    const m: Message = agent(blocks)
    await Promise.all([logChat(user.id, `confirm:${a.do}`, ok, summary, a), saveTurn(user.id, actor.clerkId, [m])])
    return NextResponse.json({ ok: true, messages: [m] })
  }

  try {
    if (a.do === "remember") {
      { const denied = await requireCan("settings"); if (denied) return denied }
      const r = await saveMemory(user.id, a)
      const said = r.duplicate ? "I already had that. It’s saved." : r.replaced ? "Updated. I’ll use the new one from now on." : a.kind === "fact" ? "Saved. I’ll remember that about your business." : "Saved. I’ll follow that in what I write and when I plan your week."
      return done([{ kind: "text", text: said }], `Remembered: ${a.text.slice(0, 120)}`)
    }

    if (a.do === "move") {
      { const denied = await requireCan("publish"); if (denied) return denied }
      const r = await moveItem(user, a.kind, a.id, a.at, true)
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status ?? 409 })
      return done([{ kind: "text", text: "Done. I moved it." }], `Moved a ${NOUN[a.kind]} (confirmed)`)
    }

    // Approve. Teams: only a publisher, an admin or the owner makes it go live (lib/team/review.ts).
    if (goLiveMode(actor.role) !== "publish") {
      const held = await goLive(user.id, a.kind, a.id, actor)
      if (held) {
        const b = (await held.json().catch(() => ({}))) as Partial<GoLiveBody> & { error?: string }
        if (!held.ok) return NextResponse.json({ error: b.error ?? "You can’t send this on.", role: true }, { status: held.status })
        return done([{ kind: "text", text: b.message ?? "Sent on." }], `${b.review === "approved" ? "Approved for a publisher" : "Sent for review"}: ${NOUN[a.kind]}`)
      }
    }
    const r = await approveItem(user, a.kind, a.id, { at: a.at ?? null, trim: a.trim })
    if (!r.ok) {
      // The draft has [blanks] the button didn't know about (it changed since): ask, never a dead end.
      if (a.kind === "site" && !a.trim) {
        const d = await getDraft(user.id, a.id)
        const chip = d && d.status !== "published" ? blanksChip(user.id, actor.clerkId, { id: a.id, title: d.title, text: d.markdown }, { at: a.at, whenLabel: a.at ? whenLabel(a.at, calendarTz(user, (await getAgentSettings(user.id)).calendar).tz) : null }) : null
        if (chip) return done([{ kind: "text", text: BLANKS_ASK }, { kind: "chips", items: [chip, EDIT.site] }], "Asked to confirm: website post without its blanks", false)
      }
      await logChat(user.id, "confirm:approve", false, `Not approved: ${r.error.slice(0, 140)}`, a)
      if (r.banned) return NextResponse.json({ error: r.error, banned: r.banned, confirmBanned: true }, { status: 409 })
      return NextResponse.json({ error: r.error, ...(r.quota ? { quota: true, buy: true } : {}) }, { status: r.status })
    }
    if (r.waiting) {
      // Approved, waiting for a connection: the OK is kept; the ask sits right here (lib/needs.ts).
      const chips: Chip[] = (r.need?.options ?? []).filter((o) => o.href).slice(0, 3).map((o, i) => ({ label: o.label, action: { type: "link" as const, href: o.href! }, primary: i === 0 }))
      return done([{ kind: "text", text: r.said }, ...(r.need?.askOwner ? [{ kind: "text" as const, text: r.need.askOwner }] : []), ...(chips.length ? [{ kind: "chips" as const, items: chips }] : [])], `Approved a ${NOUN[a.kind]}, waiting for a connection`)
    }
    const see: Block[] = r.url ? [{ kind: "chips", items: [{ label: "See it", action: { type: "link", href: r.url }, primary: true }] }] : []
    return done([{ kind: "text", text: r.said }, ...see], `Approved a ${NOUN[a.kind]} (confirmed in chat)`)
  } catch (err) {
    if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
    if (err instanceof GuardrailError) return NextResponse.json({ error: err.message, guardrail: true }, { status: 409 })
    console.error("[agent/chat/confirm]", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Something went wrong. Nothing was published." }, { status: 500 })
  }
}

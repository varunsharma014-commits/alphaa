export const dynamic = "force-dynamic"
export const maxDuration = 120

import { apiError } from "@/lib/api-error"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasMarketing } from "@/lib/billing"
import { createPost, deletePost, getPost, listAccounts, removeAccount, savePost } from "@/lib/social/store"
import { publishPost } from "@/lib/social/publish"
import { socialThread as thread } from "@/lib/social/thread"
import { agent } from "@/lib/agent/types"
import { bannedBody, ownerBannedHit } from "@/lib/owner-edit-check"
import { requireCan } from "@/lib/team/actor"
import { track } from "@/lib/track"
import { gateSocialStep } from "@/lib/social-os/run"

const body = z.object({ op: z.enum(["approve", "post_now", "unschedule", "delete", "disconnect"]), id: z.string().min(5).max(40) })
/** The owner's own words, as a draft for the accounts they pick (no rewrite, no picture). It still waits for their OK. */
const write = z.object({ op: z.literal("write"), text: z.string().trim().min(2).max(3000), accountIds: z.array(z.string().min(5).max(40)).min(1).max(20) })

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json({ messages: await thread(user) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasMarketing(user)) return NextResponse.json({ error: "Social media comes with a paid plan." }, { status: 403 })
  const raw = await req.json().catch(() => null)
  if (raw?.op === "write") {
    const w = write.safeParse(raw)
    if (!w.success) return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 })
    const denied = await requireCan("publish")
    if (denied) return denied
    const hit = await ownerBannedHit(user.id, [w.data.text])
    if (hit) return NextResponse.json(...bannedBody(hit))
    const mine = new Set((await listAccounts(user.id)).filter((a) => a.status === "active").map((a) => a.id))
    const accountIds = w.data.accountIds.filter((id) => mine.has(id))
    if (!accountIds.length) return NextResponse.json({ error: "Pick one of your connected accounts." }, { status: 400 })
    const post = await createPost(user.id, { text: w.data.text, imageId: null, videoAssetId: null, accountIds, status: "draft", scheduledFor: null, source: "manual", title: w.data.text.split("\n")[0].slice(0, 120) })
    return NextResponse.json({ id: post.id, messages: [agent([{ kind: "text", text: "Saved as a draft. It waits for your OK." }]), ...(await thread(user))] })
  }
  let input: z.infer<typeof body>
  try { input = body.parse(raw) } catch { return NextResponse.json({ error: "That doesn’t look right." }, { status: 400 }) }
  const denied = await requireCan(input.op === "disconnect" ? "connect" : "publish")
  if (denied) return denied
  let said = "Done."
  let note = ""
  if (input.op === "disconnect") {
    said = (await removeAccount(user.id, input.id)) ? "Disconnected. I won’t post there any more." : "That account isn’t connected."
  } else if (input.op === "delete") {
    const gone = await deletePost(user.id, input.id)
    if (gone) void track(user.id, "draft_deleted", { kind: "social", id: input.id })
    said = gone ? "Deleted." : "That post isn’t here any more."
  } else {
    const p = await getPost(user.id, input.id)
    if (!p) return NextResponse.json({ error: "That post isn’t here any more." }, { status: 404 })
    // The owner's own edits: their banned words are flagged before it goes out (they can confirm).
    if (input.op === "post_now" || input.op === "approve") {
      const hit = await ownerBannedHit(user.id, [p.text, p.title, ...Object.values(p.texts ?? {})])
      if (hit) return NextResponse.json(...bannedBody(hit))
    }
    if (input.op === "post_now") {
      if (!p.accountIds.length) return NextResponse.json({ error: "Connect a social account and I’ll post it." }, { status: 409 })
      const pre = await gateSocialStep("publish", user.id, p, { ownerOk: true }).catch(() => null)
      note = pre?.warnings.filter((w) => /because you asked/.test(w)).join(" ") ?? ""
      let r: Awaited<ReturnType<typeof publishPost>>
      try {
        r = await publishPost(user.id, p.id, { ownerAction: true })
      } catch (err) {
        if (isQuotaError(err)) return NextResponse.json(...quotaBody(err))
        throw err
      }
      said = (note ? note + " " : "") + (r?.status === "published" ? "Posted." : r?.status === "partial" ? "Posted to some of your accounts. The rest are below." : "It didn’t post. The reason is below, with a way to try again.")
    } else if (input.op === "approve") {
      const at = !p.scheduledFor || Date.parse(p.scheduledFor) < Date.now() ? new Date(Date.now() + 5 * 60_000).toISOString() : p.scheduledFor
      const g = await gateSocialStep("schedule", user.id, p, { ownerOk: true, at }).catch(() => null)
      if (g?.block) return NextResponse.json({ messages: [agent([{ kind: "text", text: g.block }]), ...(await thread(user))] })
      p.status = "scheduled"
      p.ownerOk = true
      p.scheduledFor = at
      await savePost(user.id, p)
      void track(user.id, "draft_approved", { kind: "social", id: p.id })
      said = `${g?.warnings.filter((w) => /because you asked/.test(w)).join(" ") ?? ""} Approved. It goes out on schedule.`.trim()
    } else {
      p.status = "draft"
      await savePost(user.id, p)
      said = "On hold. It waits for your OK."
    }
  }
  return NextResponse.json({ messages: [agent([{ kind: "text", text: said }]), ...(await thread(user))] })
}

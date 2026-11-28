export const dynamic = "force-dynamic"
export const maxDuration = 30

import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"
import { logActivity } from "@/lib/activity"
import { createAuthLink, unipileEnabled } from "@/lib/email-mailbox/client"
import { checkMailboxNow, disconnectMailbox, setMethod } from "@/lib/email-mailbox/connect"
import { getMailbox, mailboxView, signMailboxState } from "@/lib/email-mailbox/store"
import { senderState } from "@/lib/email-mailbox/state"

// "How it sends" on Email & Flows. link = a Unipile hosted sign-in for Google Workspace or
// Microsoft 365 (business mailboxes only, checked in the callback); check = re-check the mailbox;
// disconnect = delete the Unipile account; choose = the brand's one sending method.
// Team policy "self" (lib/team/routes.ts): link/check/disconnect = connect, choose = settings.
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("link") }),
  z.object({ op: z.literal("check") }),
  z.object({ op: z.literal("disconnect") }),
  z.object({ op: z.literal("choose"), method: z.enum(["tool", "mailbox", "domain"]) }),
])

const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://alphaa.app"

async function view(userId: string) {
  const st = await senderState(userId)
  return { enabled: unipileEnabled(), mailbox: mailboxView(st.mailbox), method: st.method, chosen: st.chosen, ready: st.ready }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json(await view(user.id))
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That didn’t come through. Try again." }, { status: 400 }) }
  const denied = await requireCan(input.op === "choose" ? "settings" : "connect")
  if (denied) return denied

  if (input.op === "link") {
    if (!unipileEnabled()) return NextResponse.json({ error: "Sending from your mailbox opens soon." }, { status: 400 })
    try {
      const url = await createAuthLink(`${APP()}/api/email/mailbox/callback`, signMailboxState(user.id))
      return NextResponse.json({ url })
    } catch {
      return NextResponse.json({ error: "I couldn’t start the sign in. Try again in a minute." }, { status: 502 })
    }
  }
  if (input.op === "check") {
    const r = await checkMailboxNow(user.id)
    return NextResponse.json({ ...(await view(user.id)), ...(r.ok ? { note: `${r.mailbox.email} is ready to send.` } : { note: r.error }) })
  }
  if (input.op === "disconnect") {
    const had = await getMailbox(user.id)
    await disconnectMailbox(user.id)
    if (had) await logActivity(user.id, "email_mailbox_removed", `Disconnected ${had.email}. I won’t send from it any more.`, "")
    return NextResponse.json({ ...(await view(user.id)), note: "Disconnected. I won’t send from that mailbox any more." })
  }
  // choose: only a way that is ready can be picked.
  const st = await senderState(user.id)
  if (!st.ready[input.method]) return NextResponse.json({ error: input.method === "tool" ? "Connect Klaviyo or Mailchimp and pick a list first." : input.method === "mailbox" ? "Connect your business mailbox first." : "Verify your domain first." }, { status: 400 })
  await setMethod(user.id, input.method)
  return NextResponse.json({ ...(await view(user.id)), note: "Done. That’s how your emails go out now." })
}

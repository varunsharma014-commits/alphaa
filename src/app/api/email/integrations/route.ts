export const dynamic = "force-dynamic"
export const maxDuration = 120

import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"
import type { Action } from "@/lib/team/permissions"
import { logActivity } from "@/lib/activity"
import { PROVIDER_NAME, type Provider } from "@/lib/email-integrations/payloads"
import { connectKlaviyo, importList, pickList, pushCampaign, remoteLists, scheduleCampaign } from "@/lib/email-integrations/client"
import { getIntegration, listIntegrations, providerConfigured, publicView, removeIntegration } from "@/lib/email-integrations/store"

// Mailchimp / Klaviyo on Email & Flows. Ops: key (Klaviyo private key), lists, pick, import
// (subscribed people only, consent box required), push (approved email → a DRAFT campaign in
// their tool; `when` = schedule it, only when the owner picked a time), schedule, disconnect.
// Team policy "self": push/schedule = publish, import = settings, key/pick/lists/disconnect = connect.
const provider = z.enum(["mailchimp", "klaviyo"])
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("key"), provider: z.literal("klaviyo"), key: z.string().trim().min(10).max(200) }),
  z.object({ op: z.literal("lists"), provider }),
  z.object({ op: z.literal("pick"), provider, listId: z.string().trim().min(1).max(80) }),
  z.object({ op: z.literal("import"), provider, consent: z.literal(true) }),
  z.object({ op: z.literal("push"), provider, id: z.string().max(64), when: z.string().max(40).optional() }),
  z.object({ op: z.literal("schedule"), provider, id: z.string().max(64), when: z.string().max(40) }),
  z.object({ op: z.literal("disconnect"), provider }),
])
const POLICY: Record<string, Action> = { key: "connect", lists: "connect", pick: "connect", disconnect: "connect", import: "settings", push: "publish", schedule: "publish" }

async function state(userId: string) {
  const all = await listIntegrations(userId)
  const of = (p: Provider) => ({ configured: providerConfigured(p), connection: publicView(all.find((i) => i.provider === p) ?? null) })
  return { mailchimp: of("mailchimp"), klaviyo: of("klaviyo") }
}

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  return NextResponse.json({ integrations: await state(user.id) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That didn’t come through. Try again." }, { status: 400 }) }
  const denied = await requireCan(POLICY[input.op])
  if (denied) return denied
  if (!providerConfigured(input.provider)) return NextResponse.json({ error: `${PROVIDER_NAME[input.provider]} is coming soon.` }, { status: 400 })
  const err = (error: string) => NextResponse.json({ error }, { status: 400 })
  const done = async (extra: Record<string, unknown> = {}) => NextResponse.json({ ...extra, integrations: await state(user.id) })

  switch (input.op) {
    case "key": {
      const r = await connectKlaviyo(user.id, input.key)
      return r.ok ? done({ note: `Connected Klaviyo (${r.account}). Now pick which list to use.` }) : err(r.error)
    }
    case "lists": {
      const r = await remoteLists(user.id, input.provider)
      return r.ok ? done({ lists: r.lists }) : err(r.error)
    }
    case "pick": {
      const r = await pickList(user.id, input.provider, input.listId)
      return r.ok ? done({ note: `Using “${r.list.name}”.` }) : err(r.error)
    }
    case "import": {
      const r = await importList(user.id, input.provider)
      if (!r.ok) return err(r.error)
      const parts = [`Added ${r.added.toLocaleString("en-US")} from “${r.listName}”. Your list has ${r.total.toLocaleString("en-US")}.`]
      if (r.already) parts.push(`${r.already} were already on it.`)
      if (r.optedOut) parts.push(`${r.optedOut} unsubscribed from you before, so I left them off.`)
      if (r.skipped) parts.push(`${r.skipped} aren’t subscribed in ${PROVIDER_NAME[input.provider]}, so I skipped them.`)
      if (r.overCap) parts.push(`${r.overCap} didn’t fit: the list holds up to 2,000.`)
      return done({ note: parts.join(" ") })
    }
    case "push": {
      const r = await pushCampaign(user.id, input.provider, input.id, input.when)
      if (!r.ok) return err(r.error)
      const name = PROVIDER_NAME[input.provider]
      return done({ url: r.url, note: r.scheduledFor ? `It’s in ${name} and goes out to “${r.listName}” at the time you picked. ${name} sends it.` : `It’s in ${name} as a draft for “${r.listName}”. Nothing goes out until you send or schedule it there.` })
    }
    case "schedule": {
      const r = await scheduleCampaign(user.id, input.provider, input.id, input.when)
      return r.ok ? done({ note: `Scheduled in ${PROVIDER_NAME[input.provider]}.` }) : err(r.error)
    }
    case "disconnect": {
      if (await getIntegration(user.id, input.provider)) {
        await removeIntegration(user.id, input.provider)
        await logActivity(user.id, "email_integration_removed", `Disconnected ${PROVIDER_NAME[input.provider]}`, "")
      }
      return done({ note: `Disconnected ${PROVIDER_NAME[input.provider]}. People already on your list stay there.` })
    }
  }
}

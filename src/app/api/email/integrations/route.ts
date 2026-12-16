export const dynamic = "force-dynamic"
export const maxDuration = 120

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { requireCan } from "@/lib/team/actor"
import type { Action } from "@/lib/team/permissions"
import { logActivity } from "@/lib/activity"
import { runPayoffs } from "@/lib/agent/payoff"
import { PLATFORMS, PROVIDERS, PROVIDER_NAME, type Provider } from "@/lib/email-integrations/types"
import { connectKey, pickList, pushCampaign, remoteLists, remoteSenders, scheduleCampaign, setSender } from "@/lib/email-integrations/client"
import { getIntegration, listIntegrations, providerConfigured, publicView, removeIntegration } from "@/lib/email-integrations/store"

// The owner's email platform on Email & Flows (one per brand). Ops: key (API key platforms; url for
// ActiveCampaign), lists, pick, senders, sender (pick or type the From address), push (approved email →
// a DRAFT campaign in their platform; Agent Winnie never sends customer emails itself;
// `when` = schedule it, only when the owner picked a time), schedule, disconnect.
// Team policy "self": push/schedule = publish, the rest = connect.
const provider = z.enum(PROVIDERS)
const body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("key"), provider, key: z.string().trim().min(10).max(2000), url: z.string().trim().max(200).optional() }),
  z.object({ op: z.literal("lists"), provider }),
  z.object({ op: z.literal("pick"), provider, listId: z.string().trim().min(1).max(80) }),
  z.object({ op: z.literal("senders"), provider }),
  z.object({ op: z.literal("sender"), provider, email: z.string().trim().min(3).max(200), name: z.string().trim().max(100).optional() }),
  z.object({ op: z.literal("push"), provider, id: z.string().max(64), when: z.string().max(40).optional() }),
  z.object({ op: z.literal("schedule"), provider, id: z.string().max(64), when: z.string().max(40) }),
  z.object({ op: z.literal("disconnect"), provider }),
])
const POLICY: Record<string, Action> = { key: "connect", lists: "connect", pick: "connect", senders: "connect", sender: "connect", disconnect: "connect", push: "publish", schedule: "publish" }

async function state(userId: string) {
  const all = await listIntegrations(userId)
  return Object.fromEntries(PROVIDERS.map((p) => [p, { configured: providerConfigured(p), connection: publicView(all.find((i) => i.provider === p) ?? null) }])) as Record<Provider, { configured: boolean; connection: ReturnType<typeof publicView> }>
}

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json({ integrations: await state(user.id) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That didn’t come through. Try again." }, { status: 400 }) }
  const denied = await requireCan(POLICY[input.op])
  if (denied) return denied
  const p = input.provider
  const name = PROVIDER_NAME[p]
  if (!providerConfigured(p)) return NextResponse.json({ error: `${name} is coming soon.` }, { status: 400 })
  const err = (error: string) => NextResponse.json({ error }, { status: 400 })
  const done = async (extra: Record<string, unknown> = {}) => NextResponse.json({ ...extra, integrations: await state(user.id) })

  switch (input.op) {
    case "key": {
      if (PLATFORMS[p].auth === "oauth") return err(`${name} connects by signing in.`)
      const r = await connectKey(user.id, p, input.key, input.url)
      if (!r.ok) return err(r.error)
      await runPayoffs(user.id, ["email"]).catch(() => null)
      return done({ note: `Connected ${name} (${r.account}). Now pick which ${PLATFORMS[p].listWord} to use.` })
    }
    case "lists": {
      const r = await remoteLists(user.id, p)
      return r.ok ? done({ lists: r.lists }) : err(r.error)
    }
    case "pick": {
      const r = await pickList(user.id, p, input.listId)
      if (!r.ok) return err(r.error)
      // The list is picked: the result now offers this month's email as a draft (lib/agent/payoff.ts).
      const [payoff] = await runPayoffs(user.id, ["email"]).catch(() => [])
      return done({ note: `Using “${r.list.name}”.`, payoff: payoff ?? null })
    }
    case "senders": {
      const r = await remoteSenders(user.id, p)
      return r.ok ? done({ senders: r.senders }) : err(r.error)
    }
    case "sender": {
      const r = await setSender(user.id, p, input.email, input.name)
      if (!r.ok) return err(r.error)
      // The From address can be the last thing missing: an email approved earlier goes in as a draft now (lib/needs.ts).
      await runPayoffs(user.id, ["email"]).catch(() => null)
      return done({ note: `Emails will come from ${r.email}.` })
    }
    case "push": {
      const r = await pushCampaign(user.id, p, input.id, input.when)
      if (!r.ok) return err(r.error)
      return done({ url: r.url, note: r.scheduledFor ? `It’s in ${name} and goes out to “${r.listName}” at the time you picked. ${name} sends it.` : `It’s in ${name} as a draft for “${r.listName}”. Nothing goes out until you send or schedule it there.${r.warnings?.length ? ` Worth a look: ${r.warnings.slice(0, 3).join(" ")}` : ""}` })
    }
    case "schedule": {
      const r = await scheduleCampaign(user.id, p, input.id, input.when)
      return r.ok ? done({ note: `Scheduled in ${name}.` }) : err(r.error)
    }
    case "disconnect": {
      if (await getIntegration(user.id, p)) {
        await removeIntegration(user.id, p)
        await logActivity(user.id, "email_integration_removed", `Disconnected ${name}`, "")
      }
      return done({ note: `Disconnected ${name}. Your emails stay here, and nothing changes in your account there.` })
    }
  }
}

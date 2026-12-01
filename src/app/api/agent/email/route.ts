export const dynamic = "force-dynamic"
export const maxDuration = 120

import { apiError } from "@/lib/api-error"
import { isQuotaError, quotaBody } from "@/lib/quotas"
import { NextResponse } from "next/server"
import { z } from "zod"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { agent, type Message } from "@/lib/agent/types"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { once } from "@/lib/draft-dedupe"
import { emailMessages, questionChip } from "@/lib/email-campaigns/narration"
import { isNeedsOwnerNote, OWNER_QUESTION, QUESTION_WHY } from "@/lib/email-campaigns/facts-rules"
import { emailWritten } from "@/lib/email-campaigns/asked"
import { createCampaign, getCampaign, listCampaigns, updateCampaign } from "@/lib/email-campaigns/store"
import { writeCampaign } from "@/lib/email-campaigns/write"
import { requireCan } from "@/lib/team/actor"
import type { Action } from "@/lib/team/permissions"

// Customer email ops for the "email" thread (lib/email-campaigns): I write, the owner hands it to their
// email platform (never sent from here). Every op answers with the
// thread's messages, which replace the old copies with the same id.
const body = z.object({
  op: z.enum(["address", "write", "edit", "delete", "refresh"]),
  id: z.string().max(64).optional(),
  address: z.string().max(300).optional(),
  topic: z.string().max(600).optional(),
  subject: z.string().max(120).optional(),
  preview: z.string().max(160).optional(),
  body: z.string().max(4000).optional(),
  button: z.string().max(40).optional(),
})

export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json({ messages: await emailMessages(user) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  if (!hasPro(user)) return NextResponse.json({ error: "Email to your customers comes with the Pro plan." }, { status: 403 })
  let input: z.infer<typeof body>
  try { input = body.parse(await req.json()) } catch { return NextResponse.json({ error: "That didn’t come through. Try again." }, { status: 400 }) }
  // Teams (lib/team/routes.ts "self"): what this op needs.
  const denied = await requireCan(({ address: "settings" } as Record<string, Action>)[input.op] ?? "create")
  if (denied) return denied
  const err = (error: string, status = 400) => NextResponse.json({ error }, { status })
  const reply = async (note?: string, extra: Message[] = []) => NextResponse.json({ messages: [...extra, ...(await emailMessages(user, note))] })

  switch (input.op) {
    case "refresh":
      return reply()

    case "address": {
      const address = input.address?.replace(/\s+/g, " ").trim() ?? ""
      if (address.length < 10 || !/\d/.test(address) || !/[a-z]/i.test(address)) return err("That doesn’t look like a full mailing address. Add the street (or PO box), city and postal code.")
      const s = await getAgentSettings(user.id)
      await saveAgentSettings(user.id, { emailOutreach: { ...s.emailOutreach, address, at: new Date().toISOString() } })
      return reply("Saved. It goes at the bottom of every email.")
    }

    case "write": {
      const existing = (await listCampaigns(user.id, 10))
      const drafts = existing.filter((r) => r.c.status === "draft")
      const avoid = existing.filter((r) => r.c.status === "handed").slice(0, 4).map((r) => r.c.subject)
      let made: Awaited<ReturnType<typeof createCampaign>>
      try {
        made = await once(`email-write:${user.id}`, async () => {
          const c = await writeCampaign(user.id, { topic: input.topic, avoid })
          for (const d of drafts) await updateCampaign(d.id, { status: "deleted" })
          return createCampaign(user.id, { v: 1, status: "draft", ...c })
        })
      } catch (e) {
        if (isQuotaError(e)) return NextResponse.json(...quotaBody(e))
        // Nothing real to build an email on: one question for the owner, never filler.
        if (isNeedsOwnerNote(e)) return reply(undefined, [agent([{ kind: "text", text: OWNER_QUESTION }, { kind: "text", text: QUESTION_WHY }, { kind: "chips", items: [questionChip()] }], "em-question")])
        throw e
      }
      emailWritten(user.id)
      return reply(undefined, drafts.map((d) => agent([{ kind: "text", text: "Replaced with the new draft below." }], `em-draft-${d.id}`)).filter((m) => m.id !== `em-draft-${made.id}`))
    }

    case "edit": {
      const row = input.id ? await getCampaign(user.id, input.id) : null
      if (!row || row.c.status !== "draft") return err("That draft is gone. Write a new one.")
      const subject = input.subject?.trim()
      const paragraphs = (input.body ?? "").split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean)
      if (!subject || !paragraphs.length) return err("Add a subject and the email text.")
      await updateCampaign(row.id, {
        subject: subject.slice(0, 80),
        preview: (input.preview ?? row.c.preview).trim().slice(0, 120),
        paragraphs: paragraphs.slice(0, 12),
        ...(row.c.cta && input.button?.trim() ? { cta: { ...row.c.cta, label: input.button.trim().slice(0, 40) } } : {}),
      })
      // What I wrote vs what the owner made of it (lib/learning): facts they filled in, how they edit.
      void import("@/lib/learning/store").then((m) => m.recordEdit(user.id, "email", row.id, [row.c.subject, ...row.c.paragraphs].join("\n\n"), [subject.slice(0, 80), ...paragraphs.slice(0, 12)].join("\n\n"))).catch(() => null)
      return reply("Saved your changes.")
    }

    case "delete": {
      const row = input.id ? await getCampaign(user.id, input.id) : null
      if (row && row.c.status === "draft") await updateCampaign(row.id, { status: "deleted" })
      return reply(undefined, [agent([{ kind: "text", text: "Deleted that draft." }], `em-draft-${input.id}`)])
    }
  }
}

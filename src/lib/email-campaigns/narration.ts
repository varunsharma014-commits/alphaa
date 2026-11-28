// The "Email your past customers" thread (topic "email", Pro and up). Built from real rows only.
// I write the emails; the business's own email platform sends them (owner decision 2026-11-28).
import type { User } from "@prisma/client"
import { agent, type Block, type Chip, type Message } from "@/lib/agent/types"
import { getAgentSettings } from "@/lib/agent/settings"
import { hasPro } from "@/lib/billing"
import { readyPlatform } from "@/lib/email-integrations/client"
import { PROVIDER_NAME, type Provider } from "@/lib/email-integrations/types"
import { listCampaigns, type CampaignRow } from "./store"

const op = (body: Record<string, string | number | boolean>, label: string, primary = false): Chip => ({ label, primary, action: { type: "agent-op", endpoint: "email", body } })
const day = (d: Date | string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })

export const addressChip = (current?: string, label = "Add my mailing address"): Chip => ({
  label,
  primary: !current,
  action: {
    type: "agent-op",
    endpoint: "email",
    body: { op: "address" },
    form: {
      text: "What’s your business mailing address? Anti-spam law (CAN-SPAM in the US, CASL in Canada) requires it at the bottom of every marketing email.",
      fields: [{ name: "address", label: "Mailing address", type: "text", placeholder: "123 Main St, Toronto, ON M5V 1A1", value: current ?? "", required: true }],
      cta: "Save it",
      fine: "A PO box works too. It only appears in the email footer.",
    },
  },
})

export const writeChip = (label = "Write an email", primary = false): Chip => ({
  label,
  primary,
  action: {
    type: "agent-op",
    endpoint: "email",
    body: { op: "write" },
    form: {
      text: "What should this email be about? Leave it blank and I’ll pick something useful for your customers. If you mention an offer, I’ll use exactly what you write.",
      fields: [{ name: "topic", label: "What it’s about (optional)", type: "textarea", placeholder: "We’re open on Sundays from next month" }],
      cta: "Write it",
    },
  },
})

export const EMAIL_HREF = "/dashboard/email#issue"
const handOffChip = (tool: Provider | null, primary = true): Chip => ({ label: tool ? `Put it in ${PROVIDER_NAME[tool]}` : "Copy it or connect my email platform", primary, action: { type: "link", href: EMAIL_HREF } })

function draftMessage(r: CampaignRow, tool: Provider | null, blocked: string | null): Message {
  const c = r.c
  const body = [`Subject: ${c.subject}`, `Preview: ${c.preview}`, "", "Hi <first name>,", "", ...c.paragraphs.flatMap((p) => [p, ""]), c.cta ? `[${c.cta.label}] → ${c.cta.url}` : ""].join("\n").trim()
  const chips: Chip[] = []
  if (!blocked) chips.push(handOffChip(tool))
  chips.push({
    label: "Edit it",
    action: {
      type: "agent-op",
      endpoint: "email",
      body: { op: "edit", id: r.id },
      form: {
        text: "Change anything you like. Each paragraph goes on its own line.",
        fields: [
          { name: "subject", label: "Subject", type: "text", value: c.subject, required: true },
          { name: "preview", label: "Preview text", type: "text", value: c.preview },
          { name: "body", label: "Email", type: "textarea", value: c.paragraphs.join("\n\n"), required: true },
          ...(c.cta ? [{ name: "button", label: "Button", type: "text" as const, value: c.cta.label }] : []),
        ],
        cta: "Save",
      },
    },
  })
  chips.push(writeChip("Write a different one"))
  chips.push(op({ op: "delete", id: r.id }, "Delete it"))
  const blocks: Block[] = [
    { kind: "text", text: c.auto ? "I wrote this month’s email to your customers." : "Here’s your email." },
    { kind: "doc", title: c.subject, meta: `Draft · ${day(r.createdAt)}`, text: body },
    { kind: "text", text: blocked ?? (tool ? `When it looks right, I put it in your ${PROVIDER_NAME[tool]} as a draft. ${PROVIDER_NAME[tool]} sends it when you say so.` : "When it looks right, copy it into your email platform, or connect yours and I put it there for you.") },
    { kind: "chips", items: chips },
  ]
  return agent(blocks, `em-draft-${r.id}`)
}

export async function emailMessages(user: User, note?: string | null): Promise<Message[]> {
  if (!hasPro(user)) {
    return [agent([
      { kind: "text", text: "Email your past customers", big: true },
      { kind: "text", text: "Your past customers are the easiest people to win back. On the Pro plan I write your customer emails in your voice and put them in your email platform (Klaviyo, Mailchimp, Brevo…) ready to send." },
      { kind: "chips", items: [{ label: "See the Pro plan", primary: true, action: { type: "link", href: "/dashboard/upgrade?plan=pro" } }] },
    ], "em-upsell")]
  }
  const [s, campaigns, tool] = await Promise.all([getAgentSettings(user.id), listCampaigns(user.id, 8), readyPlatform(user.id)])
  const address = s.emailOutreach?.address?.trim()
  const auto = s.autopilot?.email === "auto"
  const out: Message[] = []

  const rows = [
    { name: "Your email platform", detail: tool ? `${PROVIDER_NAME[tool]} sends my emails to your list there` : "Klaviyo, Mailchimp, Constant Contact, Brevo, MailerLite, ActiveCampaign or Kit. No platform yet? Copy the email instead.", status: tool ? "Connected" : "Not connected", ok: !!tool },
    { name: "Mailing address", detail: address ?? "Required by anti-spam law in every email", status: address ? "Set" : "Needed", ok: !!address },
    { name: "Each month", detail: auto ? "I put the monthly email in your platform as a draft without asking" : "I write it and wait for your OK", status: auto ? "Automatic" : "Ask first", ok: true },
  ]
  const chips: Chip[] = []
  if (!address) chips.push(addressChip())
  if (!tool) chips.push({ label: "Connect my email platform", primary: !!address, action: { type: "link", href: "/dashboard/email#platform" } })
  if (!campaigns.some((r) => r.c.status === "draft")) chips.push(writeChip("Write an email", !!address && !!tool))
  if (address) chips.push(addressChip(address, "Change my address"))
  out.push(agent([
    ...(note ? [{ kind: "text" as const, text: note }] : []),
    { kind: "text", text: "Email your past customers", big: true },
    { kind: "text", text: "Once a month at most, I write a short email in your voice that gives people a reason to come back. I put it in your email platform ready to send; your platform sends it to your list, with its own unsubscribe link." },
    { kind: "sources", items: rows },
    { kind: "chips", items: chips },
  ], "em-head"))

  const draft = campaigns.find((r) => r.c.status === "draft")
  if (draft) out.push(draftMessage(draft, tool, !address ? "Add your mailing address and it’s ready to hand off." : null))

  const past = campaigns.filter((r) => r.c.status === "handed" && r.c.via)
  if (past.length) {
    out.push(agent([
      { kind: "sources", title: "In your email platform", items: past.map((r) => ({
        name: r.c.subject,
        detail: `${day(r.c.via!.at)} · handed to ${PROVIDER_NAME[r.c.via!.provider] ?? "your email platform"} for “${r.c.via!.listName}”${r.c.via!.scheduledFor ? `, goes out ${day(r.c.via!.scheduledFor)}` : ", waiting there as a draft"}`,
        status: r.c.via!.scheduledFor ? "Scheduled there" : "Draft there",
        ok: true,
      })) },
      { kind: "text", text: "Your platform sends them, handles unsubscribes and shows opens and clicks." },
    ], "em-past"))
  }
  return out
}

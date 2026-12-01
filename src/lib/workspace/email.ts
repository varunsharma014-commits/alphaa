// Email & Flows (Pro and up since 2026-11-26): I write the customer emails; the business's own email
// platform sends them (owner decision 2026-11-28: "We are not another email marketing software").
// No platform? The owner copies the email or downloads the HTML. Opens and clicks live in their
// platform, so they are never shown here.
import type { User } from "@prisma/client"
import { createCampaign, listCampaigns, updateCampaign } from "@/lib/email-campaigns/store"
import { writeCampaign } from "@/lib/email-campaigns/write"
import { render } from "@/lib/email-campaigns/render"
import { runAsUser } from "@/lib/usage"
import { addressChip, questionChip, writeChip } from "@/lib/email-campaigns/narration"
import { emailAngles } from "@/lib/email-campaigns/facts"
import { isNoteNeeded, noteNeeded } from "@/lib/email-campaigns/asked"
import { enoughFacts, fillerIn, isNeedsOwnerNote, OWNER_QUESTION, QUESTION_TITLE, QUESTION_WHY } from "@/lib/email-campaigns/facts-rules"
import { getAgentSettings } from "@/lib/agent/settings"
import type { Chip } from "@/lib/agent/types"
import { ago, n, whenAhead } from "./common"
import { listIntegrations, providerConfigured, publicView, type IntegrationView } from "@/lib/email-integrations/store"
import { PLATFORMS, PROVIDERS, PROVIDER_NAME, type Provider } from "@/lib/email-integrations/types"

export type CampaignCard = {
  id: string
  subject: string
  preview: string
  status: string
  pc: "g" | "b" | "n" | "a"
  body: string[]
  when: string
  auto: boolean
  /** Handed to their email platform (their platform sends it). */
  via: { provider: Provider; listName: string; url: string | null; scheduledFor: string | null } | null
}
export type EmailTool = { configured: boolean; connection: IntegrationView | null }
export type EmailData = {
  /** No email platform connected: the same moment-of-need ask as everywhere else (lib/needs.ts). */
  need?: import("@/lib/needs-rules").Need | null
  /** This month's email was approved with no platform connected: it goes in as a draft once one is (lib/needs.ts). */
  issueWaiting?: boolean
  address: string | null
  auto: boolean
  campaigns: CampaignCard[]
  /** This month's note ("Issue #N"), shown as the real email. `copy` = the version to paste into any
   *  tool (Gmail, Outlook…): "Hi there," and a reply-to-unsubscribe line, with the real address. */
  issue: { id: string; number: number; subject: string; preview: string; html: string; copy: { html: string; text: string } | null } | null
  writingIssue: boolean
  /** Not enough real facts for an email worth opening: ONE question for the owner instead of filler (lib/email-campaigns/facts-rules.ts). */
  ask?: { title: string; text: string; why: string; chip: Chip } | null
  island: string
  chips: { address: Chip; write: Chip }
  /** Every email platform, in tile order (one per brand can be connected). */
  tools: Record<Provider, EmailTool>
  /** The connected platform an email can be handed to now (list + From set). */
  ready: Provider | null
}

export async function getEmailData(user: User): Promise<EmailData> {
  const [rows, settings, integrations] = await Promise.all([
    listCampaigns(user.id, 12).catch(() => []),
    getAgentSettings(user.id),
    listIntegrations(user.id).catch(() => []),
  ])
  const campaigns: CampaignCard[] = rows.map((r) => {
    const c = r.c
    const toolName = c.via ? PROVIDER_NAME[c.via.provider] ?? "your email platform" : ""
    const status = c.via ? (c.via.scheduledFor ? `Goes out ${Date.parse(c.via.scheduledFor) > Date.now() ? whenAhead(c.via.scheduledFor) : ago(c.via.scheduledFor)} from ${toolName}` : `Draft in ${toolName}`) : "Draft"
    return {
      id: r.id,
      subject: c.subject,
      preview: c.preview,
      status,
      pc: c.via ? (c.via.scheduledFor ? "g" : "b") : "n",
      body: c.paragraphs,
      when: ago(c.via?.at ?? c.touchedAt ?? r.createdAt.toISOString()),
      auto: !!c.auto,
      via: c.via ? { provider: c.via.provider, listName: c.via.listName, url: c.via.url, scheduledFor: c.via.scheduledFor ?? null } : null,
    }
  })
  // This month's note: the newest draft if it's under a month old, else write one in the background
  // (the existing writer: facts-only claims, no invented offers). One write per brand at a time.
  const heldIds = new Set((settings.waiting ?? []).filter((w) => w.kind === "email").map((w) => w.id))
  const newestDraft = rows.find((r) => r.c.status === "draft" && heldIds.has(r.id)) ?? rows.find((r) => r.c.status === "draft")
  // A draft from before the no-filler rule ("Thanks for choosing…, we wanted to check in") is not an
  // issue: it is retired and written again from real facts, or the owner gets the one question.
  const filler = (r: (typeof rows)[number]) => !heldIds.has(r.id) && !r.c.topic && !!fillerIn([r.c.subject, r.c.preview, ...r.c.paragraphs].join(" "))
  const fresh = newestDraft && Date.now() - newestDraft.createdAt.getTime() < 30 * 86_400_000 && !filler(newestDraft) ? newestDraft : null
  let writingIssue = writing.has(user.id)
  let asking = isNoteNeeded(user.id)
  if (!fresh && !writingIssue && !asking) asking = !enoughFacts(await emailAngles(user.id).catch(() => []))
  if (!fresh && asking) for (const d of rows.filter((r) => r.c.status === "draft" && filler(r))) await updateCampaign(d.id, { status: "deleted" }).catch(() => null)
  if (!fresh && !writingIssue && !asking) {
    writing.add(user.id)
    writingIssue = true
    void runAsUser(user.id, async () => {
      const avoid = rows.filter((r) => r.c.status === "handed").slice(0, 4).map((r) => r.c.subject)
      const c = await writeCampaign(user.id, { avoid })
      // An email the owner approved that waits for a platform is never thrown away.
      for (const d of rows.filter((r) => r.c.status === "draft" && !heldIds.has(r.id))) await updateCampaign(d.id, { status: "deleted" })
      await createCampaign(user.id, { v: 1, status: "draft", ...c })
    }).catch((e) => {
      // Two drafts were rejected: ask the owner for one line (cleared when an email is written).
      if (isNeedsOwnerNote(e)) { noteNeeded(user.id); return }
      console.error("[workspace/email] issue", e instanceof Error ? e.message : e)
    }).finally(() => setTimeout(() => writing.delete(user.id), 60_000))
  }
  const ordered = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  const biz = user.businessName?.trim() || user.fullName?.trim() || "Your business"
  const address = settings.emailOutreach?.address?.trim() || null
  const sender = { biz, signOff: user.fullName?.trim() ? `${user.fullName.trim()}\n${biz}` : biz, replyTo: "", address: address || ADDR_TOKEN, city: user.city }
  const issue = fresh ? {
    id: fresh.id,
    number: ordered.findIndex((r) => r.id === fresh.id) + 1,
    subject: fresh.c.subject,
    preview: fresh.c.preview,
    html: previewHtml(render(fresh.c, sender, { n: NAME_TOKEN }, "#").html),
    // Only with a real address: the law needs it in every email, so nothing to copy without one.
    copy: address ? render(fresh.c, { ...sender, address }, {}, "reply") : null,
  } : null
  const tools = Object.fromEntries(PROVIDERS.map((p) => [p, { configured: providerConfigured(p), connection: publicView(integrations.find((i) => i.provider === p) ?? null) }])) as Record<Provider, EmailTool>
  const ready = PROVIDERS.find((p) => {
    const c = tools[p].connection
    return tools[p].configured && c?.list && c.status !== "broken" && (PLATFORMS[p].sender === "default" || !!c.fromEmail)
  }) ?? null
  return {
    need: await import("@/lib/needs").then((m) => m.needForItem(user, "email")).catch(() => null),
    issueWaiting: !!fresh && heldIds.has(fresh.id),
    address,
    auto: settings.autopilot?.email === "auto",
    campaigns,
    issue,
    writingIssue: !fresh && writingIssue && !asking,
    ask: !fresh && asking ? { title: QUESTION_TITLE, text: OWNER_QUESTION, why: QUESTION_WHY, chip: questionChip() } : null,
    island: issue ? `Issue #${issue.number} is ready${ready ? ` · put it in ${PROVIDER_NAME[ready]}` : " · pick your email platform or copy it"}` : asking ? "One question, then I write this month’s email" : "Writing this month’s email for your customers",
    chips: { address: addressChip(address ?? undefined), write: writeChip("Write an email", true) },
    tools,
    ready,
  }
}

// The preview never shows a made-up customer or address: each person's own first name goes in
// when their platform sends it, so the preview shows a "first name" token; a missing address shows
// a red "Add your address" token.
const NAME_TOKEN = "XALPHAAFIRSTNAMEX"
const ADDR_TOKEN = "XALPHAAADDRESSX"
function previewHtml(html: string): string {
  const pill = (text: string, bg: string, fg: string) => `<span style="display:inline-block;padding:0 8px;border-radius:6px;background:${bg};color:${fg};font-weight:600">${text}</span>`
  return html
    .split(NAME_TOKEN).join(pill("first name", "#e8f1fd", "#0a5bc4"))
    .split(ADDR_TOKEN).join(pill("Add your address", "#fde8e7", "#c0271d"))
}

export const fmt = n
const writing = new Set<string>()

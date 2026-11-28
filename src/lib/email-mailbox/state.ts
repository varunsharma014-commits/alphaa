// Which way a brand's customer emails go out right now (server side). One method per brand:
// their email platform (Mailchimp, Klaviyo, Constant Contact, Brevo, MailerLite, ActiveCampaign or Kit sends it), their business mailbox (Unipile) or their own
// domain (Resend). Nothing ever sends from Alphaa's domain.
import type { AgentSettings } from "@/lib/agent/settings"
import { getAgentSettings } from "@/lib/agent/settings"
import { senderVerified } from "@/lib/email-campaigns/domain-rules"
import { listIntegrations, providerConfigured } from "@/lib/email-integrations/store"
import { unipileEnabled } from "./client"
import { effectiveMethod, sendsDirectly, type SendMethod } from "./rules"
import { getMailbox, type Mailbox } from "./store"

export type SenderState = { method: SendMethod | null; chosen: SendMethod | null; ready: { tool: boolean; mailbox: boolean; domain: boolean }; direct: boolean; mailbox: Mailbox | null }

export async function senderState(userId: string, settings?: AgentSettings): Promise<SenderState> {
  const [s, mailbox, tools] = await Promise.all([settings ? Promise.resolve(settings) : getAgentSettings(userId), getMailbox(userId).catch(() => null), listIntegrations(userId).catch(() => [])])
  const ready = {
    tool: tools.some((t) => providerConfigured(t.provider) && !!t.list && t.status !== "broken"),
    mailbox: !!mailbox && mailbox.status === "ok" && unipileEnabled(),
    domain: senderVerified(s.emailOutreach?.sender),
  }
  const chosen = s.emailOutreach?.method ?? null
  const method = effectiveMethod(chosen, ready)
  return { method, chosen, ready, direct: sendsDirectly(method, ready), mailbox }
}

// The shared email checks (email-os-core.mjs, copied from the shared source, never edited here) for ONE customer's email.
// Settings are built from that customer's own account every time: nothing is inherited from Winnie or another customer.
// Two groups: things that mislead readers or break the email stop it; style and timing are advice, because it is the owner's business.
// Checks the owner's platform does itself (consent, one-click unsubscribe) or that need a figure list are left to it and to the writer's fact rules.
// Tests: scripts/test-email-os.ts
import { gateEmail, type GateReport } from "./email-os-core.mjs"
import { render } from "@/lib/email-campaigns/render"
import type { Campaign } from "@/lib/email-campaigns/store"

type Copy = Pick<Campaign, "subject" | "preview" | "paragraphs" | "cta">
export type ClientSetup = { businessName: string; fromEmail?: string | null; replyTo?: string | null; address?: string | null; sendAt?: string | null }

/** What the owner is told when one of these stops the email. */
const STOP: Record<string, string> = {
  ERR_EMAIL_CONFIG_UNAPPROVED: "People can’t reply to the address this comes from. Use an inbox you read.",
  ERR_EMAIL_BAIT_CTA: "The button promises a look, but it opens a checkout. Say what happens when they tap it.",
  ERR_EMAIL_DECEPTIVE_HEADER: "The subject or preview could mislead people: a fake “Re:”, shouting, false urgency or the wrong season.",
  ERR_EMAIL_EMPTY_MERGE_TAG: "A name or detail is blank in the text.",
  ERR_EMAIL_HTML_CLIP_RISK: "The email is so long that Gmail would cut it off.",
  ERR_EMAIL_SHORTENER_OR_DEAD_LINK: "One of the links is shortened, incomplete or not secure.",
  ERR_EMAIL_RENDER_ACCESSIBILITY: "Some of the text or the button is too small or too faint to read on a phone.",
  ERR_EMAIL_BRAND_BLEED: "The email mentions my name. It should only be about your business.",
}
const ADVISE: Record<string, string> = {
  ERR_EMAIL_PREVIEW_ECHO: "The preview repeats the subject. Use it to add something new.",
  ERR_EMAIL_UNVERIFIED_GUARANTEE: "You mention a guarantee or refund. Link to the page with its terms.",
  ERR_EMAIL_HOLIDAY_BLACKOUT: "That time is a holiday, a weekend or outside working hours. Fewer people may read it.",
  ERR_EMAIL_BANNED_PHRASE: "Some of the wording sounds like an ad. Plain words get read more.",
}

export function gateClientEmail(c: Copy, s: ClientSetup): GateReport {
  const address = s.address?.trim() || "Address on file"
  const { html, text } = render(c, { biz: s.businessName, signOff: s.businessName, replyTo: s.replyTo || "", address }, {}, null)
  const from = s.fromEmail || "owner@platform.example" // the platform's own default sender: nothing to judge
  return gateEmail(
    { email_type: "PROMO_CAMPAIGN", from: { name: s.businessName, email: from }, reply_to: s.replyTo || from, subject: c.subject, preview: c.preview, body_text: c.paragraphs.join("\n\n"), cta: c.cta ?? null, html, text, scheduled_at: s.sendAt ?? null, live_trigger: !s.sendAt, platform_holds_consent: true, platform_adds_unsubscribe: true, merge: { BusinessName: s.businessName } },
    { status: { email_approved: true }, sender: { from_name_brand: s.businessName, reply_to_email: s.replyTo || from, utm_required: false }, compliance_and_footer: { physical_mailing_address: address }, scheduling: { primary_timezone: "America/New_York" }, caps_allowed: s.businessName.split(/\s+/) },
    { siblings: [{ slug: "agent-winnie", terms: ["Agent Winnie", "agentwinnie.ai", "Alphaa"] }], ...(s.sendAt ? { now: new Date() } : {}) },
  )
}

const pick = (r: GateReport, m: Record<string, string>) => r.results.filter((x) => !x.pass && m[x.code]).map((x) => m[x.code])
/** For the hand-off: what stops the email, and what is only advice. */
export function clientVerdict(c: Copy, s: ClientSetup): { stop: string[]; advise: string[] } {
  const r = gateClientEmail(c, s)
  return { stop: pick(r, STOP), advise: pick(r, ADVISE) }
}
/** For my own drafts: any of these means I write it again. */
export function draftProblem(c: Copy, businessName: string): string | null {
  const r = gateClientEmail(c, { businessName })
  return r.results.find((x) => !x.pass && (STOP[x.code] || x.code === "ERR_EMAIL_PREVIEW_ECHO"))?.code ?? null
}

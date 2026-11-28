// The email platforms an owner can connect (client-safe: no db, no network).
// One platform per brand. Each one imports subscribed people and takes an approved email as a
// DRAFT campaign in the owner's own account; scheduling only at a time the owner picked.

export const PROVIDERS = ["mailchimp", "klaviyo", "constantcontact", "brevo", "mailerlite", "activecampaign", "kit"] as const
export type Provider = (typeof PROVIDERS)[number]
export const isProvider = (p: unknown): p is Provider => typeof p === "string" && (PROVIDERS as readonly string[]).includes(p)

export type PlatformMeta = {
  id: Provider
  name: string
  /** Monogram on the tile (no copied logos). */
  mark: string
  /** oauth = sign in on their site; key = paste an API key; key_url = API URL + key (ActiveCampaign). */
  auth: "oauth" | "key" | "key_url"
  /** What the platform calls a list. */
  listWord: string
  /** How the From address is chosen: their account default, picked from their verified senders, or typed. */
  sender: "default" | "pick" | "type"
  /** One line on the tile sheet. */
  blurb: string
}

export const PLATFORMS: Record<Provider, PlatformMeta> = {
  mailchimp: { id: "mailchimp", name: "Mailchimp", mark: "Mc", auth: "oauth", listWord: "audience", sender: "default", blurb: "I put each email in your Mailchimp as a draft, ready to send to your audience." },
  klaviyo: { id: "klaviyo", name: "Klaviyo", mark: "Kl", auth: "key", listWord: "list", sender: "default", blurb: "I put each email in your Klaviyo as a draft, ready to send to your list." },
  constantcontact: { id: "constantcontact", name: "Constant Contact", mark: "CC", auth: "oauth", listWord: "list", sender: "pick", blurb: "I put each email in your Constant Contact as a draft, ready to send to your list." },
  brevo: { id: "brevo", name: "Brevo", mark: "Br", auth: "key", listWord: "list", sender: "pick", blurb: "I put each email in your Brevo as a draft, ready to send to your list." },
  mailerlite: { id: "mailerlite", name: "MailerLite", mark: "ML", auth: "key", listWord: "group", sender: "type", blurb: "I put each email in your MailerLite as a draft, ready to send to your group." },
  activecampaign: { id: "activecampaign", name: "ActiveCampaign", mark: "AC", auth: "key_url", listWord: "list", sender: "type", blurb: "I put each email in your ActiveCampaign as a draft, ready to send to your list." },
  kit: { id: "kit", name: "Kit", mark: "Kt", auth: "key", listWord: "tag", sender: "pick", blurb: "I put each email in your Kit as a draft broadcast, ready to send to a tag." },
}

export const PROVIDER_NAME = Object.fromEntries(PROVIDERS.map((p) => [p, PLATFORMS[p].name])) as Record<Provider, string>

/** Their list / audience, as shown in the picker. count = null when the API doesn't say. */
export type RemoteList = { id: string; name: string; count: number | null }
/** A From address their platform has verified (Brevo senders, Constant Contact account emails, Kit sending addresses). */
export type RemoteSender = { id: string | null; email: string; name: string | null }

export type PushInput = {
  subject: string
  preview: string
  title: string
  fromName: string
  fromEmail?: string
  senderId?: string | null
  replyTo: string
  html: string
  text: string
  listId: string
}

/** Earliest schedule time I accept: 20 minutes from now, at most 60 days out. */
export function scheduleProblem(iso: string | undefined, now = Date.now()): string | null {
  if (!iso) return "Pick a date and time."
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return "That time doesn’t look right."
  if (t < now + 20 * 60_000) return "Pick a time at least 20 minutes from now."
  if (t > now + 60 * 86_400_000) return "Pick a time within the next 60 days."
  return null
}

import { oauthBase } from "@/lib/oauth-base"
// The owner's email platform connection: one MockActivity "email_integration" row per brand per
// provider (one platform per brand is enforced in client.ts). Tokens/keys are encrypted (AES-256-GCM,
// encryptSecret) and never logged or sent to the browser.
import { createHmac, randomBytes, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import { enc } from "@/lib/social/store"
import { PLATFORMS, PROVIDER_NAME, isProvider, type Provider, type RemoteList, type RemoteSender } from "./types"

const TYPE = "email_integration"

export type EmailIntegration = {
  id: string
  provider: Provider
  tokenEnc: string
  /** OAuth refresh token (Constant Contact), encrypted. Rotates: always the newest. */
  refreshEnc?: string | null
  /** When the access token runs out (OAuth platforms that expire). */
  expiresAt?: string | null
  scopes?: string[]
  /** Mailchimp: https://<dc>.api.mailchimp.com/3.0; ActiveCampaign: https://<account>.api-us1.com. */
  apiBase?: string
  dc?: string
  account: string
  email?: string | null
  /** The From address used for drafts (Klaviyo default sender, or the one the owner picked / typed). */
  fromEmail?: string | null
  fromName?: string | null
  senderId?: string | null
  list?: RemoteList | null
  connectedAt: string
  lastImport?: { at: string; added: number; skipped: number; listId: string }
  status?: "active" | "broken"
  error?: string
}

const on = (name: string) => process.env[name] !== "0"
const both = (a: string, b: string) => !!(process.env[a] && process.env[b])
export const mailchimpConfigured = () => both("MAILCHIMP_CLIENT_ID", "MAILCHIMP_CLIENT_SECRET")
/** Key platforms need nothing from us (the owner's own key); `<NAME>_ENABLED=0` hides one. */
export const klaviyoConfigured = () => on("KLAVIYO_ENABLED")
export function providerConfigured(p: Provider): boolean {
  switch (p) {
    case "mailchimp": return mailchimpConfigured()
    // Coming soon: off until CONSTANT_CONTACT_ENABLED=1 (plus its client id and secret). One change turns it back on.
    case "constantcontact": return process.env.CONSTANT_CONTACT_ENABLED === "1" && both("CONSTANT_CONTACT_CLIENT_ID", "CONSTANT_CONTACT_CLIENT_SECRET")
    case "klaviyo": return on("KLAVIYO_ENABLED")
    case "brevo": return on("BREVO_ENABLED")
    case "mailerlite": return on("MAILERLITE_ENABLED")
    case "activecampaign": return on("ACTIVECAMPAIGN_ENABLED")
    case "kit": return on("KIT_ENABLED")
  }
}
export const oauthProvider = (p: Provider) => PLATFORMS[p].auth === "oauth"

const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
export const redirectUri = (p: Provider) => `${oauthBase()}/api/email/connect/${p}/callback`

export async function getIntegration(userId: string, provider: Provider): Promise<EmailIntegration | null> {
  const r = await db.mockActivity.findFirst({ where: { userId, type: TYPE, metadata: { path: ["provider"], equals: provider } }, orderBy: { createdAt: "desc" } })
  return r ? { ...(r.metadata as Omit<EmailIntegration, "id">), id: r.id } : null
}

export async function listIntegrations(userId: string): Promise<EmailIntegration[]> {
  const rows = await db.mockActivity.findMany({ where: { userId, type: TYPE }, orderBy: { createdAt: "desc" } })
  const seen = new Set<string>()
  const out: EmailIntegration[] = []
  for (const r of rows) {
    const m = r.metadata as Omit<EmailIntegration, "id">
    if (!m?.provider || !isProvider(m.provider) || seen.has(m.provider)) continue
    seen.add(m.provider)
    out.push({ ...m, id: r.id })
  }
  return out
}

export async function saveIntegration(userId: string, provider: Provider, patch: Partial<Omit<EmailIntegration, "id" | "provider" | "refreshEnc">> & { token?: string; refresh?: string | null }): Promise<EmailIntegration> {
  const cur = await getIntegration(userId, provider)
  const { token, refresh, ...rest } = patch
  const base: Omit<EmailIntegration, "id"> = cur ? (({ id: _i, ...b }) => (void _i, b))(cur) : { provider, tokenEnc: "", account: "", connectedAt: new Date().toISOString() }
  const next: Omit<EmailIntegration, "id"> = {
    ...base,
    ...rest,
    provider,
    ...(token ? { tokenEnc: enc(token), status: "active" as const, error: undefined } : {}),
    ...(refresh ? { refreshEnc: enc(refresh) } : {}),
  }
  if (cur) {
    await db.mockActivity.update({ where: { id: cur.id }, data: { metadata: next as object } })
    return { ...next, id: cur.id }
  }
  const row = await db.mockActivity.create({ data: { userId, type: TYPE, title: `Connected ${PROVIDER_NAME[provider]}`, metadata: next as object } })
  return { ...next, id: row.id }
}

export async function removeIntegration(userId: string, provider: Provider): Promise<void> {
  await db.mockActivity.deleteMany({ where: { userId, type: TYPE, metadata: { path: ["provider"], equals: provider } } })
}

/** What the browser may see (never a token or key). */
export function publicView(i: EmailIntegration | null) {
  if (!i) return null
  return {
    provider: i.provider, account: i.account, email: i.email ?? null, list: i.list ?? null, connectedAt: i.connectedAt, lastImport: i.lastImport ?? null,
    status: i.status ?? "active", error: i.error ?? null, fromEmail: i.fromEmail ?? null, fromName: i.fromName ?? null,
  }
}
export type IntegrationView = NonNullable<ReturnType<typeof publicView>>
export type { RemoteSender }

// ── OAuth state: signed, bound to the signed-in brand, 1 hour ──────────────────
const secret = () => process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || "dev"
type State = { u: string; p: Provider; n: string; t: number }

export function signState(userId: string, p: Provider): string {
  const body = Buffer.from(JSON.stringify({ u: userId, p, n: randomBytes(8).toString("hex"), t: Date.now() } satisfies State)).toString("base64url")
  return `${body}.${createHmac("sha256", secret()).update(`email-int:${body}`).digest("base64url")}`
}

export function readState(raw: string | null): State | null {
  const [body, sig] = (raw ?? "").split(".")
  if (!body || !sig) return null
  const want = createHmac("sha256", secret()).update(`email-int:${body}`).digest("base64url")
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as State
    return Date.now() - s.t > 60 * 60_000 || !isProvider(s.p) ? null : s
  } catch {
    return null
  }
}

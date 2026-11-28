// The owner's Mailchimp / Klaviyo connection: one MockActivity "email_integration" row per brand
// per provider. Tokens/keys are encrypted (AES-256-GCM, encryptSecret) and never logged or sent
// to the browser.
import { createHmac, randomBytes, timingSafeEqual } from "crypto"
import { db } from "@/lib/db"
import { enc } from "@/lib/social/store"
import type { Provider, RemoteList } from "./payloads"

const TYPE = "email_integration"

export type EmailIntegration = {
  id: string
  provider: Provider
  tokenEnc: string
  /** Mailchimp: https://<dc>.api.mailchimp.com/3.0 (from their metadata). */
  apiBase?: string
  dc?: string
  account: string
  email?: string | null
  /** Klaviyo: the account's default sender (Klaviyo requires a from address). */
  fromEmail?: string | null
  fromName?: string | null
  list?: RemoteList | null
  connectedAt: string
  lastImport?: { at: string; added: number; skipped: number; listId: string }
  status?: "active" | "broken"
  error?: string
}

export const mailchimpConfigured = () => !!(process.env.MAILCHIMP_CLIENT_ID && process.env.MAILCHIMP_CLIENT_SECRET)
/** Klaviyo connects with the owner's own private API key, so it needs nothing from us. KLAVIYO_ENABLED=0 hides it. */
export const klaviyoConfigured = () => process.env.KLAVIYO_ENABLED !== "0"
export const providerConfigured = (p: Provider) => (p === "mailchimp" ? mailchimpConfigured() : klaviyoConfigured())

const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://alphaa.app"
export const redirectUri = (p: Provider) => `${APP()}/api/email/connect/${p}/callback`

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
    if (!m?.provider || seen.has(m.provider)) continue
    seen.add(m.provider)
    out.push({ ...m, id: r.id })
  }
  return out
}

export async function saveIntegration(userId: string, provider: Provider, patch: Partial<Omit<EmailIntegration, "id" | "provider">> & { token?: string }): Promise<EmailIntegration> {
  const cur = await getIntegration(userId, provider)
  const { token, ...rest } = patch
  const base: Omit<EmailIntegration, "id"> = cur ? (({ id: _i, ...b }) => (void _i, b))(cur) : { provider, tokenEnc: "", account: "", connectedAt: new Date().toISOString() }
  const next: Omit<EmailIntegration, "id"> = { ...base, ...rest, provider, ...(token ? { tokenEnc: enc(token), status: "active" as const, error: undefined } : {}) }
  if (cur) {
    await db.mockActivity.update({ where: { id: cur.id }, data: { metadata: next as object } })
    return { ...next, id: cur.id }
  }
  const row = await db.mockActivity.create({ data: { userId, type: TYPE, title: `Connected ${provider === "mailchimp" ? "Mailchimp" : "Klaviyo"}`, metadata: next as object } })
  return { ...next, id: row.id }
}

export async function removeIntegration(userId: string, provider: Provider): Promise<void> {
  await db.mockActivity.deleteMany({ where: { userId, type: TYPE, metadata: { path: ["provider"], equals: provider } } })
}

/** What the browser may see. */
export function publicView(i: EmailIntegration | null) {
  if (!i) return null
  return { provider: i.provider, account: i.account, email: i.email ?? null, list: i.list ?? null, connectedAt: i.connectedAt, lastImport: i.lastImport ?? null, status: i.status ?? "active", error: i.error ?? null, fromEmail: i.fromEmail ?? null }
}
export type IntegrationView = NonNullable<ReturnType<typeof publicView>>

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
    return Date.now() - s.t > 60 * 60_000 ? null : s
  } catch {
    return null
  }
}

// Unipile API v2 request builders and parsers (pure: no fetch, no db). Shapes follow the v2 docs
// and spec (developer.unipile.com/v2.0, https://api.unipile.com/v2/docs/json), the same API
// GIGABOOST uses (server/unipile/client.ts there). Base https://api.unipile.com/v2, X-API-KEY
// header, account id in the path. Unit-tested against doc-shaped fixtures in
// scripts/fixtures/email-integrations/fixtures.json.
import { createHmac, timingSafeEqual } from "crypto"

export const UNIPILE_BASE = "https://api.unipile.com/v2"
export const ACCOUNT_RE = /^acc_[A-Za-z0-9_-]{4,80}$/

/** POST /v2/auth/link: a one-time hosted login link for Google or Microsoft only. */
export function authLinkBody(opts: { redirectUri: string; state: string; expiresInMin?: number; now?: number; domain?: string; scopeId?: string }) {
  const now = opts.now ?? Date.now()
  return {
    expires_on: new Date(now + (opts.expiresInMin ?? 30) * 60_000).toISOString(),
    redirect_uri: opts.redirectUri,
    state: opts.state,
    providers: ["google", "outlook"],
    ...(opts.domain ? { domain: opts.domain } : {}),
    ...(opts.scopeId ? { account_scope_id: opts.scopeId } : {}),
    // Outlook: Unipile needs Mail.Send + Mail.ReadWrite to send (its send guide; GIGABOOST asks the
    // same). ReadWrite also lets Unipile spot bounce notices (email.new.bounce). Google: Unipile's
    // own verified OAuth app with its default scopes (narrowing them can break the connect).
    config: {
      outlook: { oauth_scope: ["Mail.Send", "Mail.ReadWrite"] },
    },
  }
}

export type SendInput = {
  from: { email: string; name?: string }
  to: { email: string; name?: string }
  subject: string
  html: string
  text: string
  /** One-click unsubscribe (RFC 8058). */
  unsubscribe: string
}

/**
 * POST /v2/{account_id}/emails/send. One recipient per call (never a bulk To/Cc). custom_headers
 * is supported on direct sends (not drafts), so List-Unsubscribe + List-Unsubscribe-Post go on
 * every email, exactly as the Resend path does.
 */
export function sendBody(s: SendInput) {
  return {
    from: { email: s.from.email, ...(s.from.name ? { display_name: s.from.name } : {}) },
    to: [{ email: s.to.email, ...(s.to.name ? { display_name: s.to.name } : {}) }],
    subject: s.subject,
    html: s.html,
    plain_text: s.text,
    custom_headers: [
      { name: "List-Unsubscribe", value: `<${s.unsubscribe}>` },
      { name: "List-Unsubscribe-Post", value: "List-Unsubscribe=One-Click" },
    ],
  }
}

export type UnipileAccount = { id: string; provider: string; name: string | null; email: string | null; status: string; locked: boolean; createdAt: string | null; scopeId: string | null }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** GET /v2/accounts/{id}. Mail accounts carry the mailbox address in `name`. */
export function parseAccount(j: unknown): UnipileAccount | null {
  const a = j as Record<string, unknown> | null
  if (!a || typeof a !== "object" || typeof a.id !== "string") return null
  const cp = (a.connection_params as { mail?: { email?: string; username?: string } } | undefined)?.mail
  const email = [a.name, cp?.email, cp?.username].find((x): x is string => typeof x === "string" && EMAIL_RE.test(x.trim()))
  return {
    id: a.id,
    provider: String(a.provider ?? ""),
    name: typeof a.name === "string" ? a.name : null,
    email: email ? email.trim().toLowerCase() : null,
    status: String(a.status ?? ""),
    locked: a.is_locked === true,
    createdAt: typeof a.created_at === "string" ? a.created_at : null,
    scopeId: typeof a.account_scope_id === "string" ? a.account_scope_id : null,
  }
}

/** Running and not locked = it can send. */
export const accountUsable = (a: UnipileAccount) => a.status === "running" && !a.locked

/** The answer to emails/send: `id` may be empty even when it went out. */
export function parseSent(j: unknown): { id: string | null } {
  const r = j as { object?: string; id?: string; message_id?: string } | null
  return { id: (r?.id || r?.message_id || null) as string | null }
}

export type UnipileErrorKind = "limit" | "auth" | "temporary" | "rejected" | "other"

/** What to do with a failed call. limit/temporary = pause and retry later; auth = reconnect. */
export function errorKind(status: number, type: string | null | undefined): UnipileErrorKind {
  const t = type ?? ""
  if (status === 429 || /too_many_requests|limit/i.test(t)) return "limit"
  if (status === 401 || status === 403 || /disconnected|credentials|inactive_subscription|locked|permission/i.test(t)) return "auth"
  if (status >= 500 || /service_unavailable|timeout/i.test(t)) return "temporary"
  if (status === 422 || status === 400 || /unprocessable|invalid/i.test(t)) return "rejected"
  return "other"
}

// ── Webhooks ────────────────────────────────────────────────────────────────

/** The events this app listens for (create the endpoint with these). */
export const WEBHOOK_EVENTS = ["email.new.bounce", "account.add", "account.status.disconnected", "account.status.running", "account.status.errored", "account.remove", "account.locked"] as const

/** `unipile-signature: t=<unix>,v0=<hex HMAC-SHA256 of "<t>.<raw body>">`, 5 minute window. */
export function verifySignature(secret: string, header: string | null | undefined, raw: string, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (!secret || !header) return false
  const parts = Object.fromEntries(header.split(",").map((p) => { const i = p.indexOf("="); return [p.slice(0, i).trim(), p.slice(i + 1).trim()] }))
  const t = Number(parts.t), v0 = parts.v0
  if (!t || !v0 || Math.abs(nowSec - t) > 300) return false
  const want = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex")
  return want.length === v0.length && timingSafeEqual(Buffer.from(want), Buffer.from(v0))
}

export function signFixture(secret: string, raw: string, t: number): string {
  return `t=${t},v0=${createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex")}`
}

export type WebhookEvent =
  | { kind: "bounce"; accountId: string; addresses: string[]; reason: string | null }
  | { kind: "account"; accountId: string; status: "running" | "broken" | "removed"; event: string }
  | { kind: "added"; accountId: string; state: string | null }
  | { kind: "ignore"; event: string }

export function parseWebhook(j: unknown): WebhookEvent {
  const e = j as { type?: string; account_id?: string; payload?: Record<string, unknown> } | null
  const type = String(e?.type ?? "")
  const p = (e?.payload ?? {}) as Record<string, unknown>
  const accountId = String(e?.account_id ?? (p.account as { id?: string } | undefined)?.id ?? p.account_id ?? "")
  if (!accountId) return { kind: "ignore", event: type }
  if (type === "email.new.bounce") {
    const raw = Array.isArray(p.addresses) ? p.addresses.join(",") : String(p.addresses ?? "")
    const addresses = raw.toLowerCase().split(",").map((s) => s.replace(/^.*<([^>]+)>.*$/, "$1").trim()).filter((s) => EMAIL_RE.test(s))
    return { kind: "bounce", accountId, addresses, reason: typeof p.reason === "string" ? p.reason.slice(0, 300) : null }
  }
  if (type === "account.add") return { kind: "added", accountId, state: typeof p.state === "string" ? p.state : null }
  if (type === "account.status.running" || type === "account.unlocked") return { kind: "account", accountId, status: "running", event: type }
  if (type === "account.remove") return { kind: "account", accountId, status: "removed", event: type }
  if (type.startsWith("account.status.") || type === "account.locked") return { kind: "account", accountId, status: "broken", event: type }
  return { kind: "ignore", event: type }
}

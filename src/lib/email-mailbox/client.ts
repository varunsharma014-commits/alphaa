// Unipile calls for the mailbox sender (API v2, the license shared with GIGABOOST; this app uses
// its OWN key). Env: UNIPILE_API_KEY (required, off without it), UNIPILE_DSN (optional: only a
// v2 host such as api.unipile.com is used; v2 needs no DSN), UNIPILE_AUTH_DOMAIN (optional
// verified hosted-auth hostname), UNIPILE_ACCOUNT_SCOPE_ID (optional Scope that isolates Alphaa's
// accounts), UNIPILE_WEBHOOK_SECRET (webhook signatures). Never log the key or a token.
import { UNIPILE_BASE, authLinkBody, errorKind, parseAccount, parseSent, sendBody, type SendInput, type UnipileAccount, type UnipileErrorKind } from "./unipile"

export const unipileEnabled = () => !!process.env.UNIPILE_API_KEY

function base(): string {
  const dsn = (process.env.UNIPILE_DSN ?? "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
  // A v1 DSN (apiNN.unipile.com:port) speaks a different API: ignore it, v2 is one fixed host.
  return dsn && /^api\.unipile\.com$/i.test(dsn) ? `https://${dsn}/v2` : UNIPILE_BASE
}

export class UnipileError extends Error {
  constructor(message: string, public readonly status: number, public readonly type: string | null) {
    super(message)
    this.name = "UnipileError"
  }
  get kind(): UnipileErrorKind { return errorKind(this.status, this.type) }
}

// Unipile allows one in-flight request per account: calls for the same account queue.
const queues = new Map<string, Promise<unknown>>()

async function call<T>(method: string, path: string, body?: unknown, timeoutMs = 45_000): Promise<T> {
  const acc = /^\/(acc_[A-Za-z0-9_-]+)\//.exec(path)?.[1] ?? /\/accounts\/(acc_[A-Za-z0-9_-]+)/.exec(path)?.[1]
  const run = () => once<T>(method, path, body, timeoutMs)
  if (!acc) return run()
  const prev = queues.get(acc) ?? Promise.resolve()
  const next = prev.catch(() => null).then(run)
  const tail = next.catch(() => null)
  queues.set(acc, tail)
  void tail.then(() => { if (queues.get(acc) === tail) queues.delete(acc) })
  return next
}

async function once<T>(method: string, path: string, body: unknown, timeoutMs: number): Promise<T> {
  if (!unipileEnabled()) throw new UnipileError("Unipile is not configured", 0, "not_configured")
  const headers: Record<string, string> = { "X-API-KEY": process.env.UNIPILE_API_KEY!, accept: "application/json" }
  if (body) headers["content-type"] = "application/json"
  let res: Response
  try {
    res = await fetch(`${base()}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs) })
  } catch (e) {
    throw new UnipileError(e instanceof Error ? e.message : "network", 503, "network")
  }
  const text = await res.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  if (!res.ok) {
    const j = json as { type?: string; detail?: string; title?: string } | null
    console.error(`[unipile] ${method} ${path.replace(/acc_[A-Za-z0-9_-]+/g, "acc_…")} → ${res.status} ${j?.type ?? ""}`)
    throw new UnipileError(`Unipile ${res.status}: ${(j?.detail || j?.title || "").slice(0, 160)}`, res.status, j?.type ?? null)
  }
  return json as T
}

export async function createAuthLink(redirectUri: string, state: string): Promise<string> {
  const r = await call<{ link?: string; url?: string }>("POST", "/auth/link", authLinkBody({
    redirectUri,
    state,
    domain: process.env.UNIPILE_AUTH_DOMAIN || undefined,
    scopeId: process.env.UNIPILE_ACCOUNT_SCOPE_ID || undefined,
  }))
  const link = r?.link || r?.url
  if (!link) throw new UnipileError("No link", 502, "no_link")
  return link
}

export async function getAccount(accountId: string): Promise<UnipileAccount | null> {
  try {
    return parseAccount(await call("GET", `/accounts/${encodeURIComponent(accountId)}`))
  } catch (e) {
    if (e instanceof UnipileError && e.status === 404) return null
    throw e
  }
}

/** Removes the account from Unipile (frees the slot on the shared plan). 404 = already gone. */
export async function deleteAccount(accountId: string): Promise<void> {
  try {
    await call("DELETE", `/accounts/${encodeURIComponent(accountId)}`)
  } catch (e) {
    if (e instanceof UnipileError && e.status === 404) return
    throw e
  }
}

export async function sendFromMailbox(accountId: string, input: SendInput): Promise<{ id: string | null }> {
  return parseSent(await call("POST", `/${encodeURIComponent(accountId)}/emails/send`, sendBody(input), 60_000))
}

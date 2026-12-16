import { oauthBase } from "@/lib/oauth-base"
// Signed OAuth state (who is connecting, which provider, when) and PKCE for X.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto"
import type { ConnectProvider } from "./types"
import { ProviderError, platformOfUrl } from "./errors"

const secret = () => process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || "dev"
const APP = () => process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai"
export const redirectUri = (p: ConnectProvider) => `${oauthBase()}/api/social/callback/${p}`
export const PKCE_COOKIE = "alphaa_pkce"

type State = { u: string; p: ConnectProvider; n: string; t: number }

export function signState(userId: string, p: ConnectProvider): string {
  const body = Buffer.from(JSON.stringify({ u: userId, p, n: randomBytes(8).toString("hex"), t: Date.now() } satisfies State)).toString("base64url")
  const sig = createHmac("sha256", secret()).update(body).digest("base64url")
  return `${body}.${sig}`
}

export function readState(raw: string | null, p: ConnectProvider): State | null {
  if (!raw) return null
  const [body, sig] = raw.split(".")
  if (!body || !sig) return null
  const want = createHmac("sha256", secret()).update(body).digest("base64url")
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString()) as State
    if (s.p !== p || Date.now() - s.t > 60 * 60_000) return null
    return s
  } catch {
    return null
  }
}

export function pkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(48).toString("base64url")
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") }
}

/**
 * fetch + JSON. A refused call throws a ProviderError (./errors): its message is a sentence for the
 * owner, the platform's own words are logged here and kept on `.raw`, never shown.
 */
export async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const platform = platformOfUrl(url)
  let r: Response
  try {
    r = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(30_000) })
  } catch (err) {
    // Never log the URL: it can carry a token.
    console.error(`[social/api] ${platform} unreachable:`, err instanceof Error ? err.name : "failed")
    throw new ProviderError(platform, 0, err instanceof Error ? err.name : "network")
  }
  const text = await r.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!r.ok) {
    const d = data as { error?: { message?: string; code?: number; type?: string; error_subcode?: number; error_user_title?: string; error_user_msg?: string } | string; message?: string; error_description?: string; detail?: string } | null
    const e = typeof d?.error === "object" && d.error ? d.error : null
    const msg = (e ? [e.type, e.code != null ? `(#${e.code}${e.error_subcode != null ? `/${e.error_subcode}` : ""})` : null, e.message, e.error_user_title, e.error_user_msg].filter(Boolean).join(" ") : d?.error_description ?? d?.detail ?? d?.message ?? (typeof d?.error === "string" ? d.error : null)) || `HTTP ${r.status}`
    const raw = String(msg).slice(0, 600)
    let path = ""
    try { path = new URL(url).pathname.replace(/\/\d{5,}/g, "/:id") } catch { /* no path */ }
    console.error(`[social/api] ${platform} ${init.method ?? "GET"} ${path} ${r.status}: ${raw}`)
    throw new ProviderError(platform, r.status, raw)
  }
  return data as T
}

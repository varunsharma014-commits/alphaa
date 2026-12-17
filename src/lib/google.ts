import { googleOAuthBase } from "@/lib/oauth-base"
import { google } from 'googleapis'
import { OAuth2Client } from 'google-auth-library'
import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { isComped } from '@/lib/billing'
import { db } from '@/lib/db'
import { decryptSecret, encryptSecret } from '@/lib/checks/bing-webmaster'
import { ownerClerkId, sitePrefix } from '@/lib/sites'

export const SCOPES = [
  // analytics.readonly was removed (Jul 2026): GA data was synced but never
  // surfaced in any user-facing feature, and Google's OAuth verification
  // flagged it under least-privilege. Re-add only once a traffic dashboard
  // ships (requires re-verification of the scope).
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/business.manage',
  'openid',
  'email',
]

function createOAuth2Client(): OAuth2Client {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    `${googleOAuthBase()}/api/integrations/google/callback`,
  )
}

// analytics.readonly is back only for the AI-referral numbers in the weekly
// briefing, and only once the scope is re-verified on the OAuth consent
// screen — flip GA_SCOPE_ENABLED=1 after Google approves it. Until then only
// FOUNDER_EMAILS get it (the verification demo video has to show the real flow).
export const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'
export const gaScopeEnabled = () => process.env.GA_SCOPE_ENABLED === '1'
export const gaScopeAllowed = (email: string | null | undefined) =>
  gaScopeEnabled() || (!!email && isComped(email))

export function getGoogleAuthUrl(state: string, opts: { analytics?: boolean; /** Exactly these (lib/google-scopes.ts scopesFor): a button asks only for what it promises. */ scopes?: string[] } = {}): string {
  const client = createOAuth2Client()
  const scope = opts.scopes ?? (opts.analytics ? [...SCOPES, GA_SCOPE] : SCOPES)
  return client.generateAuthUrl({
    access_type: 'offline',
    scope,
    prompt: 'consent',
    // Off on purpose: incremental auth folds in every scope this account ever granted Agent Winnie
    // (e.g. the old analytics.readonly), and an unapproved one triggers Google's
    // "Google hasn't verified this app" screen. Ask for exactly the approved scopes.
    include_granted_scopes: false,
    state,
  })
}

export async function exchangeCodeForTokens(code: string): Promise<{
  accessToken: string
  refreshToken: string | null
  expiresAt: Date
  /** What the owner actually granted on the consent screen (they can untick a box). */
  scopes: string[]
}> {
  const client = createOAuth2Client()
  const { tokens } = await client.getToken(code)

  if (!tokens.access_token) {
    throw new Error('No access token returned from Google')
  }

  const expiresAt = tokens.expiry_date
    ? new Date(tokens.expiry_date)
    : new Date(Date.now() + 3600 * 1000)

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    expiresAt,
    scopes: (tokens.scope ?? '').split(/\s+/).filter(Boolean),
  }
}

export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string
  expiresAt: Date
}> {
  const client = createOAuth2Client()
  client.setCredentials({ refresh_token: refreshToken })

  const { credentials } = await client.refreshAccessToken()

  if (!credentials.access_token) {
    throw new Error('Failed to refresh Google access token')
  }

  const expiresAt = credentials.expiry_date
    ? new Date(credentials.expiry_date)
    : new Date(Date.now() + 3600 * 1000)

  return {
    accessToken: credentials.access_token,
    expiresAt,
  }
}

// ── Tokens at rest ──────────────────────────────────────────────────────────
// Integration.accessToken / refreshToken are stored AES-256-GCM encrypted (encryptSecret) behind
// a prefix, so a row written before 2026-12-02 (plain text) is still readable: readToken() gives
// the usable token either way, sealToken() is what every write stores. A row is re-saved sealed
// the next time its access token is refreshed (getAuthenticatedClient), so old rows migrate by
// themselves; scripts/backfill-google-token-encryption.ts does the rest. Never log either value.
const SEALED = 'enc.v1:'

export const isSealedToken = (v: string | null | undefined): boolean => typeof v === 'string' && v.startsWith(SEALED)

/** What to store. Already sealed = unchanged (safe to call twice). */
export function sealToken(plain: string): string {
  return isSealedToken(plain) ? plain : SEALED + encryptSecret(plain)
}

/** The usable token from a stored value: decrypts a sealed one, passes an old plain one through. */
export function readToken(stored: string): string
export function readToken(stored: string | null | undefined): string | null
export function readToken(stored: string | null | undefined): string | null {
  if (stored == null) return null
  if (!isSealedToken(stored)) return stored
  return decryptSecret(stored.slice(SEALED.length))
}

// ── OAuth state ─────────────────────────────────────────────────────────────
// Signed by us (same pattern as lib/gads/oauth.ts and lib/library/drive.ts), good for 60 minutes,
// and bound to the brand that started the connect. The callback also checks the signed-in brand.
const stateSecret = () => process.env.CONNECTOR_SECRET || process.env.CLERK_SECRET_KEY || 'dev'
const STATE_MAX_AGE = 60 * 60_000
export type GoogleReturnTo = 'onboarding' | 'integrations'
export type GoogleState = {
  /** The open brand's clerkId (what auth() from lib/auth returns). */
  u: string
  p: 'google'
  n: string
  t: number
  returnTo?: GoogleReturnTo
  /** Signed return path (lib/connect-return.ts). */
  ret?: string
  want?: string
}
const signState = (body: string) => createHmac('sha256', stateSecret()).update(`google:${body}`).digest('base64url')

export function signGoogleState(userId: string, extra: { returnTo?: GoogleReturnTo; ret?: string | null; want?: string | null } = {}, now = Date.now()): string {
  const s: GoogleState = {
    u: userId,
    p: 'google',
    n: randomBytes(8).toString('hex'),
    t: now,
    ...(extra.returnTo ? { returnTo: extra.returnTo } : {}),
    ...(extra.ret ? { ret: extra.ret } : {}),
    ...(extra.want ? { want: extra.want } : {}),
  }
  const body = Buffer.from(JSON.stringify(s)).toString('base64url')
  return `${body}.${signState(body)}`
}

/** The state if it's ours, untampered and under 60 minutes old. The caller checks it's the signed-in brand. */
export function readGoogleState(raw: string | null | undefined, now = Date.now()): GoogleState | null {
  if (!raw) return null
  const [body, sig, extra] = raw.split('.')
  if (!body || !sig || extra !== undefined) return null
  const want = Buffer.from(signState(body))
  const got = Buffer.from(sig)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as GoogleState
    if (s.p !== 'google' || typeof s.u !== 'string' || !s.u || typeof s.t !== 'number') return null
    if (now - s.t > STATE_MAX_AGE || s.t - now > 5 * 60_000) return null
    return s
  } catch {
    return null
  }
}

/** Where to land when the state can't be trusted: only the whitelisted page name is read, nothing else. */
export function peekReturnTo(raw: string | null | undefined): GoogleReturnTo {
  try {
    const s = JSON.parse(Buffer.from((raw ?? '').split('.')[0], 'base64url').toString()) as { returnTo?: unknown }
    return s.returnTo === 'onboarding' ? 'onboarding' : 'integrations'
  } catch {
    return 'integrations'
  }
}

// ── Removing access at Google ───────────────────────────────────────────────
// The main connect, Google Ads sign-in and Google Drive all use ONE OAuth client. Revoking any of
// their tokens can end the whole grant for that Google account, so a disconnect only tells Google
// when nothing else stored for this login (this brand or its other brands) could share the grant.
export type GoogleGrant = 'main' | 'gads' | 'drive'
export type HeldGrant = { userId: string; kind: GoogleGrant }

/** Pure: true when the connection being removed is the only Google sign-in held. */
export function lastGoogleGrant(held: HeldGrant[], userId: string, leaving: GoogleGrant): boolean {
  return !held.some((h) => !(h.userId === userId && h.kind === leaving))
}

/** Every Google sign-in stored for this login's brands (manager-linked Google Ads holds no token of the owner's). */
export async function heldGoogleGrants(userId: string): Promise<HeldGrant[]> {
  const me = await db.user.findUnique({ where: { id: userId }, select: { clerkId: true } })
  let ids = [userId]
  if (me) {
    const owner = ownerClerkId(me.clerkId)
    const brands = await db.user.findMany({ where: { OR: [{ clerkId: owner }, { clerkId: { startsWith: sitePrefix(owner) } }] }, select: { id: true } })
    ids = Array.from(new Set([userId, ...brands.map((b) => b.id)]))
  }
  const [main, rows] = await Promise.all([
    db.integration.findMany({ where: { userId: { in: ids } }, select: { userId: true } }),
    db.mockActivity.findMany({ where: { userId: { in: ids }, type: { in: ['gads_account', 'drive_account'] } }, select: { userId: true, type: true, metadata: true } }),
  ])
  const held: HeldGrant[] = main.map((m) => ({ userId: m.userId, kind: 'main' as const }))
  for (const r of rows) {
    const m = (r.metadata ?? {}) as { kind?: string; refreshEnc?: string }
    if (!m.refreshEnc) continue
    if (r.type === 'gads_account') { if (m.kind !== 'manager') held.push({ userId: r.userId, kind: 'gads' }) }
    else held.push({ userId: r.userId, kind: 'drive' })
  }
  return held
}

/**
 * Best effort, never throws: tell Google to drop the grant, but only when this was the last
 * Google sign-in held (see above). `token` = the usable (decrypted) refresh or access token.
 * Returns what happened, for logs and tests.
 */
export async function revokeGoogleIfLast(userId: string, leaving: GoogleGrant, token: string | null | undefined): Promise<'revoked' | 'shared' | 'no_token' | 'failed'> {
  if (!token) return 'no_token'
  try {
    if (!lastGoogleGrant(await heldGoogleGrants(userId), userId, leaving)) return 'shared'
    const r = await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(10_000),
    })
    // 400 invalid_token = already gone at Google, which is what we wanted.
    if (!r.ok && r.status !== 400) { console.error('[google] revoke answered', r.status); return 'failed' }
    return 'revoked'
  } catch (e) {
    console.error('[google] revoke failed:', e instanceof Error ? e.message : 'unknown')
    return 'failed'
  }
}

export interface StoredIntegration {
  accessToken: string
  refreshToken: string | null
  expiresAt: Date | null
}

export async function getAuthenticatedClient(
  integration: StoredIntegration,
): Promise<OAuth2Client> {
  const client = createOAuth2Client()

  // Stored values may be sealed (new) or plain (rows from before encryption): readToken takes both.
  const access = readToken(integration.accessToken)
  const refresh = readToken(integration.refreshToken)

  const isExpired =
    !integration.expiresAt ||
    integration.expiresAt.getTime() < Date.now() + 60_000

  if (isExpired && refresh) {
    const { accessToken, expiresAt } = await refreshAccessToken(refresh)
    client.setCredentials({
      access_token: accessToken,
      refresh_token: refresh,
      expiry_date: expiresAt.getTime(),
    })
    // Keep the fresh token (sealed). The stored refresh value finds the row; a plain one is
    // sealed in the same write, which is how old rows migrate.
    if (integration.refreshToken) {
      try {
        await db.integration.updateMany({
          where: { refreshToken: integration.refreshToken },
          data: { accessToken: sealToken(accessToken), refreshToken: sealToken(integration.refreshToken), expiresAt },
        })
      } catch (e) {
        console.error('[google] could not save the refreshed token:', e instanceof Error ? e.message : 'unknown')
      }
    }
  } else {
    client.setCredentials({
      access_token: access,
      refresh_token: refresh ?? undefined,
      expiry_date: integration.expiresAt?.getTime(),
    })
  }

  return client
}

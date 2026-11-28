import { google } from 'googleapis'
import { OAuth2Client } from 'google-auth-library'
import { isComped } from '@/lib/billing'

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
    `${process.env.NEXT_PUBLIC_APP_URL}/api/integrations/google/callback`,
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
    // Off on purpose: incremental auth folds in every scope this account ever granted Alphaa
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

export interface StoredIntegration {
  accessToken: string
  refreshToken: string | null
  expiresAt: Date | null
}

export async function getAuthenticatedClient(
  integration: StoredIntegration,
): Promise<OAuth2Client> {
  const client = createOAuth2Client()

  const isExpired =
    !integration.expiresAt ||
    integration.expiresAt.getTime() < Date.now() + 60_000

  if (isExpired && integration.refreshToken) {
    const { accessToken, expiresAt } = await refreshAccessToken(
      integration.refreshToken,
    )
    client.setCredentials({
      access_token: accessToken,
      refresh_token: integration.refreshToken,
      expiry_date: expiresAt.getTime(),
    })
  } else {
    client.setCredentials({
      access_token: integration.accessToken,
      refresh_token: integration.refreshToken ?? undefined,
      expiry_date: integration.expiresAt?.getTime(),
    })
  }

  return client
}

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { autoSelectGoogle } from '@/lib/google-autoselect'
import { auth } from '@/lib/auth'
import { ERRORS } from '@/lib/errors'
import { exchangeCodeForTokens, peekReturnTo, readGoogleState, sealToken } from '@/lib/google'
import { GA_SCOPE, LISTING_SCOPE, SEARCH_SCOPE, grantedScopes, parseWants } from '@/lib/google-scopes'
import { getAgentSettings, saveAgentSettings } from '@/lib/agent/settings'
import { landing, openReturn } from '@/lib/connect-return'
import { startPayoff, type PayoffKey } from '@/lib/agent/payoff'
import { track } from '@/lib/track'

export const dynamic = 'force-dynamic'

type ReturnTo = 'onboarding' | 'integrations'

function buildRedirect(returnTo: ReturnTo, params: Record<string, string>) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const url = new URL(
    returnTo === 'onboarding' ? '/onboarding' : '/dashboard/settings/integrations',
    base,
  )
  if (returnTo === 'onboarding') url.searchParams.set('step', '3')
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  return url.toString()
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  // The state must be signed by us, under 60 minutes old, and belong to the brand that is signed
  // in right now (lib/google.ts). Anything else = start the connect again, nothing is stored.
  const signed = readGoogleState(state)
  const returnTo: ReturnTo = signed?.returnTo === 'onboarding' ? 'onboarding' : signed ? 'integrations' : peekReturnTo(state)
  const { userId: sessionId } = await auth()
  if (!sessionId) {
    return NextResponse.redirect(new URL('/login', process.env.NEXT_PUBLIC_APP_URL ?? request.url))
  }
  if (!signed || signed.u !== sessionId) {
    console.error('[Google Callback] state refused:', !state ? 'missing' : !signed ? 'bad or expired' : 'another brand')
    return NextResponse.redirect(buildRedirect(returnTo, { error: 'invalid_state' }))
  }
  const clerkId = signed.u
  // Signed return path (lib/connect-return.ts): opened once the brand is known, below.
  const retToken = signed.ret ?? null
  const wantRaw = signed.want ?? null

  if (error) {
    // Google's own words stay in the log; the owner gets a sentence.
    console.error('[Google Callback] OAuth error from Google:', error, (searchParams.get('error_description') ?? '').slice(0, 200))
    // Cancelled on Google's screen: back to the page they started on, nothing connected.
    const starter = retToken ? await db.user.findUnique({ where: { clerkId }, select: { id: true } }) : null
    const path = starter ? openReturn(retToken, starter.id) : null
    if (path) {
      const msg = error === 'access_denied' ? 'You cancelled on Google’s screen, so nothing was connected.' : ERRORS.google
      return NextResponse.redirect(new URL(landing(path, '/dashboard', { connect_error: msg }), process.env.NEXT_PUBLIC_APP_URL ?? request.url))
    }
    return NextResponse.redirect(
      buildRedirect(returnTo, { error: error === 'access_denied' ? 'access_denied' : 'google_error' }),
    )
  }

  if (!code) {
    return NextResponse.redirect(buildRedirect(returnTo, { error: 'missing_params' }))
  }

  // Known once the brand row is read; used by the catch below to land beside the work.
  let failPath: string | null = null
  try {
    const { accessToken, refreshToken, expiresAt, scopes } =
      await exchangeCodeForTokens(code)

    const user = await db.user.findUnique({ where: { clerkId } })
    if (!user) {
      return NextResponse.redirect(
        buildRedirect(returnTo, { error: 'user_not_found' }),
      )
    }

    failPath = openReturn(retToken, user.id)

    // Tokens are stored encrypted (sealToken, lib/google.ts); every read goes through readToken.
    // Adding one permission to a connection that already works ("show me my searches" after the
    // listing) keeps the properties whose permission was there before and still is; a plain
    // reconnect resets them as before. autoSelectGoogle() fills whatever is empty or matches.
    const wants = parseWants(wantRaw)
    const before = wants.length ? grantedScopes((await getAgentSettings(user.id)).googleScopes, await db.integration.findUnique({ where: { userId: user.id }, select: { gaPropertyId: true } })) : []
    const keeps = (scope: string) => before.includes(scope) && scopes.includes(scope)
    await db.integration.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        accessToken: sealToken(accessToken),
        refreshToken: refreshToken ? sealToken(refreshToken) : null,
        expiresAt,
        connectedAt: new Date(),
      },
      update: {
        accessToken: sealToken(accessToken),
        refreshToken: refreshToken ? sealToken(refreshToken) : undefined,
        expiresAt,
        connectedAt: new Date(),
        ...(keeps(GA_SCOPE) ? {} : { gaPropertyId: null, gaPropertyName: null }),
        ...(keeps(SEARCH_SCOPE) ? {} : { gscSiteUrl: null }),
        ...(keeps(LISTING_SCOPE) ? {} : { gmbAccountId: null, gmbLocationId: null, gmbLocationName: null, gmbRating: null, gmbReviewCount: null, gmbRatingAt: null }),
        lastSyncedAt: null,
      },
    })
    if (scopes.length) await saveAgentSettings(user.id, { googleScopes: scopes })

    // Pick the owner's Search Console site / Business Profile / Analytics property ourselves.
    try {
      await autoSelectGoogle(user.id)
    } catch (e) {
      console.error('[Google Callback] auto-select failed:', e instanceof Error ? e.message : e)
    }
    const now = await db.integration.findUnique({ where: { userId: user.id }, select: { gmbLocationId: true, gscSiteUrl: true, gaPropertyId: true } })
    const path = openReturn(retToken, user.id)
    // Each connection pays off right away (lib/agent/payoff.ts): the first sync runs inside it,
    // then review reply drafts + the listing check, and the searches the site almost ranks for.
    const asked = (w: 'listing' | 'search') => !wants.length || wants.includes(w)
    const payoff: PayoffKey[] = [
      ...(asked('listing') && scopes.includes(LISTING_SCOPE) ? (['google'] as const) : []),
      ...(asked('search') && scopes.includes(SEARCH_SCOPE) ? (['gsc'] as const) : []),
    ]
    if (payoff.length) void track(user.id, 'connected', { what: payoff })
    if (path && payoff.length) {
      await startPayoff(user.id, payoff).catch((e) => console.error('[Google Callback] payoff:', e instanceof Error ? e.message : e))
    } else if (now?.gscSiteUrl || now?.gmbLocationId || now?.gaPropertyId) {
      // Same internal first sync save-properties starts.
      fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/integrations/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-internal-user-id': user.id, Authorization: `Bearer ${process.env.CRON_SECRET ?? ''}` },
      }).catch((err) => console.error('[Google Callback] initial sync error:', err))
    }
    const result = { gsc: now?.gscSiteUrl ? 'found' : 'none', gbp: now?.gmbLocationId ? 'found' : 'none' }
    // Back to the page that started it (Briefing, setup, Tracking…), with the result.
    if (path) {
      return NextResponse.redirect(new URL(landing(path, '/dashboard', { connected: 'google', payoff: payoff.join(',') || null, ...result }), process.env.NEXT_PUBLIC_APP_URL ?? request.url))
    }
    return NextResponse.redirect(
      buildRedirect(returnTo, { connected: 'true', ...result }),
    )
  } catch (err) {
    console.error('[Google Callback] Token exchange / DB error:', err instanceof Error ? err.message : err)
    if (failPath) {
      return NextResponse.redirect(new URL(landing(failPath, '/dashboard', { connect_error: ERRORS.google }), process.env.NEXT_PUBLIC_APP_URL ?? request.url))
    }
    return NextResponse.redirect(
      buildRedirect(returnTo, { error: 'token_exchange_failed' }),
    )
  }
}

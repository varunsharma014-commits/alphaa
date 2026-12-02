import { apiError } from "@/lib/api-error"
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { currentUser } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { gaScopeAllowed, getGoogleAuthUrl, signGoogleState } from '@/lib/google'
import { grantedScopes, parseWants, scopesFor } from '@/lib/google-scopes'
import { getAgentSettings } from '@/lib/agent/settings'
import { pickReturn } from '@/lib/connect-return'

export const dynamic = 'force-dynamic'

// GET /api/integrations/google/connect
//   ?want=listing | search | analytics (comma list)  ask only for what the button promises;
//                 what the owner already granted rides along (lib/google-scopes.ts). No `want`
//                 = the classic "Connect Google" in Settings (listing + searches).
//   ?return=/dashboard/…  the page to come back to (same-origin app paths only, signed into the
//                 state; lib/connect-return.ts). With ?go=1 and no `return`, the page the link
//                 was tapped on (Referer), else the Briefing.
//   ?go=1         redirect straight to Google (chips and links) instead of answering JSON.
export async function GET(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }
    const sp = request.nextUrl.searchParams
    const go = sp.get('go') === '1'

    // Legacy whitelisted destination (onboarding / Settings → Google) when no return path is given.
    const returnTo: 'onboarding' | 'integrations' = sp.get('returnTo') === 'onboarding' ? 'onboarding' : 'integrations'

    const user = await db.user.findUnique({ where: { clerkId }, select: { id: true, integration: { select: { gaPropertyId: true } } } })
    const wants = parseWants(sp.get('want'))
    if (sp.get('analytics') === '1' && !wants.includes('analytics')) wants.push(...(wants.length ? [] : (['listing', 'search'] as const)), 'analytics')
    const wantsGa = wants.includes('analytics')
    const email = wantsGa ? (await currentUser())?.primaryEmailAddress?.emailAddress : null
    const gaAllowed = wantsGa && gaScopeAllowed(email)
    const granted = user ? grantedScopes((await getAgentSettings(user.id)).googleScopes, user.integration) : []
    const scopes = scopesFor(wants.filter((w) => w !== 'analytics' || gaAllowed), granted, { gaAllowed })

    const ret = user
      ? pickReturn({ param: sp.get('return'), referer: go ? request.headers.get('referer') : null, appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id })
        ?? (go && sp.get('returnTo') !== 'onboarding' ? pickReturn({ param: '/dashboard', userId: user.id }) : null)
      : null

    // Signed, 60 minutes, bound to this brand; the callback also checks who is signed in (lib/google.ts).
    const state = signGoogleState(clerkId, { returnTo, ret, want: wants.length ? wants.join(',') : null })

    const authUrl = getGoogleAuthUrl(state, { scopes })

    // Agent chips navigate here directly (?go=1) rather than fetching JSON.
    if (go) return NextResponse.redirect(authUrl)

    return NextResponse.json({ authUrl })
  } catch (err) {
    console.error('[Google Connect] Error generating auth URL:', err)
    return NextResponse.json(
      { error: "I couldn’t open Google’s sign-in just now. Nothing changed. Try again in a minute." },
      { status: 500 },
    )
  }
}

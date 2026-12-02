import { apiError } from "@/lib/api-error"
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { readToken, revokeGoogleIfLast } from '@/lib/google'
import { saveAgentSettings } from '@/lib/agent/settings'
import { requireCan } from "@/lib/team/actor"

export const dynamic = 'force-dynamic'

export async function DELETE() {
  { const denied = await requireCan("connect"); if (denied) return denied } // teams (lib/team)
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const user = await db.user.findUnique({ where: { clerkId } })
    if (!user) {
      return apiError("no_account")
    }

    const held = await db.integration.findUnique({ where: { userId: user.id }, select: { accessToken: true, refreshToken: true } })
    await db.integration.deleteMany({ where: { userId: user.id } })
    // The recorded permissions belonged to that connection: a later connect starts clean.
    await saveAgentSettings(user.id, { googleScopes: undefined }).catch((e) => console.error('[Google Disconnect] scopes:', e instanceof Error ? e.message : e))
    // Tell Google too, but only when no other Google sign-in of this login (Ads, Drive, another
    // brand) could share the grant. Best effort: the disconnect never fails on it.
    if (held) {
      let token: string | null = null
      try { token = readToken(held.refreshToken) ?? readToken(held.accessToken) } catch { /* unreadable: nothing to send */ }
      await revokeGoogleIfLast(user.id, 'main', token)
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[Google Disconnect] Error:', err)
    return NextResponse.json(
      { error: "I couldn’t disconnect Google just now. It’s still connected. Try again in a minute." },
      { status: 500 },
    )
  }
}

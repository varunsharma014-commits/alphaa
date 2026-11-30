import { apiError } from "@/lib/api-error"
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return apiError("signed_out")
    }

    const user = await db.user.findUnique({ where: { clerkId } })
    if (!user) {
      return apiError("no_account")
    }

    const integration = await db.integration.findUnique({
      where: { userId: user.id },
      select: {
        lastSyncedAt: true,
        gaPropertyId: true,
        gscSiteUrl: true,
        gmbLocationId: true,
        gmbLocationName: true,
      },
    })

    if (!integration) {
      return NextResponse.json({ connected: false })
    }

    return NextResponse.json({
      connected: true,
      lastSyncedAt: integration.lastSyncedAt,
      gaPropertyId: integration.gaPropertyId,
      gscSiteUrl: integration.gscSiteUrl,
      gmbLocationId: integration.gmbLocationId,
      gmbLocationName: integration.gmbLocationName,
    })
  } catch (err) {
    console.error('[Google Status] Error:', err)
    return NextResponse.json(
      { error: "I couldn’t check your Google connection just now. Refresh in a minute." },
      { status: 500 },
    )
  }
}

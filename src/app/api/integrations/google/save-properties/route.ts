import { apiError } from "@/lib/api-error"
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { requireCan } from "@/lib/team/actor"

export const dynamic = 'force-dynamic'

interface SavePropertiesBody {
  gaPropertyId?: string
  gaPropertyName?: string
  gscSiteUrl?: string
  gmbAccountId?: string
  gmbLocationId?: string
  gmbLocationName?: string
}

export async function POST(request: NextRequest) {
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

    const body = (await request.json()) as SavePropertiesBody

    const integration = await db.integration.findUnique({
      where: { userId: user.id },
    })

    if (!integration) {
      return NextResponse.json(
        { error: 'Google not connected' },
        { status: 400 },
      )
    }

    await db.integration.update({
      where: { userId: user.id },
      data: {
        gaPropertyId: body.gaPropertyId ?? integration.gaPropertyId,
        gaPropertyName: body.gaPropertyName ?? integration.gaPropertyName,
        gscSiteUrl: body.gscSiteUrl ?? integration.gscSiteUrl,
        gmbAccountId: body.gmbAccountId ?? integration.gmbAccountId,
        gmbLocationId: body.gmbLocationId ?? integration.gmbLocationId,
        gmbLocationName: body.gmbLocationName ?? integration.gmbLocationName,
        // A different listing: Google's rating for the old one no longer applies (the sync below reads the new one).
        ...(body.gmbLocationId && body.gmbLocationId !== integration.gmbLocationId ? { gmbRating: null, gmbReviewCount: null, gmbRatingAt: null } : {}),
      },
    })

    // Fire-and-forget initial sync — don't block the response
    setTimeout(() => {
      fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/integrations/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Internal call: forward the Clerk session cookie is not available
          // server-side here, so we use a shared secret to authenticate the
          // sync endpoint when called internally.
          'x-internal-user-id': user.id,
          Authorization: `Bearer ${process.env.CRON_SECRET ?? ''}`,
        },
      }).catch((err) => {
        console.error('[Save Properties] Background sync error:', err)
      })
    }, 0)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[Save Properties] Error:', err)
    return NextResponse.json(
      { error: "That didn’t save. Nothing changed. Try again." },
      { status: 500 },
    )
  }
}

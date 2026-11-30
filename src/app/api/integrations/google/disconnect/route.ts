import { apiError } from "@/lib/api-error"
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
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

    await db.integration.deleteMany({ where: { userId: user.id } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[Google Disconnect] Error:', err)
    return NextResponse.json(
      { error: "I couldn’t disconnect Google just now. It’s still connected. Try again in a minute." },
      { status: 500 },
    )
  }
}

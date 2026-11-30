import { apiError } from "@/lib/api-error"
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireCan } from "@/lib/team/actor"

export const dynamic = "force-dynamic"

// DELETE /api/competitors/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  { const denied = await requireCan("settings"); if (denied) return denied } // teams (lib/team)
  const { userId: clerkId } = await auth()
  if (!clerkId) {
    return apiError("signed_out")
  }

  const user = await db.user.findUnique({ where: { clerkId } })
  if (!user) {
    return apiError("no_account")
  }

  const { id } = await params

  // Verify the competitor belongs to this user before deleting
  const competitor = await db.competitor.findFirst({
    where: { id, userId: user.id },
  })

  if (!competitor) {
    return apiError("not_found")
  }

  await db.competitor.delete({ where: { id } })

  return NextResponse.json({ success: true })
}

export const dynamic = "force-dynamic"

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { ownerUsage } from "@/lib/quotas"

// GET: the owner's "This month" usage (Your rules): what the plan includes vs what was used.
export async function GET() {
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  return NextResponse.json(await ownerUsage(user))
}

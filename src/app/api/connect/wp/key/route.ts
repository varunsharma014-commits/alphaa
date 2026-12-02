export const dynamic = "force-dynamic"
export const maxDuration = 60

import { apiError } from "@/lib/api-error"
import { NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { resetWpKey } from "@/lib/connector/connection"
import { resetKeyMessage } from "@/lib/connector/wp-links"
import { requireCan } from "@/lib/team/actor"

// POST /api/connect/wp/key: "Reset the connection key" (Settings → Your website → WordPress).
// The brand moves to its next key version (lib/connector/keys.ts), so the key the site holds, and
// any copy of it, stops being accepted here. A connected site is told to forget the old key first
// (plugin 1.8.1+, signed with that old key); then it is disconnected until the owner presses
// Connect again in the plugin, which hands it the new key. Owner and admins only.
export async function POST() {
  { const denied = await requireCan("connect"); if (denied) return denied } // teams (lib/team)
  const user = await currentUser()
  if (!user) return apiError("signed_out")
  try {
    const r = await resetWpKey(user.id)
    return NextResponse.json({ ok: true, wasConnected: r.wasConnected, told: r.told, message: resetKeyMessage(r) })
  } catch (err) {
    return apiError("save", { raw: err, tag: "wp-key-reset" })
  }
}

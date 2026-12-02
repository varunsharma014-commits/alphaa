export const dynamic = "force-dynamic"
export const maxDuration = 60

import { handleDeauthorize } from "@/lib/social/meta-callbacks"

// POST /api/webhooks/meta/deauthorize: Meta's "Deauthorize callback URL". Public, no session:
// the signed_request is verified with the app secret (lib/social/meta-signed-request.ts).
export async function POST(req: Request) {
  return handleDeauthorize(req)
}

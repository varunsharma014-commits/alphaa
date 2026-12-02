export const dynamic = "force-dynamic"
export const maxDuration = 60

import { deletionStatus, handleDataDeletion } from "@/lib/social/meta-callbacks"

// POST /api/webhooks/meta/data-deletion: Meta's "Data deletion request URL". Public, no session:
// the signed_request is verified with the app secret. Answers { url, confirmation_code }.
export async function POST(req: Request) {
  return handleDataDeletion(req)
}

// GET ?code=: the public status page behind that url (no personal data; the code is signed).
export async function GET(req: Request) {
  return deletionStatus(req)
}

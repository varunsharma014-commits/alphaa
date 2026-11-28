export const dynamic = "force-dynamic"

import { NextRequest, NextResponse } from "next/server"
import { currentUser } from "@/lib/connector/user"
import { hasPro } from "@/lib/billing"
import { mailchimpAuthUrl } from "@/lib/email-integrations/payloads"
import { mailchimpConfigured, redirectUri, signState } from "@/lib/email-integrations/store"

// Sends the owner to Mailchimp's own login (OAuth 2). Klaviyo connects with a private key on the
// Email page instead (POST /api/email/integrations op "key").
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const base = process.env.NEXT_PUBLIC_APP_URL || req.url
  const back = new URL("/dashboard/email?tab=list", base)
  const user = await currentUser()
  if (!user) return NextResponse.redirect(new URL("/login", base))
  if (provider !== "mailchimp" || !mailchimpConfigured() || !hasPro(user)) return NextResponse.redirect(back)
  return NextResponse.redirect(mailchimpAuthUrl(process.env.MAILCHIMP_CLIENT_ID!, redirectUri("mailchimp"), signState(user.id, "mailchimp")))
}

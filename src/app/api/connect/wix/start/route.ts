import { NextRequest, NextResponse } from "next/server"
import { pickReturn, rememberReturn } from "@/lib/connect-return"
import { currentUser } from "@/lib/connector/user"
import { wixInstallUrl } from "@/lib/connector/wix"
import { platformAvailability } from "@/lib/connector/availability"

export const dynamic = "force-dynamic"

const app = (path: string) => new URL(path, process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").toString()

export async function GET(req: NextRequest) {
  const user = await currentUser()
  if (!user) return NextResponse.redirect(app(`/login?redirect_url=${encodeURIComponent("/api/connect/wix/start")}`))
  if (!platformAvailability().wix) return NextResponse.redirect(app("/dashboard?ask=site&connect=wix-unavailable"))
  const state = Buffer.from(JSON.stringify({ userId: user.id, nonce: crypto.randomUUID() })).toString("base64url")
  // Come back to the page that started it (lib/connect-return.ts).
  return rememberReturn(NextResponse.redirect(wixInstallUrl(state)), pickReturn({ param: req.nextUrl.searchParams.get("return"), referer: req.headers.get("referer"), appUrl: process.env.NEXT_PUBLIC_APP_URL, userId: user.id }))
}

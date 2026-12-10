import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { realAuth } from "@/lib/auth"
import { ensureRow } from "@/lib/connector/shopify-attach"
import { wixAppInstance } from "@/lib/connector/wix"
import { WIX_PENDING_COOKIE, openWixPending } from "@/lib/connector/wix-app"
import { WIX_OTHER_LOGIN, wixLinkedRow } from "@/lib/connector/wix-attach"
import { ownerClerkId, realEmail } from "@/lib/sites"

// The one question between "Finish setting up" inside Wix and a linked Wix site: is this the
// Alphaa login that should get it? Opening a link never links anything (a link can be sent to
// someone else); the tap on this page does. The form posts to /api/connect/wix/finish.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Connect your Wix site", robots: { index: false, follow: false } }

const SELF = "/wix/connect"

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-start justify-center px-4 py-12 bg-white text-black">
      <div className="w-full max-w-lg">{children}</div>
    </main>
  )
}

export default async function WixConnectPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams
  const pending = expired ? null : openWixPending((await cookies()).get(WIX_PENDING_COOKIE)?.value)
  if (!pending) {
    return (
      <Shell>
        <h1 className="text-2xl font-semibold mb-3">That link has timed out.</h1>
        <p className="text-neutral-600">Nothing was connected. Go back to your Wix dashboard, open Agent Winnie under Apps, and press “Finish setting up” again. The link works for 30 minutes.</p>
        <p className="mt-5"><Link href="/dashboard" className="inline-block rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-medium text-white">Open Agent Winnie</Link></p>
      </Shell>
    )
  }

  const { userId: clerkId } = await realAuth()
  if (!clerkId) redirect(`/signup?redirect_url=${encodeURIComponent(SELF)}`)
  const own = await ensureRow(clerkId)
  if (!own) redirect(`/login?redirect_url=${encodeURIComponent(SELF)}`)

  const [info, linked] = await Promise.all([wixAppInstance(pending.instanceId).catch(() => null), wixLinkedRow(pending.instanceId).catch(() => null)])
  // Already this login's: nothing to ask.
  if (linked && linked.owner === ownerClerkId(clerkId)) redirect("/api/connect/wix/finish")

  const siteName = info?.site?.siteDisplayName?.trim() || null
  const siteUrl = info?.site?.url?.replace(/^https?:\/\//, "").replace(/\/$/, "") || null
  const email = realEmail(own.email)

  if (linked) {
    return (
      <Shell>
        <h1 className="text-2xl font-semibold mb-3">This Wix site is linked to another login.</h1>
        <p className="text-neutral-600">{WIX_OTHER_LOGIN}</p>
        <p className="mt-3 text-sm text-neutral-500">You’re signed in as {email}.</p>
      </Shell>
    )
  }

  return (
    <Shell>
      <p className="text-sm text-neutral-500 mb-2">One last step</p>
      <h1 className="text-2xl font-semibold mb-3">Connect {siteName ? `“${siteName}”` : "your Wix site"} to Agent Winnie?</h1>
      {siteUrl && <p className="text-neutral-600 mb-1">{siteUrl}</p>}
      <p className="text-neutral-600">
        You’re signed in as <strong>{email}</strong>. I’ll link this Wix site to that login as its own business, so nothing I do for another business of yours is mixed in.
      </p>
      <ul className="mt-4 list-disc pl-5 text-[15px] leading-relaxed text-neutral-700">
        <li>I write blog posts for this site and publish them to your Wix Blog after your OK.</li>
        <li>Your plan is bought and managed in Wix. You’ll see the plans on the next screen.</li>
        <li>You can remove Agent Winnie from your Wix site at any time. Your drafts stay in your account.</li>
      </ul>
      <form method="post" action="/api/connect/wix/finish" className="mt-6">
        <button type="submit" className="inline-block rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-medium text-white">Connect this Wix site</button>
      </form>
      <p className="mt-6 text-sm text-neutral-500">
        Not the right login? <Link href="/dashboard/settings/account" className="underline">Open your account</Link> to sign out, then press “Finish setting up” in Wix again.
      </p>
    </Shell>
  )
}

import type { Metadata } from "next"
import Link from "next/link"
import { campaignUnsubBusiness, unsubKind, unsubscribeBySignedLink } from "@/lib/unsubscribe"

// The footer link in every marketing email. Opening it unsubscribes the
// address straight away (no extra click) and says so in plain words.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } }

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; t?: string }>
}) {
  const { s = "", t = "" } = await searchParams
  const ok = await unsubscribeBySignedLink(s, t).catch((e) => {
    console.error("[unsubscribe] failed", e)
    return false
  })

  const business = ok ? await campaignUnsubBusiness(s).catch(() => null) : null
  const kind = unsubKind(s)

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        {ok ? (
          <>
            <h1 className="text-2xl font-semibold text-fg mb-3">You’re unsubscribed.</h1>
            {business ? (
              <p className="text-muted text-base">
                You won’t get any more marketing email from {business} through Agent Winnie. To reach them, reply to any email they sent you.
              </p>
            ) : kind === "member" ? (
              <p className="text-muted text-base">
                You won’t get the Monday report by email any more. Nothing changes for the business owner, and you can still sign in to see it.
              </p>
            ) : kind === "ad_report" ? (
              <p className="text-muted text-base">
                You won’t get this monthly ad report any more. The business owner still gets theirs.
              </p>
            ) : kind === "review" ? (
              <p className="text-muted text-base">
                You won’t get review request emails sent through Agent Winnie any more.
              </p>
            ) : (
            <p className="text-muted text-base">
              You won’t get any more tips, reminders or Monday report emails from Agent Winnie. If you have an
              account, billing and account email still arrives, and your Monday reports stay in your dashboard.
            </p>
            )}
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-fg mb-3">That link didn’t work.</h1>
            <p className="text-muted text-base">
              It may be incomplete. Email{" "}
              <a href="mailto:hi@agentwinnie.ai" className="underline">hi@agentwinnie.ai</a> and I’ll take you off the list by hand.
            </p>
          </>
        )}
        <p className="mt-8 text-sm">
          <Link href="/" className="text-muted underline">agentwinnie.ai</Link>
        </p>
      </div>
    </main>
  )
}

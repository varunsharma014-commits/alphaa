export const dynamic = "force-dynamic"

import { ratingPart } from "@/lib/proof/measure"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { hasMarketing } from "@/lib/billing"
import { pageTitle } from "@/lib/page-title"
import { savedReviewDraft } from "@/lib/approvals"
import { ReviewsView } from "@/components/workspace/ReviewsView"
import { SyncReviewsButton } from "./SyncReviewsButton"
import { getAgentSettings } from "@/lib/agent/settings"
import { needForItem } from "@/lib/needs"

export const metadata = { title: pageTitle("Reviews") }

export default async function ReviewsPage() {
  const { userId: clerkId } = await auth()
  if (!clerkId) redirect("/login")
  const user = await db.user.findUnique({
    where: { clerkId },
    include: { integration: true, gmbReviews: { orderBy: { publishedAt: "desc" } } },
  })
  if (!user) redirect("/login")

  const connected = !!(user.integration?.gmbAccountId && user.integration?.gmbLocationId)
  const canReply = hasMarketing(user)
  // The replies I already wrote overnight (review-drafts cron), shown inline so posting is one tap.
  const drafts = new Map<string, string | null>()
  // The listing can be disconnected while its reviews are still here: the replies can still be
  // approved, and they wait for the listing (lib/needs.ts).
  const open = user.gmbReviews.some((r) => !r.reply)
  const [need, settings] = !connected && canReply && open ? await Promise.all([needForItem(user, "review").catch(() => null), getAgentSettings(user.id).catch(() => null)]) : [null, null]
  if ((connected || need) && canReply) {
    await Promise.all(user.gmbReviews.filter((r) => !r.reply).slice(0, 30).map(async (r) => drafts.set(r.id, await savedReviewDraft(user.id, r.id).catch(() => null))))
  }

  // Google's own average and total for the listing (stored on every sync), not the reviews I hold averaged.
  const listing = await ratingPart(user.id, new Date()).catch(() => null)

  return (
    <ReviewsView
      action={connected ? <SyncReviewsButton /> : undefined}
      data={{
        connected,
        canReply,
        need,
        waitingIds: (settings?.waiting ?? []).filter((w) => w.kind === "review").map((w) => w.id),
        location: user.integration?.gmbLocationName ?? null,
        listing: listing ? { rating: listing.v.avg, count: listing.v.count } : null,
        reviews: user.gmbReviews.map((r) => ({
          id: r.id,
          author: r.authorName,
          rating: r.rating,
          comment: r.comment,
          at: (r.publishedAt ?? r.createdAt).toISOString(),
          reply: r.reply,
          draft: drafts.get(r.id) ?? null,
        })),
      }}
    />
  )
}

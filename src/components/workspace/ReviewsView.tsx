"use client"

import { friendlyError } from "@/lib/errors"
import { useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/lib/workspace/events"
import { Button, EmptyState, Glyph, PageHeader, Pill, PlanGate, SectionHeader, StatRow, StatTile, TextArea, When } from "./ui"
import { GoogleListingConnect } from "./GoogleListingConnect"
import { TestimonialsPanel } from "./TestimonialsPanel"
import { NeedConnection } from "./NeedConnection"
import type { Need } from "@/lib/needs-rules"
import { DraftFeedback } from "./learning/DraftFeedback"
import { ReviewAsk, ReviewContent } from "./learning/ReviewGrowth"
import "./detail.css"

// Google reviews: rating up top, then every review that still needs a reply with my draft right
// there (Post / Edit), then the ones already answered. Nothing is posted until the owner taps Post.

export type ReviewItem = {
  id: string
  author: string
  rating: number
  comment: string | null
  at: string
  reply: string | null
  /** The reply I wrote overnight (review-drafts cron), if there is one. */
  draft: string | null
}

export type ReviewsData = {
  connected: boolean
  canReply: boolean
  location: string | null
  /** Google's own average and review count for the whole listing. null = Google gave none yet. */
  listing?: { rating: number | null; count: number } | null
  reviews: ReviewItem[]
  /** The listing isn't connected but its reviews are still here: what to connect (lib/needs.ts). */
  need?: Need | null
  /** Replies already approved that wait for the listing. */
  waitingIds?: string[]
}

function Stars({ n }: { n: number }) {
  return <span className="xp-stars" role="img" aria-label={`${n} out of 5 stars`}>{[1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= n ? undefined : "off"}>★</span>)}</span>
}

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?"

function ReviewHead({ r }: { r: ReviewItem }) {
  return (
    <div className="xp-rev__top">
      <span className="xp-av" aria-hidden="true">{initials(r.author)}</span>
      <div className="xp-rev__who"><div className="xp-rev__n">{r.author}</div><Stars n={r.rating} /></div>
      <span className="xp-rev__when"><When at={r.at} mode="ago" fallback="" /></span>
    </div>
  )
}

function ReplyBox({ r, onPosted, need = null, held = false, onHeld }: { r: ReviewItem; onPosted: (text: string) => void; /** Listing not connected: approving keeps the OK. */ need?: Need | null; held?: boolean; onHeld?: (on: boolean, need?: Need | null) => void }) {
  const [text, setText] = useState(r.draft ?? "")
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState<"write" | "post" | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function call(body: object): Promise<{ reply?: string; success?: boolean; error?: string; review?: boolean; message?: string; waiting?: boolean; need?: Need | null } | null> {
    const res = await fetch(`/api/gbp/reviews/${r.id}/reply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(friendlyError(data?.error, "That didn’t work this time. Try again in a minute."))
    return data
  }

  async function write() {
    setBusy("write"); setError(null)
    try {
      const d = await call({ action: "generate" })
      if (!d?.reply) throw new Error("I couldn’t write a reply this time. Try again in a minute.")
      setText(d.reply); setEditing(false)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(null) }
  }

  async function post() {
    const t = text.trim()
    if (!t) return
    setBusy("post"); setError(null)
    try {
      const d = await call({ action: "post", text: t })
      if (d?.review) { toast(d.message ?? "Sent for review."); return }
      // Approved with the listing not connected: the OK and these exact words are kept.
      if (d?.waiting) { setEditing(false); onHeld?.(true, d.need ?? null); toast(d.need?.held ?? d.message ?? "Approved. Your reply posts as soon as your Google listing is connected."); return }
      toast("Posted. Your reply is live on Google.")
      onPosted(t)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusy(null) }
  }

  async function undo() {
    const res = await fetch("/api/workspace/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "undo", kind: "review", id: r.id }) }).catch(() => null)
    if (!res?.ok) return toast("That didn’t go through. Nothing changed.")
    onHeld?.(false)
    toast("Undone. It’s a draft again.")
  }

  if (held) {
    return (
      <div className="xp-stack">
        <div className="xp-reply"><div className="xp-reply__k">My reply. Approved, and it posts as soon as your Google listing is connected.</div><p>{text}</p></div>
        <div className="xp-row-actions">
          <Pill tone="warn" dot>{need?.waiting ?? "Approved, posts once connected"}</Pill>
          <Button onClick={() => { navigator.clipboard?.writeText(text).then(() => toast("Copied"), () => toast("I couldn’t copy that. Select the text and copy it yourself.")) }}>Copy it</Button>
          <Button variant="undo" onClick={() => void undo()}>Undo</Button>
        </div>
      </div>
    )
  }

  if (!text && !editing) {
    return (
      <div className="xp-row-actions">
        <Button variant="primary" loading={busy === "write"} onClick={write}>{busy === "write" ? "Writing" : "Write a reply"}</Button>
        <Button variant="ghost" onClick={() => setEditing(true)} disabled={!!busy}>Write it myself</Button>
        {error && <span className="xp-err">{error}</span>}
      </div>
    )
  }

  return (
    <div className="xp-stack">
      {editing ? (
        <TextArea value={text} onChange={(e) => setText(e.target.value)} aria-label={`Reply to ${r.author}`} disabled={busy === "post"} autoFocus />
      ) : (
        <div className="xp-reply"><div className="xp-reply__k">{need ? "My reply. Approve it now and it posts once your listing is connected." : "My reply. It posts when you tap Post reply."}</div><p>{text}</p></div>
      )}
      <div className="xp-row-actions">
        <Button variant="primary" loading={busy === "post"} disabled={!text.trim() || busy === "write"} onClick={post}>{need ? (busy === "post" ? "Approving" : "Approve reply") : busy === "post" ? "Posting" : "Post reply"}</Button>
        {editing ? <Button onClick={() => setEditing(false)} disabled={!!busy || !text.trim()}>Done editing</Button> : <Button onClick={() => setEditing(true)} disabled={!!busy}>Edit</Button>}
        <Button variant="undo" loading={busy === "write"} disabled={busy === "post"} onClick={write}>Write another</Button>
      </div>
      {!editing && <DraftFeedback kind="review" itemId={r.id} topic={`Reply to ${r.author}’s ${r.rating} star review`} compact />}
      {error && <p className="xp-err">{error}</p>}
    </div>
  )
}

export function ReviewsView({ data, action }: { data: ReviewsData; action?: ReactNode }) {
  const router = useRouter()
  const [posted, setPosted] = useState<Record<string, string>>({})
  const [showAll, setShowAll] = useState(false)
  const [held, setHeld] = useState<Record<string, boolean>>(() => Object.fromEntries((data.waitingIds ?? []).map((id) => [id, true])))
  const [heldNeed, setHeldNeed] = useState<Need | null>(null)
  // Not connected, but replies can still be approved (they wait for the listing).
  const need = !data.connected ? data.need ?? heldNeed : null
  const heldCount = Object.values(held).filter(Boolean).length

  if (!data.connected && !(need && data.canReply && data.reviews.some((r) => !r.reply))) {
    return (
      <>
        <GoogleListingConnect
          kind="review"
          title="Reviews"
          sub="Connect your Google listing and every review lands here, with a reply ready for each one."
          what={["Every new review, brought in daily", "A warm reply ready for each one", "Your rating and replies, tracked"]}
        />
        <TestimonialsPanel />
      </>
    )
  }

  const reviews = data.reviews.map((r) => (posted[r.id] ? { ...r, reply: posted[r.id] } : r))
  const needs = reviews.filter((r) => !r.reply)
  const done = reviews.filter((r) => r.reply)
  const total = reviews.length
  const avg = data.listing?.rating ?? null
  const onGoogle = data.listing?.count ?? null
  const week = Date.now() - 7 * 86_400_000
  const fresh = reviews.filter((r) => new Date(r.at).getTime() >= week).length
  const shownDone = showAll ? done : done.slice(0, 5)

  return (
    <>
      <PageHeader title="Reviews" sub={data.canReply ? "Every Google review lands here with my reply ready. Post it in one tap, then turn your best reviews into posts and ask for more below." : "Every Google review in one place, with your rating and replies tracked."} meta={data.location ? <span>{data.location}</span> : undefined} actions={action} />

      {total === 0 ? (
        <EmptyState hero icon={<Glyph name="inbox" size={26} />} title="Ready for your first Google review" text={data.canReply ? "I check Google every day and write a reply the moment one comes in. Want one sooner? Ask your customers below." : "I check Google every day and bring each new review in here."} actions={action} />
      ) : (
        <>
          <StatRow>
            <StatTile label="Google rating" value={avg != null ? `${avg.toFixed(1)} ★` : null} hint={onGoogle != null && avg != null ? `From ${onGoogle.toLocaleString("en-US")} review${onGoogle === 1 ? "" : "s"} on Google` : undefined} empty="Google hasn’t sent your rating yet. I check again every day." />
            <StatTile label="Replied" value={`${done.length} of ${total}`} />
            <StatTile label="New this week" value={fresh} />
          </StatRow>

          {/* The listing isn't connected: the same ask as everywhere else, beside the replies it unlocks. */}
          {need && <NeedConnection need={need} approved={heldCount > 0} count={heldCount || undefined} />}

          <SectionHeader title={needs.length ? "Reply to these next" : "Every review is answered"} sub={needs.length ? (data.canReply ? "My reply is under each one. Edit it if you like, then post it." : undefined) : "New ones show up here as they come in."} end={needs.length ? <Pill tone="warn">{needs.length} waiting</Pill> : <Pill tone="ok" dot>All answered</Pill>} />
          {needs.length > 0 && !data.canReply && <PlanGate plan="Pro" title="Replies come with the Pro plan" text="On Pro I write a reply for every review and post it on your OK." />}
          {needs.length > 0 && (
            <div className="xp-stack">
              {needs.map((r) => (
                <article key={r.id} className="xp-rev">
                  <ReviewHead r={r} />
                  {r.comment ? <p className="xp-rev__c">{r.comment}</p> : <p className="ax-p">A star rating, without a comment.</p>}
                  {data.canReply && <ReplyBox r={r} need={need} held={!!held[r.id]} onHeld={(on, n) => { setHeld((h) => ({ ...h, [r.id]: on })); if (n) setHeldNeed(n) }} onPosted={(t) => { setPosted((p) => ({ ...p, [r.id]: t })); router.refresh() }} />}
                </article>
              ))}
            </div>
          )}

          {done.length > 0 && (
            <>
              <SectionHeader title="Answered" end={done.length > 5 ? <Button size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? "Show fewer" : `Show all ${done.length}`}</Button> : undefined} />
              <div className="xp-stack">
                {shownDone.map((r) => (
                  <article key={r.id} className="xp-rev">
                    <ReviewHead r={r} />
                    {r.comment && <p className="xp-rev__c">{r.comment}</p>}
                    <div className="xp-reply ok"><div className="xp-reply__k">Your reply</div><p>{r.reply}</p></div>
                  </article>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {/* Reviews as content + the review request kit (lib/learning). Pro and up; each hides itself otherwise. */}
      {data.canReply && <ReviewContent />}
      {data.canReply && <ReviewAsk />}
      <TestimonialsPanel />
    </>
  )
}

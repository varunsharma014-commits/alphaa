"use client"

// One website draft, opened from the first-run cards and the calendar: read it, edit it, take out
// the [bracketed] lines, and approve it to the store. It is the same draft the editor and the
// publish path use (GET/PUT /api/workspace/drafts/[id], POST /api/workspace/schedule). No button
// here waits without end: every request has a time limit and says what happened.
import { friendlyError } from "@/lib/errors"
import dynamic from "next/dynamic"
import { useEffect, useMemo, useState } from "react"
import { mdToHtml } from "@/lib/markdown"
import { hasPlaceholders, withoutPlaceholders } from "@/lib/brackets"
import { toast } from "@/lib/workspace/events"
import type { Need } from "@/lib/needs-rules"
import { Button, Sheet } from "./ui"
import { useCan } from "./role"
import { NeedConnection, waitingNeed } from "./NeedConnection"
import { fetchWithin, SLOW_PUBLISH, TIMEOUT_PUBLISH } from "./fetch-within"

const DraftEditor = dynamic(() => import("@/components/editor/DraftEditor").then((m) => m.DraftEditor), { ssr: false })
type Draft = { title: string; markdown: string; status?: string; rev?: number; url?: string | null }

export function PostPanel({ draftId, onClose, onPublished }: { draftId: string; onClose: () => void; /** It went live from here: the screen behind reads its state again. */ onPublished?: () => void }) {
  const canPublish = useCan("publish")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [err, setErr] = useState<string | null>(null)
  // mdToHtml escapes every character of the source first (same renderer as the editor preview and publish).
  const bodyHtml = useMemo(() => (draft ? mdToHtml(draft.markdown, { highlightPlaceholders: true }) : ""), [draft])
  const [busy, setBusy] = useState<"publish" | "clean" | null>(null)
  const [editing, setEditing] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [need, setNeed] = useState<Need | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [liveUrl, setLiveUrl] = useState<string | null>(null)

  async function load() {
    const r = await fetchWithin(`/api/workspace/drafts/${draftId}`, { cache: "no-store" }, 20_000)
    const d = (await r.res?.json().catch(() => null)) as { draft?: Draft; error?: string } | null
    if (!r.res?.ok || !d?.draft) return setErr(r.timedOut ? "This is taking longer than I expected. Close it and open it again." : friendlyError(d?.error, "I couldn’t open this draft. Try again."))
    setDraft(d.draft)
  }
  useEffect(() => { void load() }, [draftId]) // eslint-disable-line react-hooks/exhaustive-deps

  const brackets = !!draft && hasPlaceholders(`${draft.title}\n${draft.markdown}`)
  const live = draft?.status === "published"

  async function takeOut() {
    if (!draft) return
    setBusy("clean"); setProblem(null)
    const r = await fetchWithin(`/api/workspace/drafts/${draftId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ markdown: withoutPlaceholders(draft.markdown), title: draft.title.replace(/\s*\[[^\]]{2,}\]\s*/g, " ").trim(), baseRev: draft.rev, checkpoint: "save" }) }, 30_000)
    const d = (await r.res?.json().catch(() => null)) as { draft?: Draft; error?: string } | null
    setBusy(null)
    if (!r.res?.ok || !d?.draft) return setProblem(r.timedOut ? "That took longer than I expected, and nothing changed. Try again." : friendlyError(d?.error, "That didn’t save. Nothing changed."))
    setDraft(d.draft)
    toast("Bracketed lines taken out")
  }

  async function approve() {
    setBusy("publish"); setProblem(null)
    const r = await fetchWithin("/api/workspace/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "site", id: draftId, window: false }) }, TIMEOUT_PUBLISH)
    const d = (await r.res?.json().catch(() => null)) as { error?: string; url?: string | null; review?: string; message?: string } | null
    setBusy(null)
    if (r.timedOut) return setProblem("This is taking longer than I expected. I’m still on it. Close this and check your Calendar in a minute to see where it is.")
    if (!r.res?.ok) return setProblem(friendlyError(d?.error, "That didn’t go through. Nothing changed."))
    const wait = waitingNeed(d)
    if (wait) { setNeed(wait); return toast("Approved") }
    if (d?.review) { setDone(d.message ?? "Sent on for review"); return toast("Sent on") }
    setDone(d?.url ? "Live on your store" : "Approved. It goes out shortly.")
    setLiveUrl(d?.url ?? null)
    toast("Approved")
    void load()
    onPublished?.()
  }

  return (
    <>
      <Sheet
        open
        onClose={() => { if (!busy) onClose() }}
        eyebrow="Website post"
        title={draft?.title ?? "Your draft"}
        label={draft?.title ?? "Your draft"}
        footer={
          <>
            <Button onClick={onClose}>Close</Button>
            {draft && !live && <Button onClick={() => setEditing(true)}>Edit</Button>}
            {draft && !live && brackets && <Button variant="primary" loading={busy === "clean"} onClick={() => void takeOut()}>Take out the bracketed lines</Button>}
            {draft && !live && !brackets && canPublish && !done && !need && <Button variant="primary" loading={busy === "publish"} onClick={() => void approve()}>Approve and publish</Button>}
          </>
        }
      >
        {err ? <p className="ax-note" style={{ marginTop: 0 }} role="alert">{err}</p>
          : !draft ? <p className="ax-note" style={{ marginTop: 0 }}>Opening your draft…</p>
          : (
            <div className="ax-cal-sheet">
              {brackets && <p className="ax-note" style={{ marginTop: 0 }}>This draft has [bracketed] facts only you know. Fill them in with Edit, or take those lines out, and it’s ready to approve.</p>}
              <div className="box"><div className="v ax-md" dangerouslySetInnerHTML={{ __html: bodyHtml }} /></div>
              {busy === "publish" && <p className="ax-note" role="status">{SLOW_PUBLISH}</p>}
              {problem && <p className="ax-note" role="alert">{problem}</p>}
              {live && !done && <p className="ax-note" role="status">Live on your store{draft.url && <> · <a href={draft.url} target="_blank" rel="noopener noreferrer">See it live</a></>}</p>}
              {done && <p className="ax-note" role="status">{done}{(liveUrl ?? draft.url) && done.startsWith("Live") && <> · <a href={(liveUrl ?? draft.url)!} target="_blank" rel="noopener noreferrer">See it live</a></>}</p>}
              {need && <NeedConnection need={need} approved compact />}
            </div>
          )}
      </Sheet>
      {editing && <DraftEditor draftId={draftId} onClose={() => { setEditing(false); void load() }} />}
    </>
  )
}

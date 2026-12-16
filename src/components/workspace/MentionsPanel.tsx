"use client"

// Research → "Who links to you" → Link requests (lib/backlinks/mentions ← /api/workspace/mentions):
// pages that name the business without linking to it, each with a drafted request to copy. The
// owner sends it; I never email a site. "Search again" runs a live search, once every 24 hours.
import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import type { MentionsView } from "@/lib/backlinks/mentions-view"
import { toast } from "@/lib/workspace/events"
import { Button, CopyButton, EmptyState, Glyph, Pill, SectionHeader, Skeleton, When } from "./ui"
import "./keywords.css"

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })

export function MentionsPanel() {
  const [v, setV] = useState<MentionsView | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load() {
    const r = await fetch("/api/workspace/mentions").catch(() => null)
    const d = (await r?.json().catch(() => null)) as { view?: MentionsView } | null
    if (!r?.ok || !d?.view) return setFailed(true)
    setFailed(false); setV(d.view)
  }
  useEffect(() => { void load() }, [])

  async function again() {
    setBusy(true)
    const r = await fetch("/api/workspace/mentions", { method: "POST" }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as { view?: MentionsView; error?: string } | null
    setBusy(false)
    if (d?.view) setV(d.view)
    if (!r?.ok) return toast(friendlyError(d?.error, "That didn’t work. Nothing changed. Try again later."))
    toast("Done. Here’s what I found.")
  }

  if (failed && !v) return <EmptyState icon={<Glyph name="link" size={22} />} title="Your link requests are one tap away" text="They didn’t load, and that’s on my side." actions={<Button onClick={() => void load()}>Try again</Button>} />
  if (!v) return <Skeleton kind="tile" />
  if (!v.paid) return <EmptyState icon={<Glyph name="link" size={22} />} title="Turn mentions into links" text="On a paid plan I find pages that name you without linking, and draft the request for you to send." actions={<Button variant="primary" href="/dashboard/upgrade">See plans</Button>} />
  if (!v.hasSite) return <EmptyState icon={<Glyph name="link" size={22} />} title="Add your website first" text="I need your website and business name to find pages that mention you." actions={<Button variant="primary" href="/dashboard/settings/website">Add my website</Button>} />

  const searchBtn = <Button size="sm" loading={busy} disabled={!v.canSearch} onClick={() => void again()}>{v.canSearch ? (v.at ? "Search again" : "Search now") : "Searched today"}</Button>

  return (
    <section aria-label="Link requests">
      <SectionHeader title="Pages that mention you, without a link" sub="A link from a page that already names you is the easiest one to get. You send the request. I never email a site." end={searchBtn} />
      {v.at && <p className="ax-note">Last searched <When at={v.at} mode="ago" fallback="recently" />.{!v.canSearch && v.nextAt ? ` I can search again after ${when(v.nextAt)}.` : ""}</p>}
      {!v.at ? (
        <EmptyState icon={<Glyph name="link" size={22} />} title="I haven’t searched yet" text="Tap Search now and in about a minute you’ll see pages that name you without linking." actions={<Button variant="primary" loading={busy} onClick={() => void again()}>Search now</Button>} />
      ) : v.requests.length === 0 ? (
        <p className="ax-note">{v.notes[0] ?? "Every page I found that names you already links to you."} I check every month on my own.</p>
      ) : (
        <div className="xp-stack">
          {v.requests.map((q) => (
            <article key={q.url} className="ax-card" style={{ padding: 14, display: "grid", gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <a href={q.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{q.title || q.host}</a>
                <div className="ax-note" style={{ overflowWrap: "anywhere" }}>{q.host} <Pill tone="warn">No link to you</Pill></div>
              </div>
              {q.snippet && <p className="ax-note" style={{ margin: 0 }}>{q.snippet}</p>}
              <details>
                <summary style={{ cursor: "pointer" }}>See my draft request</summary>
                <p className="ax-note" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><b>{q.subject}</b>{"\n\n"}{q.body}</p>
                <p className="ax-note" style={{ margin: 0 }}>Before you send: {q.todo.join("; ")}.</p>
              </details>
              <div><CopyButton text={`Subject: ${q.subject}\n\n${q.body}`} /></div>
            </article>
          ))}
        </div>
      )}
      {v.notes.length > 0 && v.requests.length > 0 && <p className="ax-note">{v.notes.join(" ")}</p>}
    </section>
  )
}

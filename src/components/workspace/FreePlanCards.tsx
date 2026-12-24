"use client"

import { useState } from "react"
import Link from "next/link"
import type { SiteSummary } from "@/lib/free-site-summary"

// The free plan's two monthly items on the Reports page: which piece I make this month (blog post or social post),
// and the short site check summary. No fixes happen on Free; fixing is what Starter does.
export function FreePlanCards({ choice, summary, piece }: { choice: "blog" | "social"; summary: SiteSummary | null; piece: { title: string; kind: "blog" | "social" } | null }) {
  const [pick, setPick] = useState<"blog" | "social">(choice)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function choose(c: "blog" | "social") {
    setPick(c); setSaving(true); setErr(null)
    try {
      const r = await fetch("/api/plan/free-piece", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice: c }) })
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "I couldn't save that. Try again.")
    } catch (e) { setPick(choice); setErr(e instanceof Error ? e.message : "I couldn't save that. Try again.") }
    setSaving(false)
  }
  return (
    <div className="xp-stack" style={{ marginBottom: 24 }}>
      <section className="xp-card" aria-label="Your piece this month">
        <h2 className="ax-h">Your finished piece this month</h2>
        {piece ? <p className="ax-p">Ready for you: {piece.title}. A new one opens next month.</p> : <p className="ax-p">Each month I finish one piece for you. Choose a blog post or a social post.</p>}
        <div role="group" aria-label="Blog post or social post" style={{ display: "flex", gap: 8 }}>
          <button type="button" disabled={saving} aria-pressed={pick === "blog"} onClick={() => choose("blog")}>Blog post</button>
          <button type="button" disabled={saving} aria-pressed={pick === "social"} onClick={() => choose("social")}>Social post</button>
        </div>
        {err && <p className="ax-p" role="alert">{err}</p>}
      </section>
      <section className="xp-card" aria-label="Your monthly site check">
        <h2 className="ax-h">Your monthly site check</h2>
        {!summary ? (
          <p className="ax-p">I check your website once a month and show you the 3 things that matter most. Your first one appears early next month.</p>
        ) : summary.items.length === 0 ? (
          <p className="ax-p">{summary.passed} of {summary.total} checks pass, and I found nothing that needs fixing this month.</p>
        ) : (
          <>
            <p className="ax-p">{summary.passed} of {summary.total} checks pass. Here are the {summary.items.length === 1 ? "one thing" : `${summary.items.length} things`} that matter most{summary.more > 0 ? ` (${summary.more} more on Starter)` : ""}:</p>
            <ol>{summary.items.map((i) => <li key={i.text}><strong>{i.text}</strong> {i.gain}</li>)}</ol>
            <p className="ax-p">On Free I only show you these. Starter fixes them for you. <Link href="/dashboard/upgrade">See the plans</Link></p>
          </>
        )}
      </section>
    </div>
  )
}

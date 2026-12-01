"use client"

import { useEffect, useState } from "react"
import { Button, Field, Sheet, TextInput } from "@/components/workspace/ui"
import { toast } from "@/lib/workspace/events"
import { REASONS, type LearnKind, type Reason } from "@/lib/learning/rules"
import "./learning.css"

// Feedback on every draft (lib/learning/store.ts ← POST /api/workspace/feedback):
//  - <DraftFeedback>: thumbs up / down under a draft; thumbs down opens the one-tap reasons.
//  - askWhy(): after a delete or a reject, a small sheet asks why (one tap, skippable). Mounted
//    once in the shell as <WhySheet>.
// "Wrong fact" asks for the right one and saves it to "What I know about your business".

export type FeedbackTarget = { kind: LearnKind; itemId: string; topic?: string | null }

async function send(body: object): Promise<{ learned?: { label: string; value: string }[] } | null> {
  const res = await fetch("/api/workspace/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
  return res?.ok ? ((await res.json().catch(() => null)) as { learned?: { label: string; value: string }[] } | null) : null
}

function ThumbIcon({ down = false }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={down ? { transform: "rotate(180deg)" } : undefined}>
      <path d="M7 10v11M7 10l4-8a2.5 2.5 0 0 1 2.5 2.5V9h5.2a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.300 20H7M7 10H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3" />
    </svg>
  )
}

/** The reasons, and for "Wrong fact" the right one. Calls onDone once something was sent. */
function Reasons({ target, verdict, onDone }: { target: FeedbackTarget; verdict: "down" | "deleted"; onDone: () => void }) {
  const [reason, setReason] = useState<Reason | null>(null)
  const [label, setLabel] = useState("")
  const [value, setValue] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const base = { kind: target.kind, itemId: target.itemId, verdict, ...(target.topic ? { topic: target.topic.slice(0, 200) } : {}) }

  async function pick(r: Reason) {
    setReason(r)
    // "Wrong fact" and "Other" ask one more thing; the rest are done in one tap.
    if (r === "wrong_fact" || r === "other") { void send({ ...base, reason: r }); return }
    await send({ ...base, reason: r })
    toast(r === "not_relevant" ? "Got it. If this topic misses again, I’ll stop suggesting it." : "Got it. If I see it again, I’ll suggest a rule for you to keep.")
    onDone()
  }
  async function saveFact() {
    if (!value.trim()) { onDone(); return }
    setBusy(true)
    const d = await send({ ...base, reason: "wrong_fact", fact: { label: label.trim() || "Correction", value: value.trim() } })
    setBusy(false)
    toast(d?.learned?.length ? "Saved. I’ll use it in every draft from now on." : "Got it. Thanks for telling me.")
    onDone()
  }
  async function saveNote() {
    setBusy(true)
    if (note.trim()) await send({ ...base, reason: "other", note: note.trim() })
    setBusy(false)
    toast("Got it. Thanks for telling me.")
    onDone()
  }

  return (
    <div className="xl-fb">
      <div className="xl-reasons" role="group" aria-label="What should I change?">
        {REASONS.map((r) => <button key={r.key} type="button" className="xl-reason" aria-pressed={reason === r.key} onClick={() => void pick(r.key)}>{r.label}</button>)}
      </div>
      {reason === "wrong_fact" && (
        <>
          <Field label="What did I get wrong?" optional hint="A few words, like “Opening hours” or “Price of a cleaning”."><TextInput value={label} onChange={(e) => setLabel(e.target.value)} maxLength={90} placeholder="Opening hours" /></Field>
          <Field label="What’s the right one?" hint="I’ll save it and use it in every draft from now on."><TextInput value={value} onChange={(e) => setValue(e.target.value)} maxLength={300} placeholder="Mon to Fri 8am to 6pm" onKeyDown={(e) => { if (e.key === "Enter") void saveFact() }} /></Field>
          <div className="xl-row"><Button variant="primary" size="sm" loading={busy} onClick={() => void saveFact()}>Save it</Button></div>
        </>
      )}
      {reason === "other" && (
        <>
          <Field label="What should I do differently?" optional><TextInput value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} onKeyDown={(e) => { if (e.key === "Enter") void saveNote() }} /></Field>
          <div className="xl-row"><Button variant="primary" size="sm" loading={busy} onClick={() => void saveNote()}>Send</Button></div>
        </>
      )}
    </div>
  )
}

/** Thumbs under a draft. `compact` drops the question text (tight rows). */
export function DraftFeedback({ kind, itemId, topic = null, compact = false }: FeedbackTarget & { compact?: boolean }) {
  const [verdict, setVerdict] = useState<"up" | "down" | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => { setVerdict(null); setDone(false) }, [itemId])

  async function up() {
    setVerdict("up"); setDone(true)
    await send({ kind, itemId, verdict: "up", ...(topic ? { topic: topic.slice(0, 200) } : {}) })
    toast("Thanks. I’ll write more like this.")
  }
  function down() {
    setVerdict("down"); setDone(false)
    void send({ kind, itemId, verdict: "down", ...(topic ? { topic: topic.slice(0, 200) } : {}) })
  }
  return (
    <div className="xl-fb">
      <div className="xl-fb__q">
        {!compact && <span>{verdict === "down" && !done ? "What should I change?" : "How’s this draft?"}</span>}
        <button type="button" className="xl-thumb" aria-label="More like this" aria-pressed={verdict === "up"} onClick={() => void up()}><ThumbIcon /></button>
        <button type="button" className="xl-thumb down" aria-label="Not quite right" aria-pressed={verdict === "down"} onClick={down}><ThumbIcon down /></button>
      </div>
      {verdict === "down" && !done && <Reasons target={{ kind, itemId, topic }} verdict="down" onDone={() => setDone(true)} />}
    </div>
  )
}

const WHY_EVENT = "alphaa:why"
/** After a delete or reject: ask why (one tap). The delete itself already happened. */
export function askWhy(target: FeedbackTarget) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<FeedbackTarget>(WHY_EVENT, { detail: target }))
}

/** Mounted once in the workspace shell. */
export function WhySheet() {
  const [target, setTarget] = useState<FeedbackTarget | null>(null)
  useEffect(() => {
    const h = (e: Event) => {
      const t = (e as CustomEvent<FeedbackTarget>).detail
      if (!t?.itemId) return
      setTarget(t)
      // The rejection counts even if the owner skips the reason.
      void send({ kind: t.kind, itemId: t.itemId, verdict: "deleted", ...(t.topic ? { topic: t.topic.slice(0, 200) } : {}) })
    }
    window.addEventListener(WHY_EVENT, h)
    return () => window.removeEventListener(WHY_EVENT, h)
  }, [])
  return (
    <Sheet open={!!target} onClose={() => setTarget(null)} side="center" title="What should I do differently?" sub="One tap and my next draft gets closer. Skip it if you’d rather." footer={<Button variant="ghost" onClick={() => setTarget(null)}>Skip</Button>}>
      {target && <Reasons key={target.itemId} target={target} verdict="deleted" onDone={() => setTarget(null)} />}
    </Sheet>
  )
}

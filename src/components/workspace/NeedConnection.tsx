"use client"

// "Ask at the moment of need" (owner decision 2026-11-29): the ONE way every surface asks for a
// missing connection, right next to the work it unlocks. The server says what's missing
// (lib/needs.ts needForItem → a `Need`); this shows it: the sentence, the connect buttons (each
// carries the page the owner is on, so the round trip lands back here), and the ways around it
// (Copy it, Download, Send it to my web person). After an approval it reads "Approved, waiting for
// a connection": the OK is kept and the piece goes out as planned once the connection is made.
// A team member who can't connect accounts sees "Ask your account owner to connect …" instead.
import { friendlyError } from "@/lib/errors"
import { useEffect, useState, type ReactNode } from "react"
import { withBack, type Need, type NeedOption } from "@/lib/needs-rules"
import { HANDOFF_WHO, type ConnectStep } from "@/lib/connect-handoff"
import { askAlphaa, toast } from "@/lib/workspace/events"
import { Button, ChannelMark, Field, Glyph, Pill, TextInput } from "./ui"
import "./needs.css"

function useHere(): string | null {
  const [here, setHere] = useState<string | null>(null)
  useEffect(() => { setHere(`${window.location.pathname}${window.location.search}`) }, [])
  return here
}

function OptionButton({ o, here, primary, small }: { o: NeedOption; here: string | null; primary: boolean; small: boolean }) {
  const icon = o.channel ? <ChannelMark channel={o.channel} size={16} /> : undefined
  const href = withBack(o, here)
  if (href) return <Button variant={primary ? "primary" : "secondary"} size={small ? "sm" : undefined} href={href} icon={icon}>{o.label}</Button>
  return <Button variant={primary ? "primary" : "secondary"} size={small ? "sm" : undefined} icon={icon} onClick={() => askAlphaa({ topic: o.topic, label: o.label })}>{o.label}</Button>
}

/** "Send this to my web person / ads person": emails the steps (POST /api/workspace/needs handoff). Replies go to the owner. */
export function SendSteps({ step, label, className = "" }: { step: ConnectStep; /** The line that opens it. */ label?: string; className?: string }) {
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const who = HANDOFF_WHO[step]
  async function send() {
    setBusy(true)
    const res = await fetch("/api/workspace/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "handoff", step, email: email.trim() }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setBusy(false)
    if (!res?.ok) return toast(friendlyError(d?.error, "That email didn’t send. Try again in a minute."))
    setSent(email.trim())
    toast(`Sent to ${email.trim()}`)
  }
  return (
    <details className={`xn-send ${className}`.trim()}>
      <summary>{label ?? `Send this to my ${who}`}</summary>
      {sent ? (
        <p className="xn-send__ok" role="status">Sent to {sent}. Their reply comes to you.</p>
      ) : (
        <form className="xn-send__f" onSubmit={(e) => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(email)) void send() }}>
          <Field label={`Your ${who}’s email`} hint="I’ll email them the steps. No password is shared, and their reply comes to you.">
            <TextInput type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email)}>Send the steps</Button>
        </form>
      )}
    </details>
  )
}

export function NeedConnection({ need, approved = false, count, copyText, download, onHandoff, onUndo, items, compact = false, className = "", extra }: {
  need: Need
  /** The owner already approved the work: "Approved, waiting for a connection". */
  approved?: boolean
  /** How many approved pieces wait on this connection (the Briefing, Tracking & Setup). */
  count?: number
  /** "Copy it": the finished text. */
  copyText?: string | null
  /** "Download": the finished file (the email as HTML). */
  download?: { name: string; text: string; type?: string } | null
  /** "Send it to my web person" for the piece itself (the existing hand-off of that page). */
  onHandoff?: (() => void) | null
  /** Take the approval back. */
  onUndo?: (() => void) | null
  /** Titles of what's waiting. */
  items?: string[]
  /** One tight strip (inside a card or a sheet footer) instead of a card. */
  compact?: boolean
  className?: string
  extra?: ReactNode
}) {
  const here = useHere()
  const waiting = approved || (count ?? 0) > 0
  const title = waiting ? (count && count > 1 ? `${count} approved items are ready to go. ${need.title.replace(/ it$/, " them")}.` : need.approved) : `${need.title}${need.soon ? "" : "."}`
  const copy = need.alts.includes("copy") && copyText
  const dl = need.alts.includes("download") && download
  return (
    <section className={`xn${compact ? " xn--c" : " ax-card"}${waiting ? " wait" : ""} ${className}`.trim()} aria-label={waiting ? need.waiting : need.title}>
      <span className="xn__ic" aria-hidden="true"><Glyph name={waiting ? "clock" : "link"} size={16} /></span>
      <div className="xn__b">
        {waiting && <Pill tone="warn" dot>{need.waiting}</Pill>}
        <b>{title}</b>
        {waiting && !need.soon && (need.kind === "email"
          ? <p>Your OK is saved. The moment it’s connected, it lands in your platform as a draft, ready for you to send.</p>
          : <p>Your OK is saved. The moment it’s connected, {count && count > 1 ? "they go" : "it goes"} out as planned.</p>)}
        {!!items?.length && <ul className="xn__items">{items.slice(0, 4).map((t, i) => <li key={i}>{t}</li>)}{items.length > 4 && <li>and {items.length - 4} more</li>}</ul>}
        {need.askOwner && <p className="xn__ask">{need.askOwner}</p>}
        <div className="xn__a">
          {need.options.map((o, i) => <OptionButton key={o.label} o={o} here={here} primary={i === 0} small={compact} />)}
          {copy && <Button size={compact ? "sm" : undefined} onClick={() => { navigator.clipboard?.writeText(copyText!).then(() => toast("Copied"), () => toast("That didn’t copy. Select the text and copy it from there.")) }}>Copy it</Button>}
          {dl && <Button size={compact ? "sm" : undefined} onClick={() => saveFile(download!)}>Download it</Button>}
          {need.alts.includes("handoff") && onHandoff && <Button size={compact ? "sm" : undefined} onClick={onHandoff}>Send it to my web person</Button>}
          {onUndo && <Button size={compact ? "sm" : undefined} variant="undo" onClick={onUndo}>Undo</Button>}
          {extra}
        </div>
        {need.handoff && <SendSteps step={need.handoff} label={need.handoff === "site" ? "Prefer your web person to do it? Send them the steps" : undefined} />}
      </div>
    </section>
  )
}

function saveFile(f: { name: string; text: string; type?: string }) {
  try {
    const url = URL.createObjectURL(new Blob([f.text], { type: f.type ?? "text/html" }))
    const a = document.createElement("a")
    a.href = url
    a.download = f.name
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  } catch { toast("That didn’t download. Try again.") }
}

/** Loads the Need for one kind of work when the page didn't get it from the server (sheets opened from anywhere). */
export function useNeed(kind: Need["kind"] | null, enabled = true): Need | null {
  const [need, setNeed] = useState<Need | null>(null)
  useEffect(() => {
    if (!kind || !enabled) return
    let live = true
    fetch(`/api/workspace/needs?kind=${kind}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { needs?: Record<string, Need | null> } | null) => { if (live) setNeed(d?.needs?.[kind] ?? null) }).catch(() => null)
    return () => { live = false }
  }, [kind, enabled])
  return need
}

/** Reads `{ waiting: true, need }` from an approval answer (POST /api/workspace/schedule, approve-plan). */
export function waitingNeed(d: unknown): Need | null {
  const x = d as { waiting?: boolean; need?: Need | null } | null
  return x?.waiting && x.need ? x.need : null
}

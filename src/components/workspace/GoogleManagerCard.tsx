"use client"

import { friendlyError } from "@/lib/errors"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import type { ManagerState } from "@/lib/gads/manager"
import { ACCEPT_URL } from "@/lib/gads/manager-api"
import { toast } from "@/lib/workspace/events"
import { Button, ChannelMark, Field, Pill, Skeleton, TextInput, useConfirm } from "./ui"
import { SendSteps } from "./NeedConnection"
import "./p3.css"

// Google Ads, linked agency-style (docs/ads-agency-access.md): the owner gives their ad account ID,
// I send a manager link request, they accept it in Google Ads. 3 steps in one card. The owner's own
// Google sign-in stays as the second option where it's open.

type Reply = { ok?: boolean; message?: string; error?: string; state?: ManagerState | null }
const ID_RE = /^\s*\d{3}[-\s]?\d{3}[-\s]?\d{4}\s*$/

export function GoogleManagerCard({ focus = false, preview }: { focus?: boolean; /** Dev preview (/preview?ws=ads): show this state, call nothing. */ preview?: ManagerState }) {
  const router = useRouter()
  const { confirm, node } = useConfirm()
  const [state, setState] = useState<ManagerState | null | undefined>(preview)
  const [id, setId] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const box = useRef<HTMLElement>(null)
  const polls = useRef(0)

  useEffect(() => {
    if (preview) return
    let live = true
    fetch("/api/gads/manager").then((r) => r.json()).then((d: Reply) => { if (live) setState(d.state ?? null) }).catch(() => { if (live) setState(null) })
    return () => { live = false }
  }, [preview])

  useEffect(() => {
    if (focus && state && state.step !== "connected") box.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [focus, state])

  const send = useCallback(async (body: Record<string, string>, quiet = false): Promise<Reply | null> => {
    if (!quiet) { setBusy(body.op); setError(null); setNote(null) }
    const res = await fetch("/api/gads/manager", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as Reply | null
    if (!quiet) setBusy(null)
    if (!res?.ok || !d) {
      if (!quiet) setError(friendlyError(d?.error, "That didn’t go through. Nothing changed."))
      return null
    }
    const was = state?.step
    if (d.state) setState(d.state)
    if (d.state?.step === "connected" && was !== "connected") { toast(d.message ?? "Linked."); router.refresh() }
    else if (!quiet) { if (d.ok) setNote(d.message ?? null); else setError(d.message ?? null) }
    else if (d.state?.step === "start") setError(d.message ?? null) // declined or withdrawn while I was waiting
    return d
  }, [router, state?.step])

  // While the request waits, look every 15 seconds (for about 10 minutes) so the owner doesn't have to come back and tap.
  useEffect(() => {
    if (state?.step !== "pending" || preview) { polls.current = 0; return }
    const t = setInterval(() => {
      if (document.hidden || busy) return
      if (++polls.current > 40) return clearInterval(t)
      void send({ op: "check" }, true)
    }, 15_000)
    return () => clearInterval(t)
  }, [state?.step, busy, send, preview])

  if (state === undefined) return <section className="ax-card x3-link" aria-busy="true"><Skeleton kind="title" width="40%" /><Skeleton lines={2} /></section>
  if (!state) return null

  const head = (pill: React.ReactNode) => (
    <div className="x3-link__top">
      <span className="x3-link__n"><ChannelMark channel="google" size={18} />Google Ads</span>
      {pill}
    </div>
  )

  if (state.step === "connected") {
    const viaManager = state.kind === "manager"
    return (
      <section className="ax-card x3-link" aria-label="Google Ads connection" ref={box}>
        {head(<Pill tone="ok" dot>{viaManager ? "Linked" : "Connected"}</Pill>)}
        <p className="ax-p x3-ink">{state.customerName ?? "Your ad account"} <span className="x3-link__id">{state.customerId}</span></p>
        <p className="ax-p">{viaManager ? "I work in this account through my manager account. You stay the owner, you pay Google directly, and everything I build starts paused." : "Connected with your own Google sign in."}</p>
        {viaManager && (
          <div className="x3-link__acts">
            <Button variant="ghost" size="sm" loading={busy === "remove"} onClick={async () => {
              if (!(await confirm({ title: "Remove my access to this ad account?", text: "I stop reading and changing it right away. Your campaigns stay in your Google Ads account exactly as they are, including any that are running.", confirmLabel: "Remove access", danger: true }))) return
              const d = await send({ op: "remove" })
              if (d?.ok) { toast("Access removed. Your campaigns are untouched."); router.refresh() }
            }}>Remove my access</Button>
          </div>
        )}
        {error && <p className="x3-link__err" role="alert">{error}</p>}
        {node}
      </section>
    )
  }

  if (!state.available) {
    // Manager linking isn't set up: the owner's own Google sign-in is the only way in.
    if (!state.oauth) return null
    return (
      <section className="ax-card x3-link" aria-label="Connect Google Ads" ref={box}>
        {head(<Pill tone="idle">Ready to connect</Pill>)}
        <p className="ax-p">{state.needs === "pick" ? "You’re signed in. Pick the ad account I should use and you’re set." : "Sign in on Google and pick your ad account. I never see your password."}</p>
        <div className="x3-link__acts"><Button variant="primary" href="/api/gads/connect">{state.needs === "reconnect" ? "Reconnect Google Ads" : "Sign in with Google"}</Button></div>
      </section>
    )
  }

  const pending = state.step === "pending"
  const bad = id.trim() !== "" && !ID_RE.test(id)
  return (
    <section className="ax-card x3-link" aria-label="Connect Google Ads" ref={box}>
      {head(pending ? <Pill tone="warn" dot>Waiting for you</Pill> : <Pill tone="idle">Ready to connect</Pill>)}
      <p className="ax-p">{pending ? "One step left: accept my request in Google Ads and I’m in." : "Link your account the way you’d add an agency, with no sign in and no password."} You stay the owner and pay Google directly, and everything I build starts paused.</p>
      <ol className="x3-steps">
        <li className={pending ? "done" : "on"}>
          <span className="x3-steps__n" aria-hidden="true">1</span>
          <div className="x3-steps__b">
            <b>Give me your Google Ads account ID</b>
            {pending ? (
              <p className="ax-p">Request sent to <span className="x3-link__id">{state.customerId}</span>.</p>
            ) : (
              <form className="x3-link__form" onSubmit={(e) => { e.preventDefault(); if (!bad && id.trim()) void send({ op: "request", customerId: id.trim() }) }}>
                <Field label="Account ID" hint="The 10 digits at the top of your Google Ads screen, next to your account name." error={bad ? "It has 10 digits, like 123-456-7890." : undefined}>
                  <TextInput value={id} onChange={(e) => setId(e.target.value)} placeholder="123-456-7890" inputMode="numeric" autoComplete="off" maxLength={14} autoFocus={focus} />
                </Field>
                <Button variant="primary" type="submit" loading={busy === "request"} disabled={bad || !id.trim()}>Send my request</Button>
              </form>
            )}
          </div>
        </li>
        <li className={pending ? "on" : ""}>
          <span className="x3-steps__n" aria-hidden="true">2</span>
          <div className="x3-steps__b">
            <b>Accept it in Google Ads</b>
            <p className="ax-p">Open Admin, then Access and security, then the Managers tab. Accept the request from manager account <span className="x3-link__id">{state.managerId}</span>. Google also emails it to the account’s admins.</p>
            {pending && <div className="x3-link__acts"><Button size="sm" href={ACCEPT_URL} external>Open Google Ads</Button></div>}
          </div>
        </li>
        <li className={pending ? "on" : ""}>
          <span className="x3-steps__n" aria-hidden="true">3</span>
          <div className="x3-steps__b">
            <b>Come back and tap “I accepted”</b>
            <p className="ax-p">I also check on my own every few seconds while this page is open.</p>
            {pending && (
              <div className="x3-link__acts">
                <Button variant="primary" loading={busy === "check"} onClick={() => void send({ op: "check" })}>I accepted</Button>
                <Button variant="ghost" size="sm" loading={busy === "cancel"} onClick={() => void send({ op: "cancel" })}>Withdraw the request</Button>
              </div>
            )}
          </div>
        </li>
      </ol>
      {note && <p className="x3-link__note" role="status">{note}</p>}
      {error && <p className="x3-link__err" role="alert">{error}</p>}
      {!preview && <SendSteps step="gads" label={pending ? "Someone else runs your Google Ads? Send them the accept steps" : "Someone else runs your Google Ads? Send them these steps"} />}
      {state.oauth && !pending && (
        <p className="x3-link__alt">Prefer to sign in? <a href="/api/gads/connect">{state.needs === "reconnect" ? "Reconnect with Google instead" : state.needs === "pick" ? "Pick from your Google sign in instead" : "Sign in with Google instead"}</a></p>
      )}
      {node}
    </section>
  )
}

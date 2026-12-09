"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Field, Pill, Segmented, Sheet, Skeleton, TextArea } from "@/components/workspace/ui"
import { REASONS, type ReasonKey } from "@/lib/retention/rules"
import type { OfferView } from "@/lib/retention/flow"
import { friendlyError } from "@/lib/errors"
import "./retention.css"

// "Cancel plan" (Plan & billing): our own flow instead of Stripe's page.
//   1. What you'd lose, in the account's real numbers
//   2. Why (one tap, optional note)
//   3. One offer screen: the best match for that reason first, the others below
//   4. Cancelled at the end of the paid period, with "Changed my mind"
// Every step talks to POST /api/billing/retention (lib/retention/flow.ts).

type Step = "lose" | "reason" | "offers" | "saved" | "done"
type Start = { source: "stripe" | "shopify"; store?: "Shopify" | "Wix" | null; lines: string[]; kept: string[]; endsAt: string | null }

const DATE: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", DATE)
const FAILED = "That didn’t go through, and nothing changed. Try again in a minute."

async function call<T>(body: Record<string, unknown>): Promise<({ ok: true } & T) | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/billing/retention", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    const d = (await res.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null
    if (!res.ok || !d || d.ok === false) return { ok: false, error: friendlyError(d?.error, FAILED) }
    return { ...(d as T), ok: true }
  } catch {
    return { ok: false, error: FAILED }
  }
}

/** The "Before you go" words Plan & billing already has (lib/work-so-far.ts): what I did, where things stand, what stops. */
export type WorkSaid = { did: string | null; now: string[]; stop: string }

export function CancelFlow({ open, onClose, work }: { open: boolean; onClose: () => void; work?: WorkSaid | null }) {
  const router = useRouter()
  const [step, setStep] = useState<Step>("lose")
  const [start, setStart] = useState<Start | null>(null)
  const [reason, setReason] = useState<ReasonKey | null>(null)
  const [note, setNote] = useState("")
  const [offers, setOffers] = useState<OfferView[]>([])
  const [months, setMonths] = useState<"1" | "2">("1")
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [ended, setEnded] = useState<{ endsAt: string | null; keptDays: number; url?: string } | null>(null)
  const finished = useRef(false)

  useEffect(() => {
    if (!open) return
    setStep("lose"); setStart(null); setReason(null); setNote(""); setOffers([]); setError(null); setSaved(null); setEnded(null); setBusy(null)
    finished.current = false
    let alive = true
    void call<Start>({ op: "start" }).then((r) => {
      if (!alive) return
      if (r.ok) setStart(r)
      else setError(r.error)
    })
    return () => { alive = false }
  }, [open])

  function close() {
    // Left without cancelling or taking an offer: noted, so the founders know they stayed.
    if (!finished.current && start && step !== "lose") void call({ op: "keep" })
    onClose()
    if (finished.current) router.refresh()
  }

  async function sendReason() {
    if (!reason) return
    setBusy("reason"); setError(null)
    const r = await call<{ offers: OfferView[] }>({ op: "reason", reason, note: note.trim() || null })
    setBusy(null)
    if (!r.ok) return setError(r.error)
    setOffers(r.offers)
    if (r.offers.length) setStep("offers")
    else await cancel()
  }

  async function accept(o: OfferView) {
    setBusy(o.key); setError(null)
    const r = await call<{ message: string; url?: string }>({ op: "accept", offer: o.key, ...(o.key === "pause" ? { months: Number(months) } : {}) })
    setBusy(null)
    if (!r.ok) return setError(r.error)
    finished.current = true
    if (r.url) { window.location.href = r.url; return }
    setSaved(r.message)
    setStep("saved")
  }

  async function cancel() {
    setBusy("cancel"); setError(null)
    const r = await call<{ endsAt: string | null; keptDays: number; url?: string }>({ op: "cancel" })
    setBusy(null)
    if (!r.ok) return setError(r.error)
    finished.current = true
    setEnded(r)
    setStep("done")
  }

  async function undo() {
    setBusy("undo"); setError(null)
    const r = await call({ op: "undo" })
    setBusy(null)
    if (!r.ok) return setError(r.error)
    setSaved("Welcome back. Your plan carries on as before, and nothing was lost.")
    setStep("saved")
  }

  const storeName = start?.store ?? "Shopify"
  const title = step === "lose" ? "Before you go" : step === "reason" ? "What’s the main reason?" : step === "offers" ? "One thing before you cancel" : step === "saved" ? "You’re staying" : ended?.url ? `One more step in ${storeName}` : "Your plan is set to end"
  const eyebrow = step === "saved" || step === "done" ? undefined : `Step ${step === "lose" ? 1 : step === "reason" ? 2 : 3} of 3`
  const [first, ...rest] = offers

  const footer =
    step === "lose" ? (
      <>
        <Button variant="ghost" disabled={!start} onClick={() => setStep("reason")}>Continue to cancel</Button>
        <Button variant="primary" onClick={close}>Keep my plan</Button>
      </>
    ) : step === "reason" ? (
      <>
        <Button variant="secondary" onClick={close}>Keep my plan</Button>
        <Button variant="primary" disabled={!reason} loading={busy === "reason" || busy === "cancel"} onClick={() => void sendReason()}>Continue</Button>
      </>
    ) : step === "offers" ? (
      <>
        <Button variant="ghost" loading={busy === "cancel"} disabled={!!busy && busy !== "cancel"} onClick={() => void cancel()}>No thanks, cancel my plan</Button>
      </>
    ) : step === "done" ? (
      <>
        {!ended?.url && <Button variant="secondary" loading={busy === "undo"} onClick={() => void undo()}>Changed my mind</Button>}
        {ended?.url ? <Button variant="primary" href={ended.url} external={storeName === "Wix"}>Open {storeName}</Button> : <Button variant="primary" onClick={close}>Done</Button>}
      </>
    ) : (
      <Button variant="primary" onClick={close}>Done</Button>
    )

  return (
    <Sheet open={open} onClose={close} side="center" title={title} eyebrow={eyebrow} footer={footer} dismissible={!busy}>
      {step === "lose" && (
        work ? (
          <>
            {work.did && <p><b>{work.did}</b></p>}
            {work.now.map((l) => <p key={l}>{l}</p>)}
            <p>{work.stop}</p>
            {start && start.kept.length > 0 && (
              <>
                <p className="xr-mut">You would also lose what I have learned about your business:</p>
                <ul className="xr-list soft">{start.kept.map((l) => <li key={l}>{l}</li>)}</ul>
              </>
            )}
          </>
        ) : !start && !error ? <Skeleton kind="line" lines={4} /> : start ? (
          <>
            {start.lines.length > 0 ? (
              <>
                <p>Here’s what I’ve done for you so far. If you cancel, this work stops{start.endsAt ? <> on <b>{day(start.endsAt)}</b></> : null}.</p>
                <ul className="xr-list">{start.lines.map((l) => <li key={l}>{l}</li>)}</ul>
              </>
            ) : (
              <p>I’m still early in my work for you. If something got in the way, tell me on the next step and I’ll pass it on.</p>
            )}
            {start.kept.length > 0 && (
              <>
                <p className="xr-mut">You would also lose what I have learned about your business:</p>
                <ul className="xr-list soft">{start.kept.map((l) => <li key={l}>{l}</li>)}</ul>
              </>
            )}
          </>
        ) : null
      )}

      {step === "reason" && (
        <>
          <div className="xr-reasons" role="radiogroup" aria-label="Reason for cancelling">
            {REASONS.map((r) => (
              <button key={r.key} type="button" role="radio" aria-checked={reason === r.key} className={`xr-reason${reason === r.key ? " on" : ""}`} onClick={() => setReason(r.key)}>
                <i aria-hidden="true" />{r.label}
              </button>
            ))}
          </div>
          {reason && (
            <Field label={reason === "missing_feature" ? "What’s missing?" : reason === "switching" ? "What are you switching to?" : "Anything you want me to know?"} optional>
              <TextArea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="A real person reads this." />
            </Field>
          )}
        </>
      )}

      {step === "offers" && first && (
        <>
          <section className="xr-offer main">
            <Pill tone="info">Best fit for what you told me</Pill>
            <h3>{first.title}</h3>
            <p>{first.text}</p>
            {first.key === "discount" && first.trend && <p className="xr-trend">{first.trend}</p>}
            {first.key === "pause" && <Segmented label="How long" value={months} onChange={setMonths} options={[{ value: "1", label: "1 month" }, { value: "2", label: "2 months" }]} />}
            <Button variant="primary" loading={busy === first.key} disabled={!!busy && busy !== first.key} onClick={() => void accept(first)}>{first.cta}</Button>
          </section>
          {rest.length > 0 && <p className="xr-mut">Or one of these:</p>}
          {rest.map((o) => (
            <section key={o.key} className="xr-offer">
              <h3>{o.title}</h3>
              <p>{o.text}</p>
              {o.key === "pause" && <Segmented label="How long" value={months} onChange={setMonths} options={[{ value: "1", label: "1 month" }, { value: "2", label: "2 months" }]} />}
              <Button size="sm" loading={busy === o.key} disabled={!!busy && busy !== o.key} onClick={() => void accept(o)}>{o.cta}</Button>
            </section>
          ))}
          <p className="xs-fine">Each of these can be used once in 12 months.</p>
        </>
      )}

      {step === "saved" && <p>{saved}</p>}

      {step === "done" && ended && (
        ended.url ? (
          storeName === "Wix"
            ? <p>Your plan is billed by Wix, so the last step happens there. Open Subscriptions in your Wix account and cancel the Agent Winnie plan. I’ve noted your reason.</p>
            : <p>Your plan is billed by Shopify, so the last step happens there. Open Shopify and cancel the plan on its page. I’ve noted your reason.</p>
        ) : (
          <>
            <p>{ended.endsAt ? <>Your plan stays on until <b>{day(ended.endsAt)}</b>. You won’t be charged again, and I keep working until that day.</> : <>You won’t be charged again.</>}</p>
            <p>After that I stop new work. Anything already published stays live, and I keep your data for {ended.keptDays} days in case you come back.</p>
            <p className="xr-mut">Changed your mind? You can undo this here or in Plan & billing until the plan ends.</p>
          </>
        )
      )}

      {error && <p role="alert" className="xs-err">{error}</p>}
    </Sheet>
  )
}

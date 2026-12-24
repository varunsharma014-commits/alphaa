"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, ConfirmSheet } from "@/components/workspace/ui"
import { PortalButton } from "./PortalButton"
import type { Banner } from "@/lib/retention/flow"
import { friendlyError } from "@/lib/errors"
import "./retention.css"

// What an owner needs to know about their plan right now, with the one button that fixes it:
// a failed payment (update the card), a pause (start again now), a scheduled cancel (changed my
// mind) and, from day 60 on a monthly plan, the yearly offer. Shown on Plan & billing (`data`
// from the server) and at the top of the Briefing (<PlanNoticesLive/>, which asks
// GET /api/billing/retention; the yearly offer shows there once).

const DATE: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", DATE)
const usd = (n: number) => `$${n.toLocaleString("en-US")}`

async function post(op: string): Promise<{ ok: boolean; error?: string; message?: string }> {
  try {
    const res = await fetch("/api/billing/retention", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op }) })
    const d = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; message?: string } | null
    return res.ok && d?.ok !== false ? { ok: true, message: d?.message } : { ok: false, error: friendlyError(d?.error, "That didn’t go through, and nothing changed. Try again in a minute.") }
  } catch {
    return { ok: false, error: "That didn’t go through, and nothing changed. Try again in a minute." }
  }
}

export function PlanNotices({ data }: { data: Banner }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [hide, setHide] = useState<Record<string, boolean>>({})
  const [asking, setAsking] = useState(false)
  const { dunning, pause, cancel, annual } = data

  async function run(op: string, key: string, said: string) {
    setBusy(key); setError(null)
    const r = await post(op)
    setBusy(null)
    if (!r.ok) return setError(r.error ?? null)
    setHide((h) => ({ ...h, [key]: true }))
    setDone(r.message ?? said)
    setAsking(false)
    router.refresh()
  }

  const showAnnual = !!annual && !hide.annual && !dunning && !pause && !cancel
  if (!dunning && !(pause && !hide.pause) && !(cancel && !hide.cancel) && !showAnnual && !done && !error) return null

  return (
    <div className="xr-notes">
      {dunning && (
        <div className="xr-note bad" role="alert">
          <div><b>Your last payment didn’t go through.</b>{dunning.amount ? `The charge of ${dunning.amount} was declined. ` : ""}Update your card so I can keep working for you.</div>
          <div className="xr-note__a"><PortalButton flow="card" variant="primary">Update the card</PortalButton></div>
        </div>
      )}
      {pause && !hide.pause && (
        <div className="xr-note warn">
          <div>
            <b>{pause.state === "paused" ? `Your plan is paused until ${day(pause.resumesAt)}.` : `Your plan pauses on ${day(pause.startsAt)}.`}</b>
            {pause.state === "paused" ? "I’m not doing new work and nothing is charged. Everything you had is saved." : `I keep working until then, and start again on ${day(pause.resumesAt)}.`}
          </div>
          <div className="xr-note__a"><Button loading={busy === "pause"} onClick={() => void run("resume", "pause", "Your plan is running again. I’m back at work.")}>{pause.state === "paused" ? "Start again now" : "Don’t pause"}</Button></div>
        </div>
      )}
      {cancel && !hide.cancel && (
        <div className="xr-note warn">
          <div><b>{cancel.endsAt ? `Your plan ends on ${day(cancel.endsAt)}.` : "Your plan is set to end."}</b>I keep working until then. After that I stop new work and keep your data for 90 days.</div>
          <div className="xr-note__a"><Button loading={busy === "cancel"} onClick={() => void run("undo", "cancel", "Welcome back. Your plan carries on as before.")}>Changed my mind</Button></div>
        </div>
      )}
      {showAnnual && annual && (
        <div className="xr-note info">
          <div><b>Pay yearly and save {usd(annual.save)} a year.</b>Same plan, two months free: {usd(annual.yearly)} a year ({usd(annual.perMonth)} a month) instead of {usd(annual.monthly)} a month.</div>
          <div className="xr-note__a">
            <Button variant="primary" onClick={() => setAsking(true)}>Switch to yearly</Button>
            <Button variant="secondary" onClick={() => { setHide((h) => ({ ...h, annual: true })); void post("annual_dismiss") }}>Not now</Button>
          </div>
        </div>
      )}
      {done && <div className="xr-note" role="status"><div><b>{done}</b></div></div>}
      {error && <p role="alert" className="xs-err">{error}</p>}
      {annual && (
        <ConfirmSheet
          open={asking}
          onClose={() => setAsking(false)}
          busy={busy === "annual"}
          title="Switch to yearly billing?"
          text={`Your card is charged ${usd(annual.yearly)} today for the year, less the part of this month you haven’t used. Your plan and everything in it stay the same.`}
          confirmLabel="Switch to yearly"
          cancelLabel="Stay monthly"
          onConfirm={() => void run("annual_accept", "annual", "Done. You’re on yearly billing now.")}
        />
      )}
    </div>
  )
}

const EMPTY: Banner = { dunning: null, pause: null, cancel: null, annual: null }

/** The Briefing's copy: asks the server after paint; nothing renders when there is nothing to say. */
export function PlanNoticesLive() {
  const [data, setData] = useState<Banner>(EMPTY)
  const seen = useRef(false)
  useEffect(() => {
    let alive = true
    fetch("/api/billing/retention").then((r) => (r.ok ? r.json() : null)).then((d: Banner | null) => {
      if (!alive || !d) return
      setData(d)
      // The yearly offer shows on the Briefing once; after that it lives on Plan & billing.
      if (d.annual && !seen.current) { seen.current = true; void post("annual_seen") }
    }).catch(() => undefined)
    return () => { alive = false }
  }, [])
  return <PlanNotices data={data} />
}

"use client"

// Decides what /dashboard shows: the first-run screen while the first run is active and not
// dismissed, else the Briefing (with a small "Your first week" entry until that week is reviewed).
// The page passes the first run from the server (`initial`, lib/first-run.ts getFirstRun), so a new
// customer goes straight to the first-run screen with no Briefing in between. After that it reads
// GET /api/workspace/first-run every 3s while work is running; a 404 (endpoint not there) or
// anything that isn't a first run = the normal Briefing, silently.
import { useCallback, useEffect, useRef, useState } from "react"
import type { BriefingData } from "@/lib/workspace/briefing"
import type { Message } from "@/lib/agent/types"
import { isWorking, readFirstRun, weekReady, weekStep, type FirstRun, type FirstRunCtx } from "@/lib/workspace/first-run-view"
import { BriefingView } from "./BriefingView"
import { FirstRunView } from "./FirstRunView"
import { Button, Skeleton } from "./ui"
import "./first-run.css"

const ENDPOINT = "/api/workspace/first-run"
const DISMISSED = "alphaa.firstrun.dismissed"
const REVIEWED = "alphaa.firstrun.reviewed"
const DAY = 86_400_000
const flag = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const setFlag = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch {} }

export function FirstRunGate({ data, notice, ctx, initial, upgraded = false, sample = false }: {
  data: BriefingData
  notice?: Message | null
  ctx: FirstRunCtx
  /** From the server (getFirstRun). `undefined` = not known yet: ask the endpoint after load. */
  initial?: FirstRun | null
  /** Just back from checkout (?upgraded=): hold the Briefing back until the first answer is in. */
  upgraded?: boolean
  /** Dev preview: sample data, no requests. */
  sample?: boolean
}) {
  const [fr, setFr] = useState<FirstRun | null | undefined>(initial)
  const [gone, setGone] = useState(false)      // endpoint missing: stop asking
  const [misses, setMisses] = useState(0)
  const [hidden, setHidden] = useState(false)  // dismissed here (kept even if the POST fails)
  const [reviewed, setReviewed] = useState(false)
  const [reopened, setReopened] = useState(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const load = useCallback(async () => {
    if (sample) return
    const res = await fetch(ENDPOINT, { cache: "no-store" }).catch(() => null)
    if (!alive.current) return
    if (!res) return setMisses((n) => n + 1)
    if (res.status === 404 || res.status === 401 || res.status === 403) { setGone(true); setFr((f) => f ?? null); return }
    if (!res.ok) { setMisses((n) => n + 1); setFr((f) => f ?? null); return }
    const next = readFirstRun(await res.json().catch(() => null))
    if (!alive.current) return
    setMisses(0)
    setFr(next)
  }, [sample])

  const id = fr?.startedAt ?? ""
  useEffect(() => {
    if (!fr) return
    setHidden(flag(DISMISSED) === id && !!id)
    setReviewed(flag(REVIEWED) === id && !!id)
  }, [fr, id])
  useEffect(() => {
    if (initial === undefined) { void load(); return }
    // The server found no first run yet. One can start a moment after this page was built (a
    // comped account's first load, a payment still being confirmed): ask once more, quietly.
    if (sample || initial?.startedAt) return
    const t = window.setTimeout(() => void load(), upgraded ? 2500 : 6000)
    return () => window.clearTimeout(t)
  }, [initial, load, sample, upgraded])

  const dismissed = !!fr && (!!fr.dismissedAt || hidden) && !reopened
  const show = !!fr && ((fr.active && !dismissed) || reopened)
  const working = !!fr && isWorking(fr)
  const week = fr ? weekStep(fr) : null
  const recent = !!fr && (!fr.startedAt || Date.now() - Date.parse(fr.startedAt) < 14 * DAY)
  // Reviewed = they opened it from here, or the week's plan has nothing left waiting for an OK.
  const planSettled = !!data.plan && !data.plan.running && data.plan.needsOk === 0 && data.plan.items.length > 0
  const entry = !!fr && !show && recent && !reviewed && !planSettled && !!week && (working ? week.status !== "skipped" : week.status === "done")

  // Live: every 3s on the screen, slower when only the Briefing entry is waiting. Paused in a hidden tab.
  useEffect(() => {
    if (sample || gone || !fr || !working || !(show || entry)) return
    const t = window.setInterval(() => { if (!document.hidden) void load() }, show ? 3000 : 10_000)
    return () => window.clearInterval(t)
  }, [sample, gone, fr, working, show, entry, load])

  // Switching between the screen and the Briefing starts at the top (the stage scrolls, not the window).
  const top = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    top.current?.scrollIntoView({ block: "start" })
  }, [show])
  const anchor = <div ref={top} className="xf-top" aria-hidden="true" />

  function dismiss() {
    setReopened(false)
    setHidden(true)
    setFlag(DISMISSED, id || "1")
    if (!sample) void fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "dismiss" }) }).catch(() => null)
  }
  function review() {
    setReviewed(true)
    setFlag(REVIEWED, id || "1")
    const href = week?.href
    if (show) dismiss()
    if (href && href !== "#") { window.location.assign(href); return }
    // No link from the server: the week sits on the Briefing ("Going out soon" / this week's plan).
    window.setTimeout(() => document.getElementById("this-week")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60)
  }

  if (show && fr) return <>{anchor}<FirstRunView fr={fr} ctx={ctx} stale={misses >= 3} onDismiss={dismiss} onReview={review} onChanged={setFr} onRefresh={() => void load()} /></>
  if (fr === undefined && upgraded) {
    return (
      <div className="xf-wait" aria-busy="true" aria-label="Getting your account ready">
        <Skeleton kind="card" lines={2} />
        <Skeleton kind="row" rows={4} />
      </div>
    )
  }
  const lead = entry && fr ? (
    <section className="ax-card xf-entry" aria-label="Your first week">
      <span className="ax-orb" aria-hidden="true" />
      <div className="xf-entry__b">
        <b>Your first week</b>
        <span>{weekReady(fr) ? (week?.detail ?? "It’s ready for you to review.") : "I’m building it now. It lands here the moment it’s done."}</span>
      </div>
      <div className="xf-entry__a">
        {weekReady(fr)
          ? <Button variant="primary" onClick={review}>Review your first week</Button>
          : <Button onClick={() => { setFlag(DISMISSED, null); setHidden(false); setReopened(true) }}>See my progress</Button>}
      </div>
    </section>
  ) : null
  return <>{anchor}<BriefingView data={data} notice={notice} lead={lead} /></>
}

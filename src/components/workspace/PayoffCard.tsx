"use client"

// "Each connection pays off immediately", outside the chat: the first result of a connection the
// owner just made (lib/agent/payoff.ts), read from GET /api/agent/setup?payoff=<keys> and polled
// while the work is still running. Used by the first-run screen, the website settings page (after
// WordPress says hello or the custom script is found) and Email & Flows. Real results only: a
// connection with no result yet shows nothing.
import { useEffect, useState } from "react"
import { askAlphaa } from "@/lib/workspace/events"
import { cleanPayoffKeys } from "@/lib/workspace/from"
import { Button, Glyph, Spinner } from "./ui"
import "./payoff.css"

export { cleanPayoffKeys }

export type PayoffView = {
  key: string
  status: "running" | "done" | "failed"
  at: string
  title: string
  lines: string[]
  items?: { name: string; detail?: string }[]
  act?: { label: string; href?: string; topic?: string }
}

/** The connection the owner just came back from (?connected=…&payoff=…), read once on load. */
export function useReturnedPayoff(): { keys: string[]; error: string | null } {
  const [got, setGot] = useState<{ keys: string[]; error: string | null }>({ keys: [], error: null })
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setGot({ keys: cleanPayoffKeys(q.get("payoff")), error: q.get("connect_error")?.slice(0, 200) || null })
  }, [])
  return got
}

const EVERY_MS = 3000
const MAX_TRIES = 45

/** Polls the results for `keys` until none is running (about two minutes at most). */
export function usePayoffs(keys: string[], sample?: PayoffView[]): PayoffView[] {
  const [list, setList] = useState<PayoffView[]>(sample ?? [])
  const want = keys.join(",")
  useEffect(() => {
    if (sample || !want) return
    let stop = false, tries = 0, timer = 0
    const tick = async () => {
      const r = (await fetch(`/api/agent/setup?payoff=${want}`, { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null)) as { payoffs?: PayoffView[]; running?: boolean } | null
      if (stop) return
      if (r?.payoffs) setList(r.payoffs)
      // Not there yet (the work is just starting) or still running: ask again.
      const waiting = !r || r.running || (r.payoffs?.length ?? 0) < want.split(",").length
      if (waiting && ++tries < MAX_TRIES) timer = window.setTimeout(() => void tick(), EVERY_MS)
    }
    timer = window.setTimeout(() => void tick(), 600)
    return () => { stop = true; window.clearTimeout(timer) }
  }, [want, sample])
  return list
}

export function PayoffCard({ keys, sample, className = "" }: { keys: string[]; /** Dev preview only. */ sample?: PayoffView[]; className?: string }) {
  const list = usePayoffs(keys, sample)
  if (!list.length) return null
  return (
    <>
      {list.map((p) => (
        <section key={p.key} className={`ax-card xp-pay ${p.status} ${className}`.trim()} aria-label="What I just did" aria-live="polite" aria-busy={p.status === "running"}>
          <span className="xp-pay__ic" aria-hidden="true">{p.status === "running" ? <Spinner size={16} /> : <Glyph name="check" size={15} stroke={2.4} />}</span>
          <div className="xp-pay__b">
            <span className="ax-eb">{p.status === "running" ? "Working on it now" : "Just connected"}</span>
            <b>{p.title}</b>
            {p.lines.map((l) => <p key={l}>{l}</p>)}
            {!!p.items?.length && (
              <ul className="xp-pay__items">
                {p.items.map((i) => <li key={i.name}><b>{i.name}</b>{i.detail && <span>{i.detail}</span>}</li>)}
              </ul>
            )}
            {p.act && p.status !== "running" && (
              <div className="xp-pay__a">
                {p.act.href
                  ? <Button variant="primary" size="sm" href={p.act.href}>{p.act.label}</Button>
                  : <Button variant="primary" size="sm" onClick={() => (p.act?.topic === "week" ? askAlphaa({ say: "Run my marketing for this week" }) : askAlphaa({ topic: p.act?.topic, label: p.act?.label }))}>{p.act.label}</Button>}
              </div>
            )}
          </div>
        </section>
      ))}
    </>
  )
}

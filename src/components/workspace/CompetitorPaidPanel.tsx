"use client"

// Research → Competitors: what the top competitors pay for (lib/competitor-intel.ts, refreshed
// monthly; "Look again" at most once a day). Google searches they bid on (DataForSEO Labs) and,
// when ScrapeCreators is on, their Facebook, Instagram and LinkedIn ads as facts + my one-line
// read of the angle. Their own images, video and copy are never shown.
import { friendlyError } from "@/lib/errors"
import { useState } from "react"
import type { IntelView } from "@/lib/workspace/research"
import { toast } from "@/lib/workspace/events"
import { Button, Pill, SectionHeader } from "./ui"

const n = (x: number) => x.toLocaleString("en-US")
const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })

export function CompetitorPaidPanel({ intel }: { intel: IntelView }) {
  const [busy, setBusy] = useState(false)
  const [running, setRunning] = useState(intel.running)
  const [canLook, setCanLook] = useState(intel.canLook)

  async function look() {
    setBusy(true)
    const r = await fetch("/api/workspace/competitor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "intel" }) }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as { started?: boolean; running?: boolean; error?: string } | null
    setBusy(false)
    if (!r?.ok) return toast(friendlyError(d?.error, "That didn’t work. Nothing changed. Try again in a minute."))
    setCanLook(false)
    if (d?.running) { setRunning(true); toast("I’m checking now. It’ll be here in a few minutes.") } else toast("Today’s check is already done. I’ll look again tomorrow.")
  }

  const kws = intel.keywords
  const social = intel.social
  const sub = running ? "I’m checking now. Give me a few minutes." : intel.at ? `Checked ${when(intel.at)}. I look again every month, so you always know what they’re buying.` : "My first check is coming up. After that I look every month."
  const lookBtn = canLook && !running ? <Button size="sm" loading={busy} onClick={() => void look()}>Look again</Button> : undefined

  return (
    <section className="xr-paid" aria-label="What your competitors pay for">
      <SectionHeader title="Google searches they pay for" sub={sub} end={lookBtn} />
      {kws.length ? (
        <div className="ax-g2 x3-flat">
          {kws.map((k) => (
            <article key={k.host} className="ax-card x3-pad">
              <div className="x3-row"><b>{k.competitor}</b><Pill tone={k.total ? "warn" : "idle"}>{k.total ? `Bids on ${n(k.total)} Google search${k.total === 1 ? "" : "es"}` : "No Google ads right now"}</Pill></div>
              {k.estSpend != null && <p className="ax-t11">About ${n(k.estSpend)} a month on these clicks (DataForSEO’s estimate).</p>}
              {k.keywords.length > 0 && (
                <div className="xr-paid__scroll">
                  <table className="xr-paid__t">
                    <thead><tr><th>Search</th><th>A month</th><th>Per click</th></tr></thead>
                    <tbody>{k.keywords.slice(0, 10).map((w) => <tr key={w.keyword}><td>{w.keyword}</td><td>{w.volume != null ? n(w.volume) : "?"}</td><td>{w.cpc != null ? `$${w.cpc.toFixed(2)}` : "?"}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="ax-note">{running ? "Their paid searches land here when I’m done." : "This fills in with my next monthly check. Want it today? Tap Look again."}</p>
      )}

      {social && (
        <>
          <SectionHeader title="Their Facebook, Instagram and LinkedIn ads" sub="Straight from the public ad libraries. An ad running 30 days or more is probably working for them." />
          {social.length ? (
            <div className="ax-g2 x3-flat">
              {social.slice(0, 8).map((a) => (
                <article key={a.id} className="ax-card x3-pad">
                  <div className="x3-row"><b>{a.competitor}</b>{a.daysRunning != null && <Pill tone={a.working ? "ok" : "idle"}>{a.working ? `${a.daysRunning} days · probably working` : `Running ${a.daysRunning} days`}</Pill>}</div>
                  <p className="ax-t11">{a.platform === "linkedin" ? "LinkedIn" : a.where.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(", ")} · {a.format === "other" ? "ad" : `${a.format} ad`}{a.since ? ` · since ${when(a.since)}` : ""}</p>
                  {a.angle && <p className="ax-p x3-ink"><b>Their angle: </b>{a.angle}</p>}
                  <Button size="sm" href={a.url} external>See it in the Ad Library</Button>
                </article>
              ))}
            </div>
          ) : <p className="ax-note">{intel.at ? "None running right now, so the space is open for you." : "These come with my next monthly check."}</p>}
        </>
      )}
    </section>
  )
}

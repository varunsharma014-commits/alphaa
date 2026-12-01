"use client"

// Proof of value on the workspace pages (lib/workspace/proof.ts, lib/proof): milestone cards with a
// share link, the day-90 card, last month's recap, the "Since you joined" strip (Briefing), and the
// full versions with the hours line (Reports). Every number comes from the server; nothing is
// computed or guessed here. Dismissing a card is remembered in this browser only.
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import type { ProofBrief, ProofReport, SinceView } from "@/lib/workspace/proof"
import type { Recap } from "@/lib/proof/recap-rules"
import type { Day90 } from "@/lib/proof/day90-rules"
import type { SinceRow } from "@/lib/proof/rules"
import type { MilestoneCard } from "@/lib/wins"
import { toast } from "@/lib/workspace/events"
import { Button, Glyph, List, ListRow, Pill, RowIcon, SectionHeader, StatRow, StatTile, TextInput, type Delta } from "./ui"
import "./proof.css"

const HIDE_KEY = "alphaa.proof.hidden"
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

function useHidden(): [Set<string>, (id: string) => void] {
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  useEffect(() => { try { setHidden(new Set(JSON.parse(localStorage.getItem(HIDE_KEY) ?? "[]") as string[])) } catch {} }, [])
  const hide = (id: string) => setHidden((cur) => {
    const next = new Set(cur).add(id)
    try { localStorage.setItem(HIDE_KEY, JSON.stringify([...next].slice(-60))) } catch {}
    return next
  })
  return [hidden, hide]
}

async function copyLink(url: string) {
  try { await navigator.clipboard.writeText(url); toast("Link copied. Paste it anywhere to share.") } catch { window.open(url, "_blank", "noopener") }
}

function Milestone({ m, onHide }: { m: MilestoneCard; onHide?: () => void }) {
  return (
    <section className="ax-card xpf-ms" aria-label="A milestone">
      <span className="xpf-ms__ic" aria-hidden="true">★</span>
      <div className="xpf-ms__b">
        <span className="ax-eb">Milestone</span>
        <p className="xpf-ms__t">{m.title}</p>
        {m.text && <p className="xpf-ms__s">{m.text}</p>}
      </div>
      <div className="xpf-ms__a">
        {onHide && <Button size="sm" onClick={onHide}>Hide</Button>}
        <Button size="sm" href={m.shareUrl} external>See the card</Button>
        <Button size="sm" variant="primary" onClick={() => void copyLink(m.shareUrl)}>Copy share link</Button>
      </div>
    </section>
  )
}

const deltaOf = (r: SinceRow): Delta | null => (r.change == null ? null : r.change === "same" ? { text: "No change", dir: "flat" } : { text: r.change === "better" ? "Better" : "Lower", dir: r.change === "better" ? "up" : "down" })
const hintOf = (r: SinceRow) => (r.before == null ? r.beforeNote : `${r.beforeNote}: ${r.before}`)

/** Briefing: 3-4 real before → now numbers, once the account is two weeks old. */
export function SinceStrip({ since }: { since?: SinceView | null }) {
  if (!since || since.rows.length < 2) return null
  return (
    <>
      <SectionHeader title="Since you joined" sub={`I started on ${day(since.startedAt)}. These are measured, not estimated.`} end={<Button size="sm" href="/dashboard/reports#since">See every number</Button>} />
      <StatRow>
        {since.rows.map((r) => <StatTile key={r.key} label={r.label} value={r.now} delta={deltaOf(r)} hint={hintOf(r)} />)}
      </StatRow>
    </>
  )
}

function RecapLines({ recap, max }: { recap: Recap; max?: number }) {
  const lines = max ? recap.lines.slice(0, max) : recap.lines
  if (!lines.length) return null
  return (
    <StatRow>
      {lines.map((l) => (
        <StatTile key={l.key} soft label={l.label} value={l.value} hint={[l.vsPrev, l.vsBase].filter(Boolean).join(" · ") || undefined} />
      ))}
    </StatRow>
  )
}

function RecapCard({ recap, onHide }: { recap: Recap; onHide: () => void }) {
  return (
    <section className="ax-card xpf-card" aria-label={`Your ${recap.month}`}>
      <div className="xpf-card__top">
        <div>
          <span className="ax-eb">{recap.quiet ? "A quiet month" : "Last month"}</span>
          <p className="xpf-card__t">Your {recap.month}</p>
          <p className="xpf-card__s">{recap.summary}</p>
        </div>
        <div className="xpf-card__a">
          <Button size="sm" onClick={onHide}>Hide</Button>
          <Button size="sm" variant="primary" href="/dashboard/reports#recap">See the full recap</Button>
        </div>
      </div>
      <RecapLines recap={recap} max={4} />
      {recap.hours.line && <p className="xpf-note"><b>{recap.hours.line}.</b> {recap.hours.valueLine}</p>}
    </section>
  )
}

function Day90Body({ r }: { r: Day90 }) {
  return (
    <>
      <p className="xpf-card__s">{r.line}</p>
      {r.guarantee && <p className={`xpf-g${r.guarantee.credited ? " ok" : ""}`}>{r.guarantee.text}</p>}
    </>
  )
}

function Day90Card({ report, onHide }: { report: Day90; onHide: () => void }) {
  const rows = report.rows.filter((x) => x.before != null && x.now != null).slice(0, 4)
  return (
    <section className="ax-card xpf-card" aria-label="Your first 90 days">
      <div className="xpf-card__top">
        <div>
          <span className="ax-eb">90 days in</span>
          <p className="xpf-card__t">{report.guarantee?.credited ? "Your first 90 days, and your next month is free" : "Your first 90 days"}</p>
          <Day90Body r={report} />
        </div>
        <div className="xpf-card__a">
          <Button size="sm" onClick={onHide}>Hide</Button>
          <Button size="sm" variant="primary" href="/dashboard/reports#day90">See the report</Button>
        </div>
      </div>
      {rows.length > 0 && <StatRow>{rows.map((x) => <StatTile key={x.key} soft label={x.label} value={x.now} delta={deltaOf(x)} hint={hintOf(x)} />)}</StatRow>}
    </section>
  )
}

/** Briefing, right under the greeting: fresh milestones, the day-90 card, last month's recap. */
export function ProofTop({ proof }: { proof?: ProofBrief | null }) {
  const [hidden, hide] = useHidden()
  if (!proof) return null
  const ms = proof.milestones.filter((m) => !hidden.has(m.id))
  const d90 = proof.day90 && !hidden.has(`day90:${proof.day90.at}`) ? proof.day90 : null
  const recap = proof.recap && !hidden.has(`recap:${proof.recap.key}`) ? proof.recap : null
  if (!ms.length && !d90 && !recap) return null
  return (
    <div className="xpf-top">
      {ms.map((m) => <Milestone key={m.id} m={m} onHide={() => hide(m.id)} />)}
      {d90 && <Day90Card report={d90} onHide={() => hide(`day90:${d90.at}`)} />}
      {recap && <RecapCard recap={recap} onHide={() => hide(`recap:${recap.key}`)} />}
    </div>
  )
}

function RateEditor({ rate }: { rate: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [v, setV] = useState(String(rate))
  const [busy, setBusy] = useState(false)
  async function save() {
    const n = Math.round(Number(v))
    if (!Number.isFinite(n) || n < 10 || n > 500) return toast("Type a rate between $10 and $500 an hour.")
    setBusy(true)
    const res = await fetch("/api/agent/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hourlyRate: n }) }).catch(() => null)
    setBusy(false)
    if (!res?.ok) return toast("That didn’t save. Nothing changed. Try again.")
    setOpen(false)
    toast("Saved. I’ll use that rate from now on.")
    router.refresh()
  }
  if (!open) return <button type="button" className="xpf-linkbtn" onClick={() => setOpen(true)}>Change the rate</button>
  return (
    <span className="xpf-rate">
      <TextInput aria-label="Dollars an hour" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} style={{ width: 96 }} />
      <Button size="sm" variant="primary" loading={busy} onClick={() => void save()}>Save</Button>
      <Button size="sm" onClick={() => setOpen(false)}>Cancel</Button>
    </span>
  )
}

/** Reports: everything in full. */
export function ProofReportView({ data }: { data: ProofReport }) {
  const { since, hours, recap, day90, milestones } = data
  if (!since && !hours.line && !recap && !day90 && !milestones.length) return null
  return (
    <div className="xpf-report">
      {since && (
        <>
          <SectionHeader id="since" first title="Since you joined" sub={`I started on ${day(since.startedAt)}. Each number is measured. Where I couldn’t measure something at the start, I say so.`} />
          <StatRow>
            {since.rows.map((r) => <StatTile key={r.key} label={r.label} value={r.now} empty="Not measured yet" delta={deltaOf(r)} hint={hintOf(r)} />)}
          </StatRow>
        </>
      )}

      {hours.line && (
        <>
          <SectionHeader id="hours" first={!since} title="The work, in hours" sub="My estimate of the time these jobs take a person. It’s not a claim about your revenue." />
          <section className="ax-card xpf-card">
            <p className="xpf-card__t">{hours.line}</p>
            <p className="xpf-card__s">{hours.jobs.map((j) => j.label).join(" · ")}</p>
            {hours.valueLine && <p className="xpf-note">{hours.valueLine} The ${hours.rate} an hour is an assumption. <RateEditor rate={hours.rate} /></p>}
          </section>
        </>
      )}

      {day90 && (
        <>
          <SectionHeader id="day90" title="Your first 90 days" sub={`Made on ${day(day90.at)}.`} end={day90.guarantee?.credited ? <Pill tone="ok" dot>Next month free</Pill> : undefined} />
          <section className="ax-card xpf-card">
            <Day90Body r={day90} />
            {day90.rows.length > 0 && <StatRow>{day90.rows.map((x) => <StatTile key={x.key} soft label={x.label} value={x.now} empty="Not measured" delta={deltaOf(x)} hint={hintOf(x)} />)}</StatRow>}
            {day90.engines.length > 0 && <p className="xpf-note">By AI, start to now: {day90.engines.map((e) => `${e.name} ${e.before ?? "not measured"} to ${e.now ?? "not measured"}`).join(" · ")}</p>}
            {day90.next.length > 0 && <ul className="xpf-next">{day90.next.map((n) => <li key={n}>{n}</li>)}</ul>}
          </section>
        </>
      )}

      {recap && (
        <>
          <SectionHeader id="recap" title={`Your ${recap.month}`} sub={recap.summary} />
          <section className="ax-card xpf-card">
            <RecapLines recap={recap} />
            {recap.hours.jobs.length > 0 && <p className="xpf-note"><b>What I did:</b> {recap.hours.jobs.map((j) => j.label).join(" · ")}.{recap.hours.line ? ` ${recap.hours.line}.` : ""}</p>}
            {recap.next.length > 0 && (
              <>
                <p className="xpf-sub">{recap.changing ? "What I’m changing" : "What’s next"}</p>
                <ul className="xpf-next">{recap.next.map((n) => <li key={n}>{n}</li>)}</ul>
              </>
            )}
          </section>
        </>
      )}

      {milestones.length > 0 && (
        <>
          <SectionHeader id="milestones" title="Milestones" sub="Each one comes with a card you can share. It shows only your own numbers." />
          <List card label="Milestones">
            {milestones.map((m) => (
              <ListRow key={m.id} lead={<RowIcon><Glyph name="trend" size={18} /></RowIcon>} title={m.title} meta={`${day(m.at)}${m.text ? ` · ${m.text}` : ""}`} wrapEnd end={<Button size="sm" onClick={() => void copyLink(m.shareUrl)}>Copy share link</Button>} />
            ))}
          </List>
        </>
      )}
    </div>
  )
}

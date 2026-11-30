"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import type { TrendingData, TrendRow, WorkingCard } from "@/lib/workspace/research"
import { toast } from "@/lib/workspace/events"
import { Button, EmptyState, FilterPills, Glyph, List, ListRow, Pill, SectionHeader, When } from "./ui"

// Research → Ideas, top: "Trending in your niche". Videos and posts catching on (YouTube by views
// a day, Instagram from Google's results), Google searches rising, forum threads people reply to,
// and what's timely this week. Every row says why with the real numbers and links to its source;
// "Make my version" writes an original post (ReadySheet). Refreshed weekly; "Look again" once a day.
type Filter = "all" | "videos" | "searches" | "forums" | "web"

export function TrendingPanel({ data, nicheOn, renderCard, onMake }: {
  data: TrendingData
  nicheOn: boolean
  renderCard: (w: WorkingCard) => ReactNode
  onMake: (t: TrendRow) => void
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>("all")
  const [busy, setBusy] = useState(data.running)
  const timer = useRef<number | null>(null)
  const count = data.videos.length + data.searches.length + data.forums.length + data.web.length

  // While a look runs, check every 15 s; reload the page data when it finishes.
  useEffect(() => {
    if (!busy) return
    const tick = async () => {
      const r = await fetch("/api/workspace/trending").then((x) => x.json()).catch(() => null) as { running?: boolean; failed?: boolean } | null
      if (r && !r.running) {
        setBusy(false)
        if (r.failed) toast("I couldn’t finish that look. I’ll try again in my next check.")
        router.refresh()
        return
      }
      timer.current = window.setTimeout(() => void tick(), 15_000)
    }
    timer.current = window.setTimeout(() => void tick(), 15_000)
    return () => { if (timer.current) window.clearTimeout(timer.current) }
  }, [busy, router])

  async function lookAgain() {
    setBusy(true)
    const res = await fetch("/api/workspace/trending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "refresh" }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { running?: boolean; message?: string; error?: string } | null
    if (!res?.ok) { setBusy(false); return toast(friendlyError(d?.error, "That didn’t work. Try again in a minute.")) }
    if (d?.message) toast(d.message)
    if (!d?.running) setBusy(false)
  }

  const opts = [
    { value: "all" as const, label: "All", count },
    ...(data.videos.length ? [{ value: "videos" as const, label: "Videos & posts", count: data.videos.length }] : []),
    ...(data.searches.length ? [{ value: "searches" as const, label: "Rising searches", count: data.searches.length }] : []),
    ...(data.forums.length ? [{ value: "forums" as const, label: "Forums", count: data.forums.length }] : []),
    ...(data.web.length ? [{ value: "web" as const, label: "This week", count: data.web.length }] : []),
  ]
  const show = (f: Exclude<Filter, "all">) => filter === "all" || filter === f
  const from = data.sources.length ? `From ${joinWords(data.sources)}.` : ""
  const sub = data.term
    ? `What’s catching on for “${data.term}”${data.where ? ` in ${data.where}` : ""}. ${from} Each one links to its source.`
    : `What’s catching on in your niche right now. ${from} Each one links to its source.`

  const row = (t: TrendRow, icon: "trend" | "chat" | "clock") => (
    <ListRow
      key={t.id}
      lead={<span className="xr-ic"><Glyph name={icon} size={16} /></span>}
      title={t.kind === "search" ? `“${t.title}”` : t.title}
      meta={<>{t.pill && <span className="ax-proof">{t.pill}</span>}<span>{t.meta}</span>{t.angle && <span className="xr-why"><b className="xr-ink">My version: </b>{t.angle}</span>}</>}
      end={<span className="xr-trend__end"><a className="ax-src" href={t.url} target="_blank" rel="noopener noreferrer" aria-label={`${t.title} on ${t.srcLabel} (opens the source)`}>{t.srcLabel} ↗</a><Button size="sm" onClick={() => onMake(t)}>Make my version</Button></span>}
      wrapEnd
    />
  )

  return (
    <section aria-label="Trending in your niche" className="xr-trending">
      <SectionHeader
        first
        id="trending"
        title={<span className="xr-trend__t">Trending in your niche{count > 0 && <Pill tone="info">{count} this week</Pill>}</span>}
        sub={count ? sub : undefined}
        end={nicheOn && count > 0 ? <>{data.at && <span className="ax-t11">Updated <When at={data.at} mode="ago" fallback="recently" /></span>}<Button size="sm" loading={busy} onClick={() => void lookAgain()}>{busy ? "Looking" : "Look again"}</Button></> : null}
      />
      {count === 0 ? (
        <EmptyState
          icon={<Glyph name="trend" size={22} />}
          title={busy ? "I’m looking at what’s trending now" : nicheOn ? "I haven’t looked at what’s trending yet" : "Trend research starts soon"}
          text={busy ? "This takes a few minutes. This page updates when I’m done." : nicheOn ? "Every week I check YouTube, Google searches, forums and the news for your niche, and show what’s catching on with a link to each one." : "Everything else on this page is already running. I’ll show what’s catching on in your niche here as soon as it opens."}
          bullets={nicheOn && !busy ? ["Videos getting more views a day than usual", "Google searches rising in your area", "Forum threads your customers are replying to"] : undefined}
          actions={nicheOn && !busy ? <Button variant="primary" onClick={() => void lookAgain()}>Look now</Button> : null}
        />
      ) : (
        <>
          {opts.length > 2 && <FilterPills<Filter> label="Show trends from" value={filter} onChange={setFilter} options={opts} scroll />}
          {show("videos") && data.videos.length > 0 && (
            <>
              <h3 className="xr-trend__h">Videos and posts catching on</h3>
              <div className="ax-g2 xr-working">{data.videos.map(renderCard)}</div>
            </>
          )}
          {show("searches") && data.searches.length > 0 && (
            <>
              <h3 className="xr-trend__h">Rising on Google</h3>
              <List card label="Rising Google searches">{data.searches.map((t) => row(t, "trend"))}</List>
            </>
          )}
          {show("forums") && data.forums.length > 0 && (
            <>
              <h3 className="xr-trend__h">What people are asking in forums</h3>
              <List card label="Forum threads">{data.forums.map((t) => row(t, "chat"))}</List>
            </>
          )}
          {show("web") && data.web.length > 0 && (
            <>
              <h3 className="xr-trend__h">Timely this week</h3>
              <List card label="Timely this week">{data.web.map((t) => row(t, "clock"))}</List>
            </>
          )}
        </>
      )}
      {data.instagramLine && <p className="ax-note">{data.instagramLine}</p>}
    </section>
  )
}

function joinWords(xs: string[]): string {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`
}

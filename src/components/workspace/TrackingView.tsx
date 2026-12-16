"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useState, type ReactNode } from "react"
import type { Conn, SiteHealth, TrackingData } from "@/lib/workspace/tracking"
import type { Upkeep } from "@/lib/seo/upkeep"
import type { SiteVitals as VitalsData } from "@/lib/seo/site-vitals"
import { askAlphaa, toast } from "@/lib/workspace/events"
import { SendSteps } from "./NeedConnection"
import { useRouter } from "next/navigation"
import { ActButton, Button, ChannelMark, ConnectionRow, EmptyState, Glyph, IssueList, List, ListRow, PageHeader, Pill, SectionHeader, StaleBadge, StatRow, StatTile, StatusDot, Tabs, When, useInspector, type ConnState } from "./ui"
import { SiteUpkeep } from "./SiteUpkeep"
import { SiteVitals } from "./SiteVitals"
import "./p3.css"

// Tracking & Setup, two tabs. Connections (owner decision 2026-11-29, one card at a time, never a
// wall of cards): ONE "Next step" card on top (the most valuable missing connection for what they
// have already done, with its payoff, "Skip for now" shows the next one), "Connected" as a compact
// row of chips, and everything else folded under "When you're ready" (one line each + Connect).
// Live activity shows only once something has arrived.
// Site health: the weekly website check (problems grouped once with their pages), links to fix,
// pages losing Google traffic, speed for real visitors and structured data. /dashboard/audit and
// /dashboard/speed redirect here (?tab=health).

type Tab = "conn" | "health"
const HEALTH_HASHES = ["#health", "#vitals", "#structured-data", "#links", "#refresh"]

function logoFor(key: string): ReactNode {
  if (key === "gbp" || key === "gsc" || key === "gads") return <ChannelMark channel="google" size={18} />
  if (key === "meta" || key === "social") return <ChannelMark channel="facebook" size={18} />
  if (key === "site") return <span className="x3-connlogo"><Glyph name="globe" size={18} /></span>
  if (key === "leads") return <span className="x3-connlogo"><Glyph name="link" size={18} /></span>
  if (key === "email") return <ChannelMark channel="email" size={18} />
  if (key === "ga") return <span className="x3-connlogo"><Glyph name="spark" size={18} /></span>
  return <span className="x3-connlogo"><Glyph name="check" size={18} /></span>
}

export function TrackingView({ data, health, upkeep, vitals, initialTab }: { data: TrackingData; health?: SiteHealth | null; upkeep?: Upkeep | null; vitals?: VitalsData | null; initialTab?: string | null }) {
  const { node, open } = useInspector()
  const [tab, setTabState] = useState<Tab>(initialTab === "health" ? "health" : "conn")
  const [checking, setChecking] = useState(false)
  const setTab = (k: Tab) => {
    setTabState(k)
    try {
      const url = new URL(window.location.href)
      if (k === "conn") url.searchParams.delete("tab")
      else url.searchParams.set("tab", "health")
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
    } catch { /* URL sync is a convenience */ }
  }
  // Old links (#vitals, #links…) open Site health and scroll to the section.
  useEffect(() => {
    const h = window.location.hash
    if (!HEALTH_HASHES.includes(h)) return
    setTabState("health")
    window.setTimeout(() => document.querySelector(h)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120)
  }, [])

  const router = useRouter()
  const [skipBusy, setSkipBusy] = useState(false)
  const next = data.next ? data.conns.find((c) => c.key === data.next!.key) ?? null : null
  const ok = data.conns.filter((c) => c.state === "ok" && !c.warn && c.key !== next?.key)
  const later = data.conns.filter((c) => !ok.includes(c) && c.key !== next?.key)

  async function skip(key: string | null) {
    setSkipBusy(true)
    const res = await fetch("/api/workspace/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(key ? { op: "skip", key } : { op: "unskip" }) }).catch(() => null)
    setSkipBusy(false)
    if (!res?.ok) return toast("That didn’t save. Try again.")
    router.refresh()
  }

  async function checkSite() {
    setChecking(true)
    const res = await fetch("/api/crawl", { method: "POST" }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setChecking(false)
    if (!res?.ok) return toast(friendlyError(d?.error, "The site check didn’t finish. Try again in a minute."))
    toast("Site checked")
    window.location.reload()
  }

  const details = (c: Conn) => open({ eb: "Tracking & Setup", title: c.name, rows: [{ k: "Status", v: c.state === "ok" ? "Working." : c.state === "optional" ? "Optional. Connect it if you use it." : c.warn ?? "Ready to connect." }, { k: "What it does", v: c.detail, box: true }, { k: "Right now", v: c.sum }, ...(c.key === "leads" && data.health.length ? [{ k: "Each check", v: data.health.map((h) => `${h.ok ? "✓" : "•"} ${h.name}: ${h.status}${h.detail ? ` (${h.detail})` : ""}`).join("\n") }] : [])], cta: c.act ? { ...c.act, primary: true } : null })

  const healthStats = health && health.at ? (
    <StatRow>
      <StatTile label="Pages checked" value={health.pages != null ? String(health.pages) : null} />
      <StatTile label="Fix first" value={String(health.serious)} hint={health.serious ? "Start with these" : "All clear"} />
      <StatTile label="Smaller problems" value={String(health.smaller)} />
      <StatTile label="Speed on phones" value={vitals?.cwv ? speedWord(vitals) : null} hint={vitals?.cwv ? "Real visitors, homepage" : undefined} empty={vitals?.keyMissing ? "Starts soon" : "Waiting on Google"} onClick={() => document.getElementById("vitals")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
    </StatRow>
  ) : null

  return (
    <>
      <PageHeader
        title="Tracking & Setup"
        sub="Each connection lets me do more of the work for you, and the results land in your Briefing. Site health is my weekly check of your website."
        pill={<Pill tone={data.needs ? "warn" : "ok"} dot>{data.needs ? `${data.needs} ready to go once connected` : ok.length ? `${ok.length} connected` : "Ready when you are"}</Pill>}
        tabs={<Tabs<Tab> label="Tracking sections" value={tab} onChange={setTab} tabs={[{ key: "conn", label: "Connections", count: data.needs || undefined }, { key: "health", label: "Site health" }]} />}
      />

      {tab === "conn" && (
        <div className="x3-col x3-top">
          {next && data.next ? (
            <section className={`ax-card x3-next${data.next.waiting ? " wait" : ""}`} aria-label="Next step">
              <span className="x3-next__ic" aria-hidden="true">{logoFor(next.key)}</span>
              <div className="x3-next__b">
                <span className="ax-eb">Next step</span>
                {data.next.waiting > 0 && <Pill tone="warn" dot>{data.next.waiting === 1 ? "1 approved item ready to go" : `${data.next.waiting} approved items ready to go`}</Pill>}
                <b>{next.name}</b>
                <p>{next.warn ? `${next.warn}. ` : ""}{next.sum}</p>
                {data.next.payoff && <p className="x3-next__p">{data.next.payoff}</p>}
                {data.next.waiting > 0 && <p>Once it’s connected, {data.next.waiting === 1 ? "it goes" : "they go"} out as planned.</p>}
                {!data.canConnect && <p className="x3-next__p">Your account owner connects this one.</p>}
                {data.canConnect && data.next.handoff && <SendSteps step={data.next.handoff} label={data.next.handoff === "site" ? "Prefer your web person to do it? Send them the steps" : undefined} />}
              </div>
              <div className="x3-next__a">
                {data.canConnect && next.act && <ActButton act={{ ...next.act, primary: true }} />}
                {data.canConnect && !data.next.waiting && <Button loading={skipBusy} onClick={() => void skip(next.key)}>Skip for now</Button>}
                <Button variant="undo" onClick={() => details(next)} ariaLabel={`Details about ${next.name}`}>Details</Button>
              </div>
            </section>
          ) : (
            <section className="ax-card x3-next done" aria-label="Next step">
              <span className="x3-next__ic" aria-hidden="true"><Glyph name="check" size={18} stroke={2.4} /></span>
              <div className="x3-next__b">
                <b>You’re all set for now</b>
                <p>I have what I need to keep working. If something new would help, I’ll ask right beside the work it unlocks.</p>
              </div>
              {data.skipped.length > 0 && data.canConnect && <div className="x3-next__a"><Button loading={skipBusy} onClick={() => void skip(null)}>Show what I skipped</Button></div>}
            </section>
          )}

          <section>
            <SectionHeader title={ok.length ? `Connected (${ok.length})` : "Your connections"} sub={ok.length ? "I check each one myself and tell you the moment one needs you." : undefined} />
            {ok.length ? (
              <div className="x3-chips" role="list" aria-label="Connected">
                {ok.map((c) => (
                  <button key={c.key} type="button" role="listitem" className="x3-chip" onClick={() => details(c)} aria-label={`${c.name}, connected. Details`}>
                    <span className="x3-chip__l" aria-hidden="true">{logoFor(c.key)}</span>
                    <span className="x3-chip__n">{c.name}</span>
                    <StatusDot tone="ok" />
                    {c.verified && <span className="x3-chip__v"><When at={c.verified.at} mode="ago" prefix={`${c.verified.verb} `} fallback={c.verified.verb} /></span>}
                  </button>
                ))}
              </div>
            ) : <p className="ax-note x3-flat">Your first connection lands here. The step above takes about a minute.</p>}
          </section>

          {later.length > 0 && (
            <details className="ax-card x3-later">
              <summary><span><b>When you’re ready</b><span className="x3-later__n">{later.length} more. I’ll ask for each one right when it helps.</span></span><Glyph name="down" size={16} /></summary>
              <List label="When you’re ready">
                {later.map((c) => {
                  const state: ConnState = c.warn ? "warn" : "off"
                  return (
                    <ConnectionRow
                      key={c.key}
                      logo={logoFor(c.key)}
                      name={c.name}
                      state={state}
                      status={<>{c.warn ? `${c.warn}. ` : ""}{c.sum}</>}
                      action={<>
                        {c.act && data.canConnect && <ActButton small act={{ ...c.act, primary: false }} />}
                        <Button size="sm" variant="undo" onClick={() => details(c)} ariaLabel={`Details about ${c.name}`}>Details</Button>
                      </>}
                    />
                  )
                })}
              </List>
            </details>
          )}

          {data.signals.length > 0 && (
            <section>
              <SectionHeader title={<span className="x3-ttl"><StatusDot tone="ok" />Live activity</span>} sub="What your marketing brought in, newest first: leads from your site, visits from AI assistants and leads from your ads." />
              <div className="ax-card x3-feed" role="list" aria-label="Live activity">
                {data.signals.map((s, i) => (
                  <div key={i} className="x3-feedrow" role="listitem">
                    <span className={`x3-feedrow__src t-${s.tone}`}>{s.src}</span>
                    <span className="x3-feedrow__ev">{s.ev}</span>
                    <span className="x3-feedrow__t">{s.src === "Website" ? s.t : <When at={s.at} mode="ago" fallback={s.t} />}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.cro && (data.cro.fixes.length > 0 || data.cro.tips.length > 0) && (
            <section>
              <SectionHeader title="Your home page, for visitors" sub={<>Checked <When at={data.cro.at} mode="ago" fallback={new Date(data.cro.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />. What stops people from calling or buying.</>} />
              <List card label="Home page checks">
                {data.cro.fixes.map((t, i) => <ListRow key={`f${i}`} lead={<StatusDot tone="warn" />} title={t} />)}
                {data.cro.tips.map((t, i) => <ListRow key={`t${i}`} lead={<StatusDot tone="idle" />} title={t} />)}
              </List>
            </section>
          )}

          {data.health.length > 0 && (
            <section>
              <SectionHeader title="Lead tracking checks" sub="What I saw on your live site the last time I tested it." end={<Button size="sm" onClick={() => askAlphaa({ topic: "tracking", label: "Check my tracking now" })}>Check now</Button>} />
              <List card label="Lead tracking checks">
                {data.health.map((h) => (
                  <ListRow key={h.key} lead={<StatusDot tone={h.ok ? "ok" : h.soft ? "idle" : "warn"} />} title={h.name} meta={h.detail ? `${h.status}. ${h.detail}` : h.status} />
                ))}
              </List>
            </section>
          )}
        </div>
      )}

      {tab === "health" && (
        <div className="x3-health" id="health">
          {!health?.site ? (
            <EmptyState hero icon={<Glyph name="globe" size={26} />} title="Add your website and I’ll check it every week" text="I look for what hurts you on Google and AI, broken links and slow pages. Then I tell you what to fix first." actions={<Button variant="primary" href="/dashboard/settings/website">Add my website</Button>} />
          ) : !health.at ? (
            <EmptyState
              hero
              icon={<Glyph name="globe" size={26} />}
              title="Ready for your first site check"
              text="Tap below and I’ll read your whole site in about a minute. After that I check it every week on my own."
              bullets={["Problems that hurt you on Google and AI", "Broken links and redirect chains", "Speed for real visitors"]}
              actions={<Button variant="primary" loading={checking} onClick={() => void checkSite()}>Check my site now</Button>}
            />
          ) : (
            <>
              <SectionHeader first title="Your website" sub={<>Checked <When at={health.at} mode="ago" fallback={new Date(health.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />. I check every week and list what to fix first.</>} end={<span className="x3-acts"><StaleBadge at={health.at} scheduleDays={7} /><Button size="sm" loading={checking} onClick={() => void checkSite()}>{checking ? "Checking, about a minute" : "Check again"}</Button></span>} />
              {healthStats}
              {health.aiBlocks.map((b) => (
                <section key={b.engine} className="ax-card x3-alert">
                  <StatusDot tone="bad" />
                  <div><b>Your website is blocking {b.engine}</b><span>It can’t read your pages, so it can’t name you in its answers.</span><span className="ax-t11">{b.fix}</span></div>
                </section>
              ))}
              <section>
                <SectionHeader title="What to fix first" sub="Most important first. Open one to see its pages, or tap Help me fix it and I’ll walk you through it." />
                <div className="ax-card x3-issues">
                  <IssueList
                    groups={health.groups.map((g) => ({
                      key: g.key, title: g.title, why: g.why, severity: g.severity, urls: g.urls, fix: g.fix,
                      action: <Button size="sm" onClick={() => askAlphaa({ say: `Help me fix this on my website: ${g.title.toLowerCase()}. Pages: ${g.urls.slice(0, 5).join(", ")}` })}>Help me fix it</Button>,
                    }))}
                    empty={<div className="x3-pad"><b>Your pages passed my last check.</b><span className="ax-t11">Every page had a title, a summary, a main heading and described pictures.</span></div>}
                  />
                </div>
              </section>
            </>
          )}
          {upkeep && <SiteUpkeep data={upkeep} />}
          {vitals && <SiteVitals data={vitals} />}
        </div>
      )}
      {node}
    </>
  )
}

function speedWord(v: VitalsData): string | null {
  const home = v.cwv?.pages[0]?.mobile
  const lcp = home?.field?.metrics.find((m) => m.key === "lcp")
  if (!lcp) return null
  return lcp.rating === "good" ? "Fast" : lcp.rating === "needs" ? "Could be faster" : "Slow"
}

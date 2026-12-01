"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import dynamic from "next/dynamic"
import { EngineIcon } from "./EngineIcon"
import type { BriefingData, DoneItem, GoingItem, PlanItem } from "@/lib/workspace/briefing"
import type { AiCard } from "@/lib/workspace/ai-cards"
import { AI_NOTE, askAlphaa, toast } from "@/lib/workspace/events"
import type { Message } from "@/lib/agent/types"
import {
  ActButton, Button, ChannelMark, EmptyState, Glyph, List, ListRow, PageHeader, Pill, RowIcon, SectionHeader, StatRow, StatTile, Timeline, When,
  useInspector, type Activity, type Channel, type Insp,
} from "./ui"
import { PlanRow } from "./PlanRow"
import { StepDots } from "./ChecklistStep"
import { useCan } from "./role"
import { NeedConnection } from "./NeedConnection"
import { ProofTop, SinceStrip } from "./ProofCards"
import type { Need } from "@/lib/needs-rules"
import "./briefing.css"
import { PlanNoticesLive } from "./settings/PlanNotices"
import { NoticedCard } from "./learning/LearnedRules"

// Scheduled website posts open in the saved editor; the saved text is what the cron publishes.
const DraftEditor = dynamic(() => import("@/components/editor/DraftEditor").then((m) => m.DraftEditor), { ssr: false })

type Slide = { eb: string; big: string; small: string; bg: string }

const SKIP_KEY = "alphaa.ws.skipQ"
const PLAN_CHANNEL: Record<PlanItem["kind"], { channels: Channel[]; label: string }> = {
  blog: { channels: ["web"], label: "Website page" },
  google: { channels: ["google"], label: "Google listing" },
  social: { channels: [], label: "Social post" },
}

/** "Good morning" in the viewer's own clock (set after mount, so the server never guesses). */
function useGreeting() {
  const [g, setG] = useState<string | null>(null)
  useEffect(() => { const h = new Date().getHours(); setG(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") }, [])
  return g
}

/** Group done items by local day: "Today", "Yesterday", "Fri, Nov 27". */
function byDay(items: DoneItem[]): { day: string; items: DoneItem[] }[] {
  const out: { day: string; items: DoneItem[] }[] = []
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
  const now = new Date()
  const yest = new Date(now.getTime() - 86_400_000)
  for (const it of items) {
    const d = new Date(it.at)
    const label = key(d) === key(now) ? "Today" : key(d) === key(yest) ? "Yesterday" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    const last = out[out.length - 1]
    if (last && last.day === label) last.items.push(it)
    else out.push({ day: label, items: [it] })
  }
  return out
}

export function BriefingView({ data, notice, lead }: { data: BriefingData; notice?: Message | null; /** A card right under the greeting (the first-run "Your first week" entry). */ lead?: ReactNode }) {
  const { node, open } = useInspector()
  const router = useRouter()
  // While I'm planning the week, re-read the page so the plan shows up on its own (every 8s, up to
  // 10 minutes, not in a hidden tab). The server render is the only source; nothing is guessed here.
  const planning = !!data.plan?.running
  useEffect(() => {
    if (!planning) return
    const stopAt = Date.now() + 10 * 60_000
    const t = window.setInterval(() => {
      if (Date.now() > stopAt) return window.clearInterval(t)
      if (!document.hidden) router.refresh()
    }, 8000)
    return () => window.clearInterval(t)
  }, [planning, router])
  const greet = useGreeting()
  const [stopped, setStopped] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<string | null>(null)
  const [edited, setEdited] = useState<Record<string, string>>({})
  const [skipped, setSkipped] = useState<string | null>(null)
  const [recap, setRecap] = useState<number | null>(null)
  const [planBusy, setPlanBusy] = useState(false)
  const [planDone, setPlanDone] = useState(false)
  const [planNeeds, setPlanNeeds] = useState<Need[]>([])
  const [counting, setCounting] = useState(false)
  const [mounted, setMounted] = useState(false)
  // Teams (lib/team): reviewers and up may stop an item; only publishers put it back or approve the plan.
  const canStop = useCan("review")
  const canPublish = useCan("publish")
  const [teamDone, setTeamDone] = useState<Record<string, string>>({})
  useEffect(() => setMounted(true), [])

  async function teamGo(it: NonNullable<BriefingData["team"]>[number]) {
    setBusy(`t:${it.id}`)
    const res = it.kind === "social"
      ? await fetch("/api/workspace/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "social", id: it.id, window: false }) }).catch(() => null)
      : await fetch("/api/agent/approve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: it.kind === "site" ? "post" : it.kind, id: it.id }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string; review?: string; message?: string; waiting?: boolean; need?: Need | null } | null
    setBusy(null)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t go through. Nothing changed."))
    // Approved with its connection missing: the OK is kept and the ask (connect, or "Ask your
    // account owner…") shows at the top with the other waiting approvals.
    if (d?.waiting) {
      setTeamDone((x) => ({ ...x, [it.id]: d.need?.waiting ?? "Approved. Goes out when connected" }))
      if (d.need) setPlanNeeds((cur) => (cur.some((n) => n.key === d.need!.key) ? cur : [...cur, d.need!]))
      toast(d.need?.held ?? d.message ?? "Approved. It goes out as soon as its connection is made.")
      router.refresh()
      return
    }
    setTeamDone((x) => ({ ...x, [it.id]: d?.review ? "Approved, waiting for a publisher" : "Done" }))
    toast(d?.review ? "Approved" : "Done")
  }
  async function approvePlan() {
    if (!data.plan) return
    setPlanBusy(true)
    const res = await fetch("/api/workspace/approve-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: data.plan.runId }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { done?: number; problems?: string[]; error?: string; waiting?: number; needs?: Need[] } | null
    setPlanBusy(false)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t go through. Nothing changed."))
    setPlanDone(true)
    if (d?.needs?.length) setPlanNeeds(d.needs)
    const held = d?.waiting ?? 0
    toast(d?.problems?.length ? `Approved ${d.done}. ${d.problems[0]}` : held ? `Approved. ${d?.done ? `${d.done} on the schedule, ` : ""}${held} ${held === 1 ? "goes" : "go"} out when connected.` : `Approved ${d?.done ?? 0}. They go out on schedule.`)
    if (held) router.refresh()
  }

  // Back from connecting a website (?connected= …): say how it went, in the chat.
  useEffect(() => {
    if (!notice) return
    // After the shell's own effects (a parent's run after its children's), so it's listening.
    const t = window.setTimeout(() => askAlphaa({ push: [notice] }), 0)
    return () => window.clearTimeout(t)
  }, [notice])
  useEffect(() => { try { setSkipped(sessionStorage.getItem(SKIP_KEY)) } catch {} }, [])

  const q = data.question && data.question.id !== skipped ? data.question : null
  const h = data.headline

  async function hold(g: GoingItem) {
    const st = !!stopped[g.id]
    setBusy(g.id)
    const res = await fetch("/api/workspace/hold", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: g.kind, id: g.id, op: st ? "undo" : "stop" }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setBusy(null)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t save. Try again."))
    setStopped((s) => ({ ...s, [g.id]: !st }))
    toast(st ? "Back on the schedule" : "Stopped. It won’t go out.")
  }

  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = []
    if (h.total != null) out.push({ eb: "Last 30 days", big: `${h.total} calls and leads`, small: h.prev != null ? `${h.prev} in the 30 days before.` : h.parts.map((p) => `${p.label}: ${p.value}`).join(" · "), bg: "linear-gradient(135deg,#0071e3,#af52de)" })
    for (const t of data.tiles) if (t.value) out.push({ eb: t.label, big: t.value, small: t.delta ?? "", bg: out.length % 2 ? "linear-gradient(135deg,#0f766e,#0071e3)" : "linear-gradient(135deg,#db2777,#7c3aed)" })
    if (data.done.length) out.push({ eb: "This week", big: `${data.done.length} thing${data.done.length === 1 ? "" : "s"} done`, small: data.done.slice(0, 2).map((d) => d.text).join(". "), bg: "linear-gradient(135deg,#1e3a8a,#0071e3)" })
    out.push({ eb: "Next", big: data.going.length ? `${data.going.length} going out soon` : "This week’s plan is next", small: data.going.length ? "You can stop any of them first." : "I’m planning your week. It lands here for your OK.", bg: "linear-gradient(135deg,#1d1d1f,#3a3a3c)" })
    return out
  }, [h, data.tiles, data.done, data.going])
  const slide = recap != null ? slides[recap] : null

  // One real line under the greeting: the headline number, else what's moving this week.
  const goingLive = data.going.filter((g) => !stopped[g.id]).length
  const sub = h.total != null
    ? `${h.total.toLocaleString("en-US")} calls and leads in the last 30 days.`
    : [goingLive ? `${goingLive} going out soon` : null, data.done.length ? `${data.done.length} thing${data.done.length === 1 ? "" : "s"} I did this week` : null].filter(Boolean).join(" · ")
  const who = data.firstName || data.businessName?.trim() || null
  const title = `${greet ?? "Hello"}${who ? `, ${who}` : ""}`

  const teamItems = data.team ?? []
  const alerts = data.siteAlerts ?? []
  const needs = !!q || alerts.length > 0 || teamItems.length > 0
  const setupMode = h.total == null && data.tiles.filter((t) => !t.value).length >= 2
  // Approved work that waits for a connection: from the server, plus what this visit's approval just held.
  const blockedGroups = (data.blocked?.length ? data.blocked : planNeeds.map((need) => ({ need, items: [] as { title?: string | null }[] })))
  // One orienting line under the greeting: the page reads top to bottom as what needs you, what AI says, what goes out next, what I did.
  const story = needs || blockedGroups.length > 0
    ? "What needs you is first, then what goes out next and what I’ve done."
    : "You’re all caught up. Here’s what goes out next and what I’ve done."
  const countNeeds = data.countNeeds ?? []

  return (
    <>
      <PageHeader
        title={<span suppressHydrationWarning>{title}</span>}
        sub={sub ? `${sub}${/[.!?]$/.test(sub) ? "" : "."} ${needs || blockedGroups.length > 0 ? "What needs you is first." : "You’re all caught up."}` : story}
        pill={h.total != null && h.prev != null ? <Pill tone={h.total >= h.prev ? "ok" : "idle"}>{h.total >= h.prev ? "+" : "−"}{Math.abs(h.total - h.prev)} vs the 30 days before</Pill> : null}
        actions={
          <>
            {data.recapReady && <Button onClick={() => setRecap(0)} icon={<span aria-hidden="true">▶</span>}>Play the recap</Button>}
            <Button variant="grad" onClick={() => askAlphaa({ say: "Run my marketing for this week" })}>Run my marketing for this week</Button>
          </>
        }
      />

      {/* Failed payment, pause, a scheduled cancel, the yearly offer once (lib/retention). */}
      <PlanNoticesLive />

      {lead}

      <ProofTop proof={data.proof} />
      {/* Once per batch: style rules I learned from the owner's own edits (lib/learning). */}
      <NoticedCard />

      {blockedGroups.length > 0 && (
        <div className="xb-needs" id="waiting">
          {blockedGroups.map((g) => (
            <NeedConnection key={g.need.key} need={g.need} approved count={g.items.length} items={g.items.map((w) => w.title ?? "An approved item").filter(Boolean)} />
          ))}
        </div>
      )}

      {needs && (
        <>
          <SectionHeader title="Needs you" sub={q ? "One thing at a time. I keep working on everything else." : "A quick look from you and these move on."} />
          <div className="xb-needs">
            {q && (
              <section className="ax-card xb-q" aria-label="One question for you">
                <div className="xb-q__b">
                  {q.step ? <StepDots n={q.step.n} total={q.step.total} label={q.eyebrow} /> : <span className="ax-eb">{q.eyebrow}</span>}
                  <p className="xb-q__t">{q.title}</p>
                  <p className="xb-q__s">{q.text} <b>{q.fallback}</b></p>
                </div>
                <div className="xb-q__a">
                  <Button onClick={() => {
                    setSkipped(q.id); try { sessionStorage.setItem(SKIP_KEY, q.id) } catch {}
                    // A setup essential: "Do it later" is remembered, so I don't ask again (it stays one tap away on Tracking & Setup).
                    if (q.id.startsWith("setup:")) void fetch("/api/agent/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "skip", step: q.id.slice(6) }) }).catch(() => null)
                    toast(q.id.startsWith("setup:") ? "Okay. I’ll ask again only when I need it." : "Okay. I’ll keep going without it.")
                  }}>{q.id.startsWith("setup:") ? "Do it later" : "Not now"}</Button>
                  {q.review
                    ? <Button variant="primary" onClick={() => open({ eb: `${q.review!.ai} · a fact to check`, title: "Review & fix", rows: [{ k: `What ${q.review!.ai} tells customers`, v: `“${q.review!.claim}”`, box: true }, { k: "What your website says", v: q.review!.truth, box: true }, { k: "What happens when you confirm", v: "I write a short correction in your voice. You see it before it goes live, and I check the AI answer again next week." }], cta: { label: "Confirm & write the correction", chip: q.review!.fix } })}>Review & fix</Button>
                    : q.acts.slice().reverse().map((a, i) => <ActButton key={i} act={a} />)}
                </div>
              </section>
            )}
            {alerts.length > 0 && (
              <List card label="Your website needs a look">
                {alerts.map((a, i) => (
                  <ListRow key={i} lead={<RowIcon><Glyph name="globe" size={18} /></RowIcon>} title={a.text} meta="Found in my weekly website check" href={a.href} end={<Pill tone="warn">Needs a look</Pill>} wrapEnd />
                ))}
              </List>
            )}
            {teamItems.length > 0 && (
              <List card label="Ready for your review">
                {teamItems.map((it) => {
                  const doneText = teamDone[it.id]
                  const can = canPublish || (canStop && it.state === "submitted")
                  return (
                    <ListRow
                      key={`${it.kind}:${it.id}`}
                      lead={<RowIcon><Glyph name="inbox" size={18} /></RowIcon>}
                      title={it.title}
                      meta={doneText ?? it.label}
                      wrapEnd
                      end={!doneText && can ? (
                        <Button variant="primary" size="sm" loading={busy === `t:${it.id}`} onClick={() => void teamGo(it)}>
                          {canPublish ? (it.kind === "social" ? "Approve & schedule" : "Approve & publish") : "Approve"}
                        </Button>
                      ) : doneText ? <Pill tone={/connection/.test(doneText) ? "warn" : "ok"} dot={/connection/.test(doneText)}>{doneText}</Pill> : null}
                    />
                  )
                })}
              </List>
            )}
          </div>
        </>
      )}

      <AiRow cards={data.ai} open={open} pages={data.pagesInProgress} />

      <SinceStrip since={data.proof?.since} />

      {data.trending && (
        <List card label="Trending in your niche">
          <ListRow
            lead={<RowIcon><Glyph name="trend" size={18} /></RowIcon>}
            title={data.trending.title}
            meta={<><span className="ax-proof">{data.trending.pill}</span><span>Trending in your niche · {data.trending.meta}</span></>}
            href={data.trending.href}
            chevron
            label={`${data.trending.title}. See what’s trending in your niche`}
          />
        </List>
      )}

      <SectionHeader title="Calls and leads" sub={h.total != null ? "The last 30 days, from every source you’ve connected." : "Every call and lead your marketing brings, counted in one place."} />
      {setupMode ? (
        <section className="ax-card xb-num">
          <div className="xb-setup">
            <div>
              <h3>Ready to count your calls and leads</h3>
              <p>{countNeeds.length ? "Tap below and I’ll start counting every call and lead your marketing brings. It takes one connection." : h.missing[0] ?? "Your first call or lead shows here the moment it comes in."}</p>
            </div>
            {countNeeds.length > 0 && !counting && <Button onClick={() => setCounting(true)}>Start counting</Button>}
          </div>
          {counting && countNeeds.slice(0, 2).map((n) => <NeedConnection key={n.key} need={n} compact />)}
          {data.tiles.some((t) => t.value) && (
            <StatRow>{data.tiles.filter((t) => t.value).map((t) => <Tile key={t.key} t={t} />)}</StatRow>
          )}
        </section>
      ) : (
        <section className="ax-card xb-num">
          <div className="xb-num__top">
            <div>
              {h.total != null ? (
                <>
                  <div className="xb-big">{h.total.toLocaleString("en-US")}</div>
                  <div className="xb-num__l">{h.parts.map((p) => `${p.value.toLocaleString("en-US")} ${p.label.charAt(0).toLowerCase()}${p.label.slice(1)}`).join(" · ")}</div>
                </>
              ) : (
                <>
                  <div className="xb-num__l" style={{ marginTop: 0 }}>{h.missing[0] ?? "Your first call or lead shows here the moment it comes in."}</div>
                </>
              )}
            </div>
            {countNeeds.length > 0 && h.total == null && !counting && <Button size="sm" onClick={() => setCounting(true)}>Start counting</Button>}
          </div>
          {counting && h.total == null && countNeeds.slice(0, 2).map((n) => <NeedConnection key={n.key} need={n} compact />)}
          {h.total != null && h.missing.length > 0 && <p className="ax-note" style={{ margin: 0 }}>{h.missing.join(" ")}</p>}
          {data.tiles.length > 0 && (
            <StatRow>
              {data.tiles.map((t) => <Tile key={t.key} t={t} />)}
            </StatRow>
          )}
        </section>
      )}

      <SectionHeader
        id="this-week"
        title="Going out soon"
        sub={data.going.length
          ? data.autopilot ? "Everything here goes out on its own. You can stop any of it first." : "Approved and on the schedule. You can stop any of it first."
          : data.plan && !data.plan.running
            ? data.autopilot || planDone ? "Here’s this week’s plan. You can stop any of it before it goes out." : "Here’s this week’s plan. One OK puts it on the schedule and in your Calendar."
            : "Your week lands here with a day and time for each piece."}
        end={<>{data.going.length > 0 && <Pill tone="info">{goingLive} scheduled</Pill>}<Link className="ax-lnk" href="/dashboard/social/calendar">See the calendar</Link></>}
      />
      {data.going.length ? (
        <List card label="Going out soon">
          {data.going.map((g) => {
            const st = !!stopped[g.id]
            const preview = () => open({ eb: g.lane, title: g.title, rows: [{ k: "Goes out", v: st ? "Stopped. It won’t go out." : g.when }, ...(g.image ? [{ k: "Image", v: "", image: g.image }] : []), { k: "Text", v: g.text, box: true }], cta: { label: "Open it in chat", topic: g.kind === "social" ? "social" : "content" } })
            return (
              <PlanRow
                key={g.id}
                channels={g.channels}
                label={g.lane}
                image={g.image}
                title={edited[g.id] ?? g.title}
                stopped={st}
                when={st ? "Stopped, won’t go out" : <When at={g.at} mode="ahead" prefix="Goes out " fallback={`Goes out ${g.when}`} />}
                onOpen={preview}
                actions={
                  <>
                    {g.kind === "site" && <Button size="sm" onClick={() => setEditDraft(g.id)}>Edit</Button>}
                    {(st ? canPublish : canStop) && <Button size="sm" variant={st ? "undo" : "ghost"} loading={busy === g.id} onClick={() => void hold(g)}>{st ? "Undo" : "Stop"}</Button>}
                  </>
                }
              />
            )
          })}
        </List>
      ) : data.plan ? (
        <section className="ax-card xb-plan" aria-label="This week’s plan">
          {data.plan.running ? (
            <div className="xb-running"><span className="ax-dot" /><span><b>I’m planning your week now.</b> Each post and page lands here as I finish it.</span></div>
          ) : (
            <>
              <div className="xb-plan__h">
                <div><span className="ax-eb">This week’s plan</span><b>{data.plan.summary || "This week’s plan"}</b></div>
                {!data.autopilot && data.plan.needsOk > 0 && !planDone && canPublish && <Button variant="primary" loading={planBusy} onClick={() => void approvePlan()}>Approve this week’s plan</Button>}
                {(data.autopilot || planDone) && !planNeeds.length && !blockedGroups.length && <Pill tone="ok" dot>{planDone ? "Approved, going out on schedule" : "Goes out on its own"}</Pill>}
              </div>
              <List label="This week’s plan">
                {data.plan.items.map((it, i) => {
                  const c = PLAN_CHANNEL[it.kind]
                  return <PlanRow key={i} channels={c.channels} label={c.label} title={it.title} when={it.day} actions={it.waiting ? <Pill tone="warn" dot>Approved. Goes out when connected</Pill> : it.needsOk && !planDone && data.plan!.needsOk < data.plan!.items.length ? <Pill tone="idle">Ready for your OK</Pill> : null} />
                })}
              </List>
            </>
          )}
        </section>
      ) : (
        <EmptyState
          icon={<Glyph name="clock" size={22} />}
          title={data.waiting ? `${data.waiting} finished piece${data.waiting === 1 ? " is" : "s are"} ready for your OK` : "Ready to run your week"}
          text={data.waiting
            ? "Have a look and approve what you like. Approved pieces land here with their day and time."
            : `Tap below and I’ll plan, write, and schedule your week. ${data.autopilot ? "You can stop anything before it goes out." : "Nothing goes out without your OK."}`}
          bullets={["Posts and pages in your voice", "A day and time for each one", "Stop anything before it goes out"]}
          actions={
            <>
              {data.waiting > 0 && <Button variant="primary" onClick={() => askAlphaa({ topic: data.waitingTopic, label: "What’s ready for my OK?" })}>See what’s ready</Button>}
              <Button variant={data.waiting > 0 ? "secondary" : "primary"} onClick={() => askAlphaa({ say: "Run my marketing for this week" })}>Run my marketing for this week</Button>
            </>
          }
        />
      )}
      <p className="ax-note" role="note">{AI_NOTE}</p>

      <SectionHeader title="Done on my own" sub="Everything I did in the last 7 days. Open any of it." />
      {data.done.length ? (
        <section className="ax-card xb-done" aria-label="Done on my own">
          {mounted ? (
            <Timeline groups={byDay(data.done).map((g) => ({ day: g.day, items: g.items.map((d): Activity => ({
              id: d.id,
              icon: d.channel ? <ChannelMark channel={d.channel} size={18} /> : <Glyph name="spark" size={14} />,
              title: d.text,
              why: <>{d.kind}{d.at ? ` · ${new Date(d.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : ""}</>,
              end: d.href
                ? <Button size="sm" href={d.href} external>See it ↗</Button>
                : d.draftId ? <Button size="sm" onClick={() => setEditDraft(d.draftId!)}>Open</Button>
                  : d.open ? <Button size="sm" href={d.open}>Open</Button>
                    : <Button size="sm" onClick={() => askAlphaa({ topic: "work", label: "What have you done?" })}>Details</Button>,
            })) }))} />
          ) : null}
        </section>
      ) : (
        <EmptyState icon={<Glyph name="spark" size={22} />} title="Your first week of work lands here" text="Every post, reply, fix and check I do shows up here with a link. My weekly AI check runs on Wednesday." actions={<Button size="sm" onClick={() => askAlphaa({ topic: "work", label: "What are you working on?" })}>See what I’m working on</Button>} />
      )}

      {slide && (
        <>
          <div className="ax-bk" onClick={() => setRecap(null)} aria-hidden="true" />
          <div className="ax-recap" role="dialog" aria-modal="true" aria-label="Recap" style={{ background: slide.bg }}>
            <div style={{ display: "flex", gap: 6 }} aria-hidden="true">{slides.map((_, i) => <span key={i} style={{ flex: 1, height: 3, borderRadius: 3, background: i <= (recap ?? 0) ? "#fff" : "rgba(255,255,255,.35)" }} />)}</div>
            <div>
              <div style={{ fontSize: "var(--x-fs-sm)", fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", opacity: 0.8 }}>{slide.eb}</div>
              <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: "-.04em", lineHeight: 1.05, marginTop: 8 }}>{slide.big}</div>
              {slide.small && <div style={{ fontSize: "var(--x-fs-lg)", opacity: 0.9, marginTop: 10 }}>{slide.small}</div>}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <button className="ax-btn" type="button" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }} onClick={() => setRecap(null)}>Close</button>
              <button className="ax-btn" type="button" style={{ background: "#fff", color: "#1d1d1f" }} onClick={() => setRecap((r) => (r == null || r >= slides.length - 1 ? null : r + 1))}>{(recap ?? 0) >= slides.length - 1 ? "Done" : "Next"}</button>
            </div>
          </div>
        </>
      )}
      {node}
      {editDraft && <DraftEditor draftId={editDraft} onClose={(d) => { if (d) setEdited((e) => ({ ...e, [d.draftId]: d.title })); setEditDraft(null) }} />}
    </>
  )
}

/** A briefing number: a "+12%" delta becomes an arrow, anything else ("3 new reviews") a hint. */
function Tile({ t }: { t: BriefingData["tiles"][number] }) {
  const signed = !!t.value && !!t.delta && /^[+-]\d/.test(t.delta)
  return (
    <StatTile
      label={t.label}
      value={t.value}
      soft
      delta={signed ? { text: t.delta!.slice(1), dir: t.delta!.startsWith("-") ? "down" : "up" } : null}
      hint={t.value ? (!signed && t.delta ? t.delta : null) : t.href ? <a className="ax-lnk" href={t.href}>{t.empty}</a> : t.empty}
      empty="Ready to connect"
    />
  )
}

const MARK_BG: Record<string, string> = { chatgpt: "#0f0f0f", claude: "linear-gradient(135deg,#d97757,#b85c3c)", perplexity: "linear-gradient(135deg,#1f6f7a,#20808d)", gemini: "linear-gradient(135deg,#4f6bed,#9b72cb)" }

/** What the four AI assistants tell customers: one card each, from the stored checks. */
function AiRow({ cards, open, pages }: { cards: AiCard[]; open: (i: Insp | null) => void; pages: number }) {
  if (!cards.length) return null
  const checked = cards.filter((c) => c.state !== "unknown")
  const missing = cards.filter((c) => c.state === "no").map((c) => c.name)
  const line = !checked.length
    ? "My first check runs this week. Each answer shows up here."
    : missing.length
      ? `${missing.join(", ").replace(/, ([^,]*)$/, " and $1")} ${missing.length === 1 ? "doesn’t" : "don’t"} name you yet. I’m writing pages that answer these questions.`
      : checked.length === cards.length ? "All four name you. I check again every week." : "I check them again every week."
  return (
    <section>
      <SectionHeader title="What AI tells your customers" sub="How each of the four AIs answers when customers look for a business like yours." />
      <div className="ax-ai">
        {cards.map((c) => (
          <article key={c.engine} className="ax-card ax-aicard">
            <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "space-between", flexWrap: "wrap" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span className="ax-mark" style={{ background: MARK_BG[c.engine] }} aria-hidden="true"><EngineIcon engine={c.engine} /></span>
                <b style={{ fontSize: "var(--x-fs-md)" }}>{c.name}</b>
              </span>
              <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                {c.state === "yes" && c.tone && <Pill tone={c.tone === "positive" ? "ok" : c.tone === "negative" ? "warn" : "idle"} title={c.toneQuote ? `“${c.toneQuote}”` : undefined}>{c.tone === "positive" ? "Positive" : c.tone === "negative" ? "Negative" : c.tone === "mixed" ? "Mixed" : "Neutral"}</Pill>}
                {c.state !== "unknown" && <Pill tone={c.state === "yes" ? "ok" : "idle"} dot>{c.state === "yes" ? "Names you" : "Not yet"}</Pill>}
              </span>
            </div>
            {c.state === "unknown" ? (
              <p className="ax-p" style={{ marginTop: 4 }}>First check coming this week.</p>
            ) : (
              <>
                {c.question && <p className="ax-p" style={{ color: "var(--x-ink)" }}>“{c.question}”</p>}
                {c.names.length > 0 && (
                  <div>
                    <div className="ax-t11" style={{ marginBottom: 4 }}>{c.state === "yes" ? "Also named" : "Who it names today"}{c.namesFrom === "weekly" ? <span style={{ color: "var(--x-ter)" }}> · my weekly questions</span> : null}</div>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{c.names.map((n) => <span key={n} className="ax-chip">{n}</span>)}</div>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4, marginTop: "auto", paddingTop: 6, flexWrap: "wrap" }}>
                  <span className="ax-t11" style={{ whiteSpace: "nowrap" }}>{c.at ? <When at={c.at} mode="ago" prefix="asked " fallback="" /> : ""}</span>
                  <span style={{ display: "inline-flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                    {c.citedPages ? <Link className="ax-lnk" href={`/dashboard/citations#${c.engine}`}>Cited sources ({c.citedPages})</Link> : null}
                    {c.answer && <button className="ax-lnk" type="button" onClick={() => open({ eb: `${c.name} · ${c.state === "yes" ? "names you" : "doesn’t name you yet"}`, title: c.questionFull ?? "The answer", rows: [{ k: "What it answered", v: c.answer ?? "", box: true }, ...(c.names.length ? [{ k: c.state === "yes" ? "Also named" : "Who it names today", v: c.names.join(", ") }] : [])], cta: { label: "See every question", topic: "answers" } })}>See the answer</button>}
                  </span>
                </div>
              </>
            )}
          </article>
        ))}
      </div>
      <div className="xb-ailine">
        <span className={`ax-dot${missing.length ? "" : " still"}`} />
        <span className="t">{line}</span>
        {pages > 0
          ? <Button size="sm" onClick={() => askAlphaa({ topic: "content", label: "My pages in progress" })}>See {pages} page{pages === 1 ? "" : "s"} in progress</Button>
          : <Button size="sm" onClick={() => askAlphaa({ topic: "insights", label: "What’s your plan?" })}>See my plan</Button>}
      </div>
    </section>
  )
}

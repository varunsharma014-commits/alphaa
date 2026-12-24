"use client"

// The first screen after paying: a welcome, what I already made, the live work, and one optional
// next step. That step is the guided setup's next connection (lib/agent/setup.ts): before
// connecting it says what I do the moment it's connected, and back from the round trip
// (?connected=&payoff=) the result shows right here (PayoffCard, GET /api/agent/setup?payoff=). Every status and detail comes from GET /api/workspace/first-run; nothing here invents
// progress. Data + polling live in FirstRunGate.
import { friendlyError } from "@/lib/errors"
import { useState } from "react"
import { toast } from "@/lib/workspace/events"
import { allMadeLive, isWorking, madeWaiting, readFirstRun, weekReady, weekStep, type FirstRun, type FirstRunCtx, type FirstRunMade, type FirstRunStep } from "@/lib/workspace/first-run-view"
import { ActButton, Button, ChannelMark, Glyph, Pill, SectionHeader, Skeleton, Spinner, TextInput, type Channel, type GlyphName } from "./ui"
import { useCan } from "./role"
import { PayoffCard, useReturnedPayoff } from "./PayoffCard"
import { NeedConnection, waitingNeed } from "./NeedConnection"
import type { Need } from "@/lib/needs-rules"
import { useRouter } from "next/navigation"
import { PATIENCE_LINE } from "@/lib/offer-copy"
import { PostPanel } from "./PostPanel"
import { fetchWithin, SLOW_PUBLISH, TIMEOUT_PUBLISH } from "./fetch-within"
import "./first-run.css"

const KIND: Record<FirstRunMade["kind"], { label: string; channel: Channel | null; glyph: GlyphName; send: "site" | "social" | "gbp" | null }> = {
  page: { label: "Website page", channel: "web", glyph: "globe", send: "site" },
  social: { label: "Social post", channel: null, glyph: "chat", send: "social" },
  google: { label: "Google post", channel: "google", glyph: "globe", send: "gbp" },
  email: { label: "Customer email", channel: "email", glyph: "mail", send: null },
  idea: { label: "Idea", channel: null, glyph: "spark", send: null },
}

export function FirstRunView({ fr, ctx, stale, onDismiss, onReview, onChanged, onRefresh }: {
  fr: FirstRun
  ctx: FirstRunCtx
  /** The last few checks didn't get an answer. */
  stale: boolean
  onDismiss: () => void
  /** Leaves for the first week (the gate marks the screen dismissed). */
  onReview: () => void
  /** The screen answered a question: here is the new state. */
  onChanged?: (next: FirstRun) => void
  /** Something was approved or published here: read the first run again. */
  onRefresh?: () => void
}) {
  const working = isWorking(fr)
  const ready = weekReady(fr)
  const week = weekStep(fr)
  const counted = fr.steps.filter((s) => s.status !== "skipped")
  const done = counted.filter((s) => s.status === "done").length
  const failed = fr.steps.filter((s) => s.status === "failed")
  const now = fr.steps.find((s) => s.status === "running") ?? null
  const made = [...fr.made].sort((a, b) => Number(b.fromFreeCheck) - Number(a.fromFreeCheck))
  const carried = made.some((m) => m.fromFreeCheck)

  // Back from connecting something: its first result, and what went wrong if it didn't connect.
  const back = useReturnedPayoff()
  const router = useRouter()
  const [stepBusy, setStepBusy] = useState<string | null>(null)
  const ess = ctx.essentials
  const canConnect = useCan("connect") && ctx.canConnect !== false
  const canSettings = useCan("settings")
  // The essentials: one tap finishes voice or brand, "Do it later" is remembered (POST /api/agent/setup).
  async function setupStep(op: "done" | "skip", step: string) {
    setStepBusy(op)
    const res = await fetch("/api/agent/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, step }) }).catch(() => null)
    setStepBusy(null)
    if (!res?.ok) return toast("That didn’t save. Try again.")
    router.refresh()
  }

  // Everything I made that can go out is already live: nothing asks for an OK.
  const live = allMadeLive(fr)
  const waiting = madeWaiting(fr)

  const line = ready && live && waiting === 0
    ? "Your first week is live. Have a look at what went out."
    : ready
    ? "Your first week is ready. Have a look, change anything, and approve what you like."
    : working
      ? `I’m checking how the four AIs talk about you and building your first week right now. ${ctx.autopilot ? "You can stop anything before it goes out." : "Nothing goes out without your OK."}`
      : week?.status === "failed"
        ? "My first checks are done. Your first week needs one more try, and I’m on it."
        : "My first checks are done. Here’s what I found and what I made for you."

  return (
    <div className="xf">
      <section className={`ax-card xf-hero${working ? " live" : ""}`} aria-label="Welcome">
        <span className="xf-hero__orb" aria-hidden="true"><span className="ax-orb" /></span>
        <div className="xf-hero__b">
          {ctx.planName && <Pill tone="info">{ctx.planName} plan</Pill>}
          <h1>You’re in{ctx.name ? `, ${ctx.name}` : ""}.</h1>
          <p>{line}</p>
          <p className="xf-live__n">{PATIENCE_LINE}</p>
          {ready && !live && <div className="xf-hero__a"><Button variant="primary" onClick={onReview}>Review your first week</Button></div>}
        </div>
      </section>

      <section className="xf-sec" aria-label={made.length ? "What I already made for you" : "What I’m making right now"}>
        <SectionHeader
          first
          title={made.length ? "Here’s what I already made for you" : "What I’m making right now"}
          sub={made.length
            ? waiting === 0 ? "Open any of them to see it."
              : carried ? "I brought these over from your free AI check. Open any of them, or approve it." : "Open any of them, or approve it."
            : "Each piece lands here the moment it’s done."}
        />
        {made.length ? (
          <div className="xf-made">
            {made.map((m) => <MadeCard key={`${m.kind}:${m.id}`} m={m} can={ctx.can} onRefresh={onRefresh} />)}
          </div>
        ) : working ? (
          <div className="xf-made" aria-busy="true">
            <div className="ax-card xf-mk"><Skeleton kind="card" lines={2} /><span className="xf-mk__t">{now ? `Right now: ${now.label}` : "Getting started"}</span></div>
            <div className="ax-card xf-mk xf-mk--2"><Skeleton kind="card" lines={2} /><span className="xf-mk__t">Your first page and posts come next</span></div>
          </div>
        ) : (
          <div className="ax-card xf-none">
            <b>Your first pieces are on their way</b>
            <p>{failed.length ? "Some of my first work needs another try, and I’m on it. Everything I make lands in your Briefing." : "Everything I make from here lands in your Briefing."}</p>
          </div>
        )}
      </section>

      <section className="xf-sec" aria-label="What I’m doing">
        <SectionHeader
          title={working ? "What I’m doing right now" : "What I did"}
          sub={working ? "Live. Each line fills in with what I find." : null}
          end={counted.length > 0 ? <Pill tone={working ? "info" : failed.length ? "warn" : "ok"} dot>{done ? `${done} of ${counted.length} done` : "Just started"}</Pill> : null}
        />
        <div className="ax-card xf-live">
          {ready && (
            <div className="xf-ready">
              <div>
                <b>Your first week is ready</b>
                {week?.detail && <span>{week.detail}</span>}
              </div>
              {!live && <Button variant="primary" onClick={onReview}>Review your first week</Button>}
            </div>
          )}
          {counted.length > 0 && (
            <div className="xf-bar" role="progressbar" aria-valuemin={0} aria-valuemax={counted.length} aria-valuenow={done} aria-label={`${done} of ${counted.length} steps done`}>
              <i style={{ width: `${(done / counted.length) * 100}%` }} />
            </div>
          )}
          {fr.steps.length ? (
            <ol className="xf-steps" aria-live="polite">
              {fr.steps.map((s) => <StepRow key={s.key} s={s} />)}
            </ol>
          ) : (
            <p className="xf-live__n">Starting now. Each step fills in as I go.</p>
          )}
          {fr.askType && <BusinessQuestion onChanged={onChanged} />}
          {stale && <p className="xf-live__n" role="status">I lost the connection for a moment. The work carries on, and this catches up shortly.</p>}
        </div>
      </section>

      <PayoffCard keys={back.keys} />

      {ctx.next ? (
        <section className="ax-card xf-next" aria-label="Three quick things">
          <span className="xf-next__ic" aria-hidden="true">{ctx.next.icon ? <ChannelMark channel={ctx.next.icon} size={26} /> : <Glyph name="spark" size={22} />}</span>
          <div className="xf-next__b">
            <span className="ax-eb">{ess ? `Optional · ${Math.min(ess.done + 1, ess.total)} of ${ess.total} quick things` : "Optional · one step"}</span>
            <b>{ctx.next.title}</b>
            <p>{ctx.next.text}</p>
            {ctx.next.promise && <p className="xf-next__p">{ctx.next.promise}</p>}
            {ess && (
              <ul className="xf-ess" aria-label="The three quick things">
                {ess.steps.map((x) => <li key={x.key} className={x.ok ? "ok" : x.key === ctx.next!.key ? "now" : ""}><span aria-hidden="true">{x.ok ? <Glyph name="check" size={11} stroke={2.6} /> : null}</span>{x.label}<span className="sr-only">{x.ok ? " (done)" : x.key === ctx.next!.key ? " (now)" : ""}</span></li>)}
              </ul>
            )}
            <p className="xf-next__l">That’s all for now. I’ll ask for anything else right beside the work it unlocks.</p>
            {back.error && <p className="xf-next__e" role="alert">That didn’t connect: {back.error} Nothing changed. Try again when you’re ready.</p>}
            {ctx.next.payoffKey && !canConnect && <p className="xf-next__l">Ask your account owner to do this one.</p>}
          </div>
          <div className="xf-next__a">
            {(ctx.next.payoffKey ? canConnect : canSettings) && <ActButton act={{ ...ctx.next.act, primary: !ready && !ctx.next.quick }} />}
            {ctx.next.quick && canSettings && <Button variant={ready ? "secondary" : "primary"} loading={stepBusy === "done"} onClick={() => void setupStep("done", ctx.next!.quick!.step)}>{ctx.next.quick.label}</Button>}
            {canSettings && <Button loading={stepBusy === "skip"} onClick={() => void setupStep("skip", ctx.next!.key)}>Do it later</Button>}
          </div>
        </section>
      ) : ess ? (
        <section className="ax-card xf-set" aria-label="You’re set">
          <span className="xf-next__ic ok" aria-hidden="true"><Glyph name="check" size={18} stroke={2.4} /></span>
          <div className="xf-next__b">
            <b>You’re set.</b>
            <p>I’ll ask for anything else right beside the work it unlocks.</p>
          </div>
        </section>
      ) : null}

      <div className="xf-foot">
        <Button onClick={onDismiss}>{working ? "Go to my Briefing while I work" : "Go to my Briefing"}</Button>
      </div>
    </div>
  )
}

/** The one question I ask when I can't read the store and don't know what it sells (POST /api/workspace/first-run). */
function BusinessQuestion({ onChanged }: { onChanged?: (next: FirstRun) => void }) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  async function send() {
    const type = text.trim()
    if (type.length < 3) return
    setBusy(true)
    const res = await fetch("/api/workspace/first-run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "business_type", type }) }).catch(() => null)
    setBusy(false)
    if (!res?.ok) return toast("That didn’t save. Try again.")
    const next = readFirstRun(await res.json().catch(() => null))
    if (next) onChanged?.(next)
    toast("Thanks, I’m on it")
  }
  return (
    <form className="xf-ask" onSubmit={(e) => { e.preventDefault(); void send() }} aria-label="What do you sell?">
      <b>What do you sell?</b>
      <p className="xf-live__n">A few words is enough, like “handmade candles”. I’ll use it to ask the four AIs your customers’ questions and plan your topics.</p>
      <TextInput value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="What you sell" aria-label="What you sell" />
      <Button variant="primary" loading={busy} onClick={() => void send()}>Save</Button>
    </form>
  )
}

function StepRow({ s }: { s: FirstRunStep }) {
  const word = s.status === "done" ? "done" : s.status === "running" ? "in progress" : s.status === "failed" ? "didn’t finish" : s.status === "skipped" ? "skipped" : s.parked ? "tomorrow" : "up next"
  const detail = s.status === "failed"
    ? `${s.detail ? `${s.detail.replace(/[.!]$/, "")}. ` : "This didn’t finish. "}I’ll try again shortly.`
    : s.detail ?? (s.status === "running" ? "Working on it now" : s.status === "waiting" ? "Up next" : s.status === "skipped" ? "Saved for my weekly check" : null)
  return (
    <li className={`xf-step ${s.status}`}>
      <span className="xf-step__ic" aria-hidden="true">
        {s.status === "done" ? <Glyph name="check" size={13} stroke={2.4} /> : s.status === "running" ? <Spinner size={14} /> : s.status === "failed" ? <Glyph name="x" size={12} stroke={2.4} /> : null}
      </span>
      <div className="xf-step__b">
        <div className="xf-step__t">{s.label}<span className="sr-only"> ({word})</span></div>
        {detail && <div className="xf-step__d">{detail}</div>}
      </div>
      {s.href && s.status === "done" && s.key !== "week" && <Button size="sm" href={s.href}>See it</Button>}
    </li>
  )
}

function MadeCard({ m, can, onRefresh }: { m: FirstRunMade; can: FirstRunCtx["can"]; onRefresh?: () => void }) {
  const k = KIND[m.kind] ?? KIND.idea
  const canPublish = useCan("publish")
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState<string | null>(null)
  // Not connected yet: the approval is kept and the ask shows right here (lib/needs.ts).
  const [need, setNeed] = useState<Need | null>(null)
  // A website page opens as the draft itself (read, edit, approve), not as the calendar month.
  const [panel, setPanel] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  void can

  async function approve() {
    if (!k.send) return
    setBusy(true)
    setProblem(null)
    // The existing owner approval (lib/workspace/schedule.ts): this one piece, nothing else. Autopilot stays off.
    // It always ends: a request that takes too long says so instead of spinning.
    const r = await fetchWithin("/api/workspace/schedule", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: k.send, id: m.id, window: false }) }, TIMEOUT_PUBLISH)
    const res = r.res
    const d = (await res?.json().catch(() => null)) as { error?: string; at?: string | null; url?: string | null } | null
    setBusy(false)
    if (r.timedOut) return setProblem("This is taking longer than I expected. I’m still on it. Open it to see where it is.")
    if (!res?.ok) { const why = friendlyError(d?.error, "That didn’t go through. Nothing changed."); setProblem(why); return toast(why) }
    const wait = waitingNeed(d)
    if (wait) { setNeed(wait); return toast("Approved") }
    onRefresh?.()
    const held = (d as { review?: string; message?: string } | null)
    if (held?.review) { setState(held.message ?? "Sent on for review"); return toast("Sent on") }
    setState(d?.url ? "Approved and live" : "Approved, going out on schedule")
    toast("Approved")
  }

  return (
    <article className="ax-card xf-card">
      <a className="xf-card__img" href={m.href} aria-label={`Open ${m.title}`} onClick={k.send === "site" ? (e) => { e.preventDefault(); setPanel(true) } : undefined}>
        {m.thumb
          ? <img src={m.thumb} alt="" loading="lazy" />
          : <span className={`xf-card__ph ${m.kind}`} aria-hidden="true">{k.channel ? <ChannelMark channel={k.channel} size={30} /> : <Glyph name={k.glyph} size={26} />}</span>}
      </a>
      <div className="xf-card__b">
        <div className="xf-card__k">
          <span>{k.label}</span>
          {m.fromFreeCheck && <Pill tone="idle">From your free AI check</Pill>}
        </div>
        <h3>{m.title}</h3>
        {m.live ? <Pill tone="ok" dot>Live</Pill> : state ? <Pill tone="ok" dot>{state}</Pill> : null}
        {need && <NeedConnection need={need} approved compact />}
        {busy && k.send === "site" && <p className="xf-live__n" role="status">{SLOW_PUBLISH}</p>}
        {problem && <p className="xf-live__n" role="alert">{problem}</p>}
        <div className="xf-card__a">
          {k.send === "site" ? <Button size="sm" onClick={() => setPanel(true)}>Open</Button> : <Button size="sm" href={m.href}>Open</Button>}
          {m.live && m.url && <Button size="sm" href={m.url}>See it live</Button>}
          {k.send && canPublish && !m.live && !state && !need && <Button size="sm" variant="primary" loading={busy} onClick={() => void approve()}>Approve</Button>}
        </div>
      </div>
      {panel && <PostPanel draftId={m.id} onClose={() => setPanel(false)} onPublished={onRefresh} />}
    </article>
  )
}

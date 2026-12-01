"use client"

// "Why this works" for a reviewed creative (lib/creative): the review's strongest scores as chips,
// the one-line reason, the runner-up headlines as one-tap swaps ("Try another headline"), and on a
// waiting post "Improve this post" + a stronger version to pick ("Use this version").
import type { CreativeView } from "@/lib/creative/view"
import { Button, Pill } from "./ui"
import "./creative.css"

export function CreativeWhy({ view, label = "headline", busy, onSwap, onImprove, onUseImproved, compact = false }: {
  view: CreativeView | null | undefined
  /** "headline" (social, Meta) or "opening line". */
  label?: string
  /** Which action is running: "swap:<i>" | "improve" | "use". */
  busy?: string | null
  onSwap?: (i: number) => void
  /** Waiting posts only. */
  onImprove?: () => void
  onUseImproved?: () => void
  compact?: boolean
}) {
  if (!view && !onImprove) return null
  const scored = !!view && view.chips.length > 0
  return (
    <section className={`xc-why${compact ? " compact" : ""}`} aria-label="Why this works">
      {scored && view && (
        <>
          <div className="xc-why__h">
            <span className="ax-eb">Why this works</span>
            <Pill tone={view.belowBar ? "warn" : "ok"}>{view.total.toFixed(1)} / 10</Pill>
          </div>
          <div className="xc-chips">
            {view.trigger && <span className="xc-chip trig">{view.trigger}</span>}
            {view.share !== null && <span className="xc-chip">Worth saving or sending<b>{view.share}</b></span>}
            {view.chips.map((c) => <span key={c.label} className="xc-chip">{c.label}<b>{c.score}</b></span>)}
          </div>
          {view.reason && <p className="xc-reason"><b>Why I picked this {label}:</b> {view.reason}</p>}
          {view.belowBar && <p className="xc-note">This one can be stronger. Tap “Improve this post” below and I’ll sharpen it.</p>}
        </>
      )}
      {view?.visual && (
        <p className="xc-reason"><b>Picture idea ({view.visual.layout}):</b> {view.visual.direction}</p>
      )}
      {!!view?.options.length && onSwap && (
        <div className="xc-opts">
          <span className="ax-eb">Try another {label}</span>
          {view.options.map((o, i) => (
            <button key={`${o.headline}:${i}`} type="button" className="xc-opt" onClick={() => onSwap(i)} disabled={!!busy} aria-busy={busy === `swap:${i}` || undefined}>
              <span className="xc-opt__t">{busy === `swap:${i}` ? "Redrawing" : o.headline}</span>
              {o.total > 0 && <span className="xc-opt__s">{o.total.toFixed(1)}</span>}
            </button>
          ))}
        </div>
      )}
      {view?.improved && onUseImproved ? (
        <div className="xc-imp">
          <div className="xc-why__h">
            <span className="ax-eb">A stronger version is ready</span>
            {view.improved.total > 0 && <Pill tone="ok">{view.improved.total.toFixed(1)} / 10</Pill>}
          </div>
          <div className="xc-imp__b">
            {view.improved.image && <img className="xc-imp__img" src={view.improved.image} alt={view.improved.headline} />}
            <div className="xc-imp__t">
              <b>{view.improved.headline}</b>
              <p>{view.improved.text}</p>
              {view.improved.reason && <p className="xc-reason">{view.improved.reason}</p>}
            </div>
          </div>
          <div className="xc-imp__a">
            <Button size="sm" variant="primary" loading={busy === "use"} disabled={!!busy && busy !== "use"} onClick={onUseImproved}>Use this version</Button>
            {onImprove && <Button size="sm" variant="ghost" loading={busy === "improve"} disabled={!!busy && busy !== "improve"} onClick={onImprove}>Write another</Button>}
          </div>
        </div>
      ) : onImprove ? (
        <div className="xc-imp__a">
          <Button size="sm" loading={busy === "improve"} disabled={!!busy && busy !== "improve"} onClick={onImprove}>{busy === "improve" ? "Writing a stronger version" : "Improve this post"}</Button>
        </div>
      ) : null}
    </section>
  )
}

// "Works with the tools you already use" (homepage, under the hero, 2026-11-28). A slow CSS-only
// marquee of the tools Alphaa really connects to (list + sources in tool-logos.ts). Nominative
// use only: the footnote says the names and logos belong to their owners and that we aren't
// affiliated. Never call them partners, certified or official.
// Server component, no JS: screen readers get one plain list; the moving strip is aria-hidden.
// With prefers-reduced-motion the strip stops and wraps into a static row (logo-strip.css).
import type { CSSProperties, ReactNode } from "react"
import "./logo-strip.css"
import { TOOL_LOGOS, type ToolLogo } from "./tool-logos"

function Item({ t }: { t: ToolLogo }) {
  return (
    <li className="lg-item" style={t.hex ? ({ "--lg-hex": t.hex } as CSSProperties) : undefined}>
      {t.d ? (
        <svg className="lg-mark" viewBox="0 0 24 24" width="20" height="20" focusable="false"><path d={t.d} /></svg>
      ) : (
        <span className="lg-mark lg-mark--text">{t.name.charAt(0)}</span>
      )}
      <span className="lg-name">{t.name}</span>
    </li>
  )
}

export function ToolLogos({ mark }: { mark?: ReactNode }) {
  return (
    <>
      <p className="v3-kicker lg-kicker">Works with the tools you already use{mark}</p>
      <ul className="lg-sr">{TOOL_LOGOS.map((t) => <li key={t.name}>{t.name}</li>)}</ul>
      <div className="lg-marquee" aria-hidden="true">
        <div className="lg-track">
          <ul className="lg-group">{TOOL_LOGOS.map((t) => <Item key={t.name} t={t} />)}</ul>
          <ul className="lg-group lg-group--dup">{TOOL_LOGOS.map((t) => <Item key={t.name} t={t} />)}</ul>
        </div>
      </div>
    </>
  )
}

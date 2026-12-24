// "Works with the tools you already use" (homepage, under the hero, 2026-11-28). A slow CSS-only
// marquee of the tools Agent Winnie really connects to (list + sources in tool-logos.ts). Nominative
// use only: the unnumbered line under the homepage Notes says the names and logos belong to their owners and that we aren't
// affiliated. Never call them partners, certified or official.
// Server component, no JS: screen readers get one plain list; the moving strip is aria-hidden.
// With prefers-reduced-motion the strip stops and wraps into a static row (logo-strip.css).
import "./logo-strip.css"
import "./tool-logos.css"
import { TOOL_LOGOS, type ToolLogo } from "./tool-logos"

function Item({ t }: { t: ToolLogo }) {
  return <li className={t.mark && `lg-m lg-${t.mark}`}>{t.name}{t.soon && <small> Coming soon</small>}</li>
}

export function ToolLogos() {
  return (
    <>
      <ul className="lg-sr">{TOOL_LOGOS.map((t) => <li key={t.name}>{t.name}{t.soon ? ", coming soon" : ""}</li>)}</ul>
      <div className="lg-marquee" aria-hidden="true">
        <div className="lg-track">
          <ul className="lg-group">{TOOL_LOGOS.map((t) => <Item key={t.name} t={t} />)}</ul>
          <ul className="lg-group lg-group--dup">{TOOL_LOGOS.map((t) => <Item key={t.name} t={t} />)}</ul>
        </div>
      </div>
    </>
  )
}

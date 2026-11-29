"use client"

import type { ReactNode } from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import type { Block, Chip } from "@/lib/agent/types"
import { mdToHtml } from "@/lib/markdown"
import { gradeContent } from "@/lib/content-grade"
import dynamic from "next/dynamic"
import { DRAFT_SAVED_EVENT, type DraftSavedDetail } from "@/components/editor/events"
import { GradeCard } from "@/components/editor/GradeCard"
import { ENGINE_LABEL } from "@/lib/agent/types"
import { PlatformIcon } from "@/components/brand/PlatformIcon"
import { PLATFORM_NAME } from "@/lib/connector/platforms"
import { answerExcerpt, wholeAnswer } from "@/lib/answer-text"

const DraftEditor = dynamic(() => import("@/components/editor/DraftEditor").then((m) => m.DraftEditor), { ssr: false })

// ── helpers ────────────────────────────────────────────────────────────────

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Wrap the business name (solid black) and named competitors (grey) in <mark>. `answer` is
 *  already plain text (lib/answer-text.ts). */
function highlight(answer: string, you: string, them: string[]): string {
  let html = escapeHtml(answer)
  const youRe = you.trim().length > 2 ? new RegExp(escapeRe(escapeHtml(you.trim())), "gi") : null
  if (youRe) html = html.replace(youRe, (m) => `<mark>${m}</mark>`)
  for (const t of them) {
    if (!t || t.trim().length < 3 || (you && t.toLowerCase() === you.toLowerCase())) continue
    const re = new RegExp(`(?<!<mark[^>]*>)${escapeRe(escapeHtml(t.trim()))}`, "gi")
    html = html.replace(re, (m) => `<mark class="ag-them">${m}</mark>`)
  }
  return html
}

// ── text with typewriter ───────────────────────────────────────────────────

export function TextBlock({
  text,
  big,
  typing,
  onDone,
}: {
  text: string
  big?: boolean
  typing: boolean
  onDone?: () => void
}) {
  const [shown, setShown] = useState(typing && !reduced() ? "" : text)
  const done = useRef(false)
  useEffect(() => {
    const finish = () => {
      setShown(text)
      if (!done.current) {
        done.current = true
        onDone?.()
      }
    }
    if (!typing || reduced() || document.hidden) return finish()
    // Typed by the clock, not by counting ticks: a browser slows timers in a background tab,
    // which used to leave a bubble sitting on its first word ("Here"). A hidden page gets the
    // whole line at once.
    const speed = text.length > 160 ? 6 : 12
    const t0 = performance.now()
    const id = window.setInterval(() => {
      const i = Math.floor((performance.now() - t0) / speed)
      if (i >= text.length) {
        window.clearInterval(id)
        finish()
      } else setShown(text.slice(0, i))
    }, speed)
    const onHide = () => {
      if (!document.hidden) return
      window.clearInterval(id)
      finish()
    }
    document.addEventListener("visibilitychange", onHide)
    return () => {
      window.clearInterval(id)
      document.removeEventListener("visibilitychange", onHide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, typing])
  const live = typing && shown.length < text.length
  // Model-written replies can carry Markdown **bold**: show it bold, never the asterisks
  // (while typing, a half-written pair is just hidden).
  return <p className={`${big ? "ag-big" : ""} ${live ? "ag-caret" : ""}`.trim()}>{live ? shown.replace(/\*\*/g, "") : boldMarkdown(text)}</p>
}

function boldMarkdown(text: string): ReactNode {
  if (!text.includes("**")) return text
  const parts = text.split(/\*\*([^*\n]+?)\*\*/g)
  return parts.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part.replace(/\*\*/g, "")))
}

// ── steps ──────────────────────────────────────────────────────────────────

export function StepsBlock({ items, done, ticker }: { items: string[]; done?: number; ticker?: string[][] }) {
  const n = done ?? items.length
  const lines = n < items.length ? ticker?.[n] ?? [] : []
  const [tick, setTick] = useState(0)
  const [secs, setSecs] = useState(0)
  useEffect(() => setTick(0), [n])
  useEffect(() => {
    if (n >= items.length || !ticker) return
    const id = window.setInterval(() => {
      setTick((t) => t + 1)
      setSecs((s) => s + 2)
    }, 2000)
    return () => window.clearInterval(id)
  }, [n, items.length, ticker])
  return (
    <div className="ag-steps">
      {items.map((t, i) => {
        const state = i < n ? "done" : i === n ? "doing" : "todo"
        return (
          <div key={i} className={`ag-step ag-step--${state}`}>
            <span className="ag-step__ic">{state === "done" ? "✓" : ""}</span>
            <span>
              <span dangerouslySetInnerHTML={{ __html: t }} />
              {state === "doing" && lines.length > 0 && (
                <small key={tick} className="ag-step__live">{lines[tick % lines.length]}</small>
              )}
            </span>
          </div>
        )
      })}
      {ticker && n < items.length && secs >= 6 && <div className="ag-steps__time">{secs}s · still working</div>}
    </div>
  )
}

// ── verdicts ───────────────────────────────────────────────────────────────

const VERDICT_TEXT = {
  found: "Named you",
  partial: "Sometimes",
  missing: "Didn’t name you",
  unknown: "Not checked yet",
} as const

export function VerdictsBlock({ items }: { items: Extract<Block, { kind: "verdicts" }>["items"] }) {
  return (
    <div className="ag-verdicts">
      {items.map((v) => (
        <div key={v.engine} className={`ag-v ag-v--${v.state}`}>
          <div className="ag-v__n">{ENGINE_LABEL[v.engine]}</div>
          <div className="ag-v__s">{VERDICT_TEXT[v.state]}</div>
          {v.note && <div className="ag-v__w">{v.note}</div>}
        </div>
      ))}
    </div>
  )
}

// ── AI answer card ─────────────────────────────────────────────────────────

export function AnswerBlock(b: Extract<Block, { kind: "answer" }>) {
  const [open, setOpen] = useState(false)
  // Plain words only (no markdown links or citation marks), and never a half sentence: an answer
  // cut off by the AI's length limit ends at its last full sentence, and the short version
  // shown first ends on a sentence or a line.
  const full = useMemo(() => wholeAnswer(b.answer), [b.answer])
  const excerpt = useMemo(() => answerExcerpt(full), [full])
  const long = excerpt.length < full.length
  const html = useMemo(() => highlight(open || !long ? full : excerpt, b.businessName, b.mentioned), [open, long, full, excerpt, b.businessName, b.mentioned])
  return (
    <div className="ag-gpt">
      <div className="ag-gpt__q">
        <span>
          Asked <b>{ENGINE_LABEL[b.engine]}</b>
        </span>
        <span>as a customer would</span>
      </div>
      <div style={{ fontWeight: 500 }}>“{b.query}”</div>
      <div className="ag-gpt__body ag-gpt__body--open" dangerouslySetInnerHTML={{ __html: html }} />
      {long && !open && (
        <button className="ag-gpt__more" onClick={() => setOpen(true)}>
          Show the full answer
        </button>
      )}
      {b.sources && b.sources.length > 0 && (
        <div className="ag-gpt__src">
          Sources it used:{" "}
          {b.sources.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      )}
      <div className={`ag-gpt__you ${b.appeared ? "ag-gpt__you--ok" : ""}`}>
        {b.businessName || "You"}: {b.appeared ? "named" : "not mentioned"}
      </div>
    </div>
  )
}

// ── sources ────────────────────────────────────────────────────────────────

export function SourcesBlock({ items, title, collapseOk, limit, fold: folded }: { items: Extract<Block, { kind: "sources" }>["items"]; title?: string; collapseOk?: boolean; limit?: number; fold?: boolean }) {
  const [open, setOpen] = useState(false)
  // The whole list behind its title line (long public pages): one tap opens it.
  const [shut, setShut] = useState(!!folded)
  if (folded && shut) {
    return (
      <div className="ag-sources">
        <button type="button" className="ag-src ag-src--fold ag-src--more" onClick={() => setShut(false)} aria-expanded={false}>
          <span className="ag-src__t">{title ?? `${items.length} items`}</span>
          <span className="ag-src__a">Show</span>
        </button>
      </div>
    )
  }
  const okCount = items.filter((s) => s.ok).length
  const fold = !!collapseOk && !open && okCount >= 2
  const cut = !!limit && !open && items.length > limit
  const shown = cut ? items.slice(0, limit) : fold ? items.filter((s) => !s.ok) : items
  return (
    <div className="ag-sources">
      {title && <div className="ag-sources__h">{title}</div>}
      {shown.map((s, i) => {
        const unknown = !s.ok && s.status.toLowerCase().includes("check")
        const some = s.mark === "some"
        const cls = `ag-src ${s.ok ? "ag-src--ok" : some ? "ag-src--some" : unknown ? "ag-src--unknown" : collapseOk ? "ag-src--bad" : ""}`
        const inner = (
          <>
            <span className="ag-src__ic" role="img" aria-label={s.ok ? "Yes" : some ? "Partly" : unknown ? "Unknown" : "No"}>{s.ok ? "✓" : some ? "" : unknown ? "?" : "✕"}</span>
            <span className="ag-src__t">
              {s.name}
              {s.detail && <small>{s.detail}</small>}
            </span>
            <span className="ag-src__a">{s.status}</span>
          </>
        )
        return s.href ? (
          <a key={i} className={cls} href={s.href} target="_blank" rel="noopener noreferrer">
            {inner}
          </a>
        ) : (
          <div key={i} className={cls}>
            {inner}
          </div>
        )
      })}
      {!!limit && items.length > limit && (
        <button type="button" className="ag-src ag-src--fold ag-src--more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="ag-src__t">{open ? "Show fewer" : `Show all ${items.length}`}</span>
          <span className="ag-src__a">{open ? "Hide" : "Show"}</span>
        </button>
      )}
      {!limit && collapseOk && okCount >= 2 && (
        <button type="button" className="ag-src ag-src--fold" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="ag-src__ic">✓</span>
          <span className="ag-src__t">{open ? "Hide what’s already right" : `${okCount} already right`}</span>
          <span className="ag-src__a">{open ? "Hide" : "Show"}</span>
        </button>
      )}
    </div>
  )
}

export function CtaBlock({ chip, sub, disabled, onPick }: { chip: Chip; sub?: string; disabled?: boolean; onPick: (c: Chip) => void }) {
  return (
    <div className="ag-cta">
      <button type="button" className="ag-cta__btn" disabled={disabled} onClick={() => onPick(chip)}>{chip.label}</button>
      {sub && <p className="ag-cta__sub">{sub}</p>}
    </div>
  )
}

// ── stat / doc / diff / receipt ────────────────────────────────────────────

export function StatBlock({ value, label }: { value: string; label: string }) {
  return (
    <div className="ag-stat">
      <span className="ag-stat__n">{value}</span>
      <span className="ag-stat__l">{label}</span>
    </div>
  )
}

export function DocBlock({
  b,
  onEdit,
}: {
  b: Extract<Block, { kind: "doc" }>
  onEdit?: (docId: string, text: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(b.text ?? "")
  const [title, setTitle] = useState(b.title)
  // A saved website draft opens the full editor; its saves (from here or any other view) update this card.
  const saved = !!(b.draftId && b.editable && !b.html)
  const [editor, setEditor] = useState(false)
  useEffect(() => {
    if (!saved) return
    const h = (e: Event) => {
      const d = (e as CustomEvent<DraftSavedDetail>).detail
      if (d?.draftId !== b.draftId) return
      setText(d.markdown); setTitle(d.title)
      if (b.docId) onEdit?.(b.docId, d.markdown)
    }
    window.addEventListener(DRAFT_SAVED_EVENT, h)
    return () => window.removeEventListener(DRAFT_SAVED_EVENT, h)
  }, [saved, b.draftId, b.docId, onEdit])
  const grade = useMemo(() => (saved && b.markdown ? gradeContent(text) : null), [saved, b.markdown, text])
  const [full, setFull] = useState(false)
  const clamped = !!b.clamp && !full && !editing
  return (
    <div className="ag-doc">
      <div className="ag-doc__h">
        <b>{title}</b>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {b.meta ?? ""}
          {b.editable && b.docId && !b.html && (
            <button
              type="button"
              className="ag-gpt__more"
              style={{ padding: 0 }}
              onClick={() => (saved ? setEditor(true) : setEditing((e) => !e))}
            >
              {editing ? "Done" : "Edit"}
            </button>
          )}
        </span>
      </div>
      {editor && b.draftId && <DraftEditor draftId={b.draftId} onClose={() => setEditor(false)} />}
      {b.image && !editing && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={`ag-doc__img${b.square ? " ag-doc__img--square" : ""}`} src={b.image} alt={b.title} loading="lazy" />
      )}
      {editing && b.docId ? (
        <textarea
          id={`doc-${b.docId}`}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onEdit?.(b.docId!, e.target.value)
          }}
        />
      ) : b.html ? (
        <div className={`ag-doc__b${clamped ? " ag-doc__b--clamp" : ""}`} style={{ whiteSpace: "normal" }} dangerouslySetInnerHTML={{ __html: b.html }} />
      ) : b.markdown ? (
        <div className="ag-doc__b ag-doc__md" dangerouslySetInnerHTML={{ __html: mdToHtml(text, { highlightPlaceholders: true }) }} />
      ) : (
        <div className={`ag-doc__b${clamped ? " ag-doc__b--clamp" : ""}`}>{text}</div>
      )}
      {clamped && (
        <button type="button" className="ag-gpt__more ag-doc__more" onClick={() => setFull(true)}>
          Show more
        </button>
      )}
      {grade && <div style={{ marginTop: 10 }}><GradeCard g={grade} compact onOpen={() => setEditor(true)} /></div>}
    </div>
  )
}

export function DiffBlock(b: Extract<Block, { kind: "diff" }>) {
  const mark = (s: string) =>
    b.highlight && s.toLowerCase().includes(b.highlight.toLowerCase()) ? <mark>{s}</mark> : s
  return (
    <div className="ag-diff">
      <div className="ag-diff__c">
        <div className="ag-diff__k">{b.beforeLabel}</div>
        <ol>{b.before.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>
      <div className="ag-diff__c ag-diff__c--now">
        <div className="ag-diff__k">{b.afterLabel}</div>
        <ol>{b.after.map((s, i) => <li key={i}>{mark(s)}</li>)}</ol>
      </div>
    </div>
  )
}

// ── log: what the agent did, one line that opens to every step ───────────────

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })

export function LogBlock(b: Extract<Block, { kind: "log" }>) {
  const [open, setOpen] = useState(!!b.open)
  return (
    <div className="ag-log">
      <button type="button" className="ag-log__head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="ag-log__ic" aria-hidden>✓</span>
        <span className="ag-log__title">{b.title}</span>
        {b.sub && <span className="ag-log__sub">{b.sub}</span>}
        <span className="ag-log__chev" aria-hidden>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <ol className="ag-log__list">
          {b.items.map((it, i) => (
            <li key={i}>
              <span className="ag-log__text">{it.text}</span>
              <time dateTime={it.at}>{clock(it.at)}</time>
              {it.href && <a href={it.href} target="_blank" rel="noopener noreferrer">See it</a>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function ReceiptBlock(b: Extract<Block, { kind: "receipt" }>) {
  return (
    <div className="ag-receipt">
      <details open>
        <summary>
          {b.title} {b.sub && <span>{b.sub}</span>}
        </summary>
        <ul>{b.items.map((s, i) => <li key={i}>{s}</li>)}</ul>
      </details>
    </div>
  )
}

// ── chips ──────────────────────────────────────────────────────────────────

export function ChipsBlock({
  items,
  onPick,
  disabled,
}: {
  items: Chip[]
  onPick: (chip: Chip) => void
  disabled?: boolean
}) {
  return (
    <div className="ag-chips">
      {items.map((c, i) => (
        <button
          key={i}
          type="button"
          className={`ag-chip ${c.primary || (i === 0 && c.primary !== false) ? "ag-chip--primary" : ""}`}
          disabled={disabled}
          onClick={() => onPick(c)}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}

// ── website platform picker ────────────────────────────────────────────────

export function PlatformsBlock({
  items,
  onPick,
  disabled,
}: {
  items: Extract<Block, { kind: "platforms" }>["items"]
  onPick: (chip: Chip) => void
  disabled?: boolean
}) {
  return (
    <div className="ag-platforms">
      {items.map(({ platform, available }) => (
        <button
          key={platform}
          type="button"
          className="ag-platform"
          disabled={disabled || !available}
          onClick={() => onPick({ label: PLATFORM_NAME[platform], action: { type: "connect", platform } })}
        >
          <PlatformIcon platform={platform} size={30} />
          <span className="ag-platform__name">{PLATFORM_NAME[platform]}</span>
          <span className="ag-platform__sub">{available ? (platform === "wordpress" ? "Free plugin" : "One-click app") : "Coming soon"}</span>
        </button>
      ))}
    </div>
  )
}

// ── inline email ask ───────────────────────────────────────────────────────

export function EmailBlock({
  b,
  onSubmit,
}: {
  b: Extract<Block, { kind: "email" }>
  onSubmit: (email: string, optIn?: boolean, firstName?: string) => Promise<string | null>
}) {
  const [value, setValue] = useState("")
  const [first, setFirst] = useState("")
  const [optIn, setOptIn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  if (sent) return null
  return (
    <form
      className="ag-ask"
      onSubmit={async (e) => {
        e.preventDefault()
        const v = value.trim()
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
          setErr("That doesn’t look like an email address.")
          return
        }
        setBusy(true)
        setErr(null)
        const problem = await onSubmit(v, b.optIn ? optIn : undefined, b.askName ? first.trim() || undefined : undefined)
        setBusy(false)
        if (problem) setErr(problem)
        else setSent(true)
      }}
    >
      <label htmlFor="ag-email">{b.label}</label>
      <div className="ag-ask__row">
        <input
          id="ag-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={b.placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={busy}
        />
        {b.askName && (
          <input
            className="ag-ask__name"
            type="text"
            autoComplete="given-name"
            maxLength={40}
            placeholder="First name (optional)"
            aria-label="First name (optional)"
            value={first}
            onChange={(e) => setFirst(e.target.value)}
            disabled={busy}
          />
        )}
        <button className="ag-pill ag-pill--blue" type="submit" disabled={busy}>
          {busy ? "Sending…" : b.cta}
        </button>
      </div>
      {err && <div className="ag-error">{err}</div>}
      {b.optIn && (
        <label className="ag-optin">
          <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} disabled={busy} />
          <span>{b.optIn}</span>
        </label>
      )}
      <p className="ag-ask__fine">{b.fine}</p>
    </form>
  )
}

// ── inline multi-field form (web person, review request, review link) ──────

export function FormBlock({
  b,
  onSubmit,
}: {
  b: Extract<Block, { kind: "form" }>
  onSubmit: (formId: string, values: Record<string, string | boolean>) => Promise<string | null>
}) {
  const [values, setValues] = useState<Record<string, string | boolean>>(() =>
    Object.fromEntries(b.fields.map((f) => [f.name, f.type === "checkbox" ? f.value === "true" : f.value ?? ""]))
  )
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [files, setFiles] = useState<Record<string, File[]>>({})
  if (sent) return null
  return (
    <form
      className="ag-ask ag-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const missing = b.fields.find((f) => f.required && (f.type === "checkbox" ? !values[f.name] : f.type === "file" ? !files[f.name]?.length : !String(values[f.name] ?? "").trim()))
        if (missing) {
          setErr(missing.type === "checkbox" ? "Tick the box to confirm." : missing.type === "file" ? "Choose a file first." : `Add ${missing.label.toLowerCase()}.`)
          return
        }
        setBusy(true)
        setErr(null)
        // File fields: upload each file first, then send the returned ids on with the form.
        const sendValues = { ...values }
        for (const f of b.fields.filter((x) => x.type === "file" && x.upload)) {
          const ids: string[] = []
          for (const file of files[f.name] ?? []) {
            const fd = new FormData()
            fd.append("file", file)
            const r = await fetch(f.upload!, { method: "POST", body: fd }).catch(() => null)
            const data = (await r?.json().catch(() => ({}))) as { id?: string; error?: string } | undefined
            if (!r?.ok || !data?.id) {
              setBusy(false)
              setErr(data?.error ?? `${file.name} didn’t upload. Try again.`)
              return
            }
            ids.push(data.id)
          }
          sendValues[f.name] = ids.join(",")
        }
        const problem = await onSubmit(b.formId, sendValues)
        setBusy(false)
        if (problem) setErr(problem)
        else setSent(true)
      }}
    >
      {b.fields.map((f) => {
        const id = `${b.formId}-${f.name}`
        if (f.type === "checkbox") {
          return (
            <label key={f.name} htmlFor={id} className="ag-form__check">
              <input id={id} type="checkbox" checked={!!values[f.name]} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.checked }))} disabled={busy} />
              <span>{f.label}</span>
            </label>
          )
        }
        if (f.type === "file") {
          return (
            <div key={f.name} className="ag-form__field">
              <label htmlFor={id}>{f.label}</label>
              <input id={id} type="file" accept={f.accept} multiple={f.multiple} onChange={(e) => setFiles((v) => ({ ...v, [f.name]: Array.from(e.target.files ?? []) }))} disabled={busy} />
            </div>
          )
        }
        if (f.type === "textarea") {
          return (
            <div key={f.name} className="ag-form__field">
              <label htmlFor={id}>{f.label}</label>
              <textarea id={id} rows={8} placeholder={f.placeholder} value={String(values[f.name] ?? "")} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} disabled={busy} />
            </div>
          )
        }
        return (
          <div key={f.name} className="ag-form__field">
            <label htmlFor={id}>{f.label}</label>
            <input
              id={id}
              type={f.type}
              inputMode={f.type === "email" ? "email" : f.type === "tel" ? "tel" : f.type === "url" ? "url" : undefined}
              placeholder={f.placeholder}
              value={String(values[f.name] ?? "")}
              onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              disabled={busy}
            />
          </div>
        )
      })}
      <button className="ag-pill ag-pill--blue" type="submit" disabled={busy}>{busy ? "I’m on it…" : b.cta}</button>
      {err && <div className="ag-error">{err}</div>}
      {b.fine && <p className="ag-ask__fine">{b.fine}</p>}
    </form>
  )
}

export function Typing() {
  return (
    <div className="ag-msg">
      <div className="ag-msg__av ag-msg__av--orb" aria-hidden="true" />
      <div className="ag-typing">
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}

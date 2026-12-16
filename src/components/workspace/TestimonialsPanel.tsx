"use client"

// Reviews → "Customer quotes" (lib/reputation/testimonials ← /api/workspace/testimonials): the
// quotes the owner has collected, whether the customer said yes to being quoted, add one, mark the
// OK granted, or withdraw it. Only quotes with the customer's OK are ever used, word for word.
import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import type { Consent, Testimonial } from "@/lib/reputation/testimonials-rules"
import { toast } from "@/lib/workspace/events"
import { Button, EmptyState, Field, Glyph, Pill, SectionHeader, Select, Skeleton, TextArea, TextInput } from "./ui"

const SOURCES = ["Google review", "Email", "Phone call", "Text message", "In person", "Social media", "Other"]
const today = () => new Date().toISOString().slice(0, 10)
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })

type Reply = { testimonials?: Testimonial[]; testimonial?: Testimonial; error?: string }

export function TestimonialsPanel() {
  const [list, setList] = useState<Testimonial[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [f, setF] = useState({ quote: "", name: "", source: SOURCES[0], date: today(), consent: "asked" as Consent })

  async function load() {
    const r = await fetch("/api/workspace/testimonials").catch(() => null)
    const d = (await r?.json().catch(() => null)) as Reply | null
    if (!r?.ok || !d?.testimonials) return setFailed(true)
    setFailed(false); setList(d.testimonials)
  }
  useEffect(() => { void load() }, [])

  async function post(body: object, key: string): Promise<boolean> {
    setBusy(key)
    const r = await fetch("/api/workspace/testimonials", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
    const d = (await r?.json().catch(() => null)) as Reply | null
    setBusy(null)
    if (!r?.ok || !d?.testimonial) { const m = friendlyError(d?.error, "That didn’t save. Nothing changed. Try again in a minute."); setErr(m); toast(m); return false }
    setErr(null)
    const t = d.testimonial
    setList((l) => [t, ...(l ?? []).filter((x) => x.id !== t.id)].sort((a, b) => b.savedAt.localeCompare(a.savedAt)))
    return true
  }

  async function save() {
    const ok = await post({ op: "save", quote: f.quote, name: f.name || null, source: f.source, date: f.date, consent: f.consent }, "save")
    if (!ok) return
    toast("Saved")
    setF({ quote: "", name: "", source: SOURCES[0], date: today(), consent: "asked" })
    setOpen(false)
  }

  const usable = (list ?? []).filter((t) => t.consent === "granted" && !t.withdrawn).length

  return (
    <section aria-label="Customer quotes">
      <SectionHeader title="Customer quotes" sub="Words your customers said about you. I only use a quote when the customer said yes, and I never change it." end={<Button size="sm" variant={list?.length ? undefined : "primary"} onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Add a quote"}</Button>} />

      {open && (
        <div className="ax-card xp-tform">
          <Field label="What they said" hint="Paste their own words."><TextArea value={f.quote} maxLength={1200} onChange={(e) => setF({ ...f, quote: e.target.value })} /></Field>
          <Field label="Their name" optional hint="First name and initial is fine."><TextInput value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Where it came from"><Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} options={SOURCES.map((s) => ({ value: s, label: s }))} /></Field>
          <Field label="Date"><TextInput type="date" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Did they say yes to being quoted?"><Select value={f.consent} onChange={(e) => setF({ ...f, consent: e.target.value as Consent })} options={[{ value: "granted", label: "Yes, they agreed" }, { value: "asked", label: "Not yet, I asked" }]} /></Field>
          {err && <p className="ax-note" role="alert">{err}</p>}
          <div><Button variant="primary" loading={busy === "save"} disabled={f.quote.trim().length < 15} onClick={() => void save()}>Save this quote</Button></div>
        </div>
      )}

      {failed && !list ? (
        <EmptyState icon={<Glyph name="inbox" size={22} />} title="Your quotes are one tap away" text="They didn’t load, and that’s on my side." actions={<Button onClick={() => void load()}>Try again</Button>} />
      ) : !list ? (
        <Skeleton kind="tile" />
      ) : list.length === 0 ? (
        !open && <EmptyState icon={<Glyph name="inbox" size={22} />} title="No customer quotes yet" text="Add one a customer sent you. Once they’ve said yes, I can use it on your site, in ads and in posts." actions={<Button variant="primary" onClick={() => setOpen(true)}>Add a quote</Button>} />
      ) : (
        <>
          <p className="ax-note">{usable} of {list.length} can be used. The rest wait for the customer’s yes.</p>
          <div className="xp-stack">
            {list.map((t) => (
              <article key={t.id} className="xp-rev">
                <p className="xp-rev__c">“{t.quote}”</p>
                <p className="ax-note" style={{ overflowWrap: "anywhere" }}>{[t.name, t.source, day(t.date)].filter(Boolean).join(" · ")}</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {t.withdrawn ? <Pill tone="bad">Withdrawn</Pill> : t.consent === "granted" ? <Pill tone="ok" dot>They said yes</Pill> : t.consent === "asked" ? <Pill tone="warn">Waiting for their yes</Pill> : <Pill tone="idle">Not asked yet</Pill>}
                  {!t.withdrawn && t.consent !== "granted" && <Button size="sm" variant="primary" loading={busy === t.id} onClick={() => void post({ op: "consent", id: t.id, consent: "granted" }, t.id).then((ok) => ok && toast("Marked as yes. I can use it now."))}>They said yes</Button>}
                  {!t.withdrawn && <Button size="sm" loading={busy === `w${t.id}`} onClick={() => void post({ op: "consent", id: t.id, withdrawn: true }, `w${t.id}`).then((ok) => ok && toast("Withdrawn. I won’t use it again."))}>Withdraw</Button>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

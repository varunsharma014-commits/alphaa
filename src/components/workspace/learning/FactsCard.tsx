"use client"

import { useEffect, useRef, useState } from "react"
import { Button, Field, Pill, Select, SettingsSection, Skeleton, TextInput, useConfirm } from "@/components/workspace/ui"
import { useCan } from "@/components/workspace/role"
import { toast } from "@/lib/workspace/events"
import { friendlyError } from "@/lib/errors"
import { FACT_KINDS, dateText, kindName, type Fact, type FactKind, type KeyDate } from "@/lib/learning/facts-rules"
import "./learning.css"

// Settings → Your business → "What I know about your business" (lib/learning/facts.ts): every
// fact I use when I write, where it came from, and the owner's own key dates. View, edit, delete,
// add. A fact the owner types or corrects always wins over what the website or profile says.

type Data = { facts: Fact[]; dates: KeyDate[]; reading?: boolean; said?: string; error?: string }
const SOURCE: Record<Fact["source"], string> = { owner: "You told me", profile: "From your profile", site: "From your website" }
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

async function call(body: object): Promise<Data | null> {
  const res = await fetch("/api/workspace/facts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
  const d = (await res?.json().catch(() => null)) as Data | null
  if (!res?.ok) { toast(friendlyError(d?.error, "save")); return null }
  if (d?.said) toast(d.said)
  return d
}

function FactRow({ f, canEdit, onChange }: { f: Fact; canEdit: boolean; onChange: (d: Data) => void }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(f.value)
  const [busy, setBusy] = useState(false)
  const { confirm, node } = useConfirm()

  async function save() {
    if (!value.trim() || value.trim() === f.value) return setEditing(false)
    setBusy(true)
    const d = await call({ op: "edit", id: f.id, value: value.trim() })
    setBusy(false)
    if (d) { onChange(d); setEditing(false) }
  }
  async function remove() {
    if (!(await confirm({ title: "Delete this fact?", text: `“${f.label}: ${f.value}”. I’ll stop using it. If a draft needs it again, I’ll ask.`, confirmLabel: "Delete", danger: true }))) return
    setBusy(true)
    const d = await call({ op: "delete", id: f.id })
    setBusy(false)
    if (d) onChange(d)
  }

  return (
    <div className="xl-fact">
      {node}
      <div className="xl-fact__b">
        <div className="xl-fact__l">{f.label}</div>
        {editing ? (
          <TextInput value={value} onChange={(e) => setValue(e.target.value)} aria-label={f.label} autoFocus disabled={busy} onKeyDown={(e) => { if (e.key === "Enter") void save(); if (e.key === "Escape") { setValue(f.value); setEditing(false) } }} />
        ) : (
          <div className="xl-fact__v">{f.value}</div>
        )}
        <div className="xl-fact__m">{SOURCE[f.source]}{f.answered ? ` · it answered ${f.answered}` : f.from && f.source === "owner" ? ` · from ${f.from}` : ""}</div>
      </div>
      {canEdit && (
        <div className="xl-fact__a">
          {editing ? <Button size="sm" variant="primary" loading={busy} onClick={() => void save()}>Save</Button> : <Button size="sm" onClick={() => setEditing(true)} disabled={busy}>Edit</Button>}
          {editing ? <Button size="sm" variant="ghost" onClick={() => { setValue(f.value); setEditing(false) }} disabled={busy}>Cancel</Button> : <Button size="sm" variant="ghost" onClick={() => void remove()} disabled={busy}>Delete</Button>}
        </div>
      )}
    </div>
  )
}

export function FactsCard() {
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  const [kind, setKind] = useState<FactKind>("hours")
  const [label, setLabel] = useState("")
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [dl, setDl] = useState("")
  const [dm, setDm] = useState("")
  const [dd, setDd] = useState("")
  const canEdit = useCan("settings")
  const polls = useRef(0)

  const load = () => fetch("/api/workspace/facts").then((r) => (r.ok ? r.json() : Promise.reject(new Error("load")))).then((d: Data) => setData(d)).catch(() => setFailed(true))
  useEffect(() => { void load() }, [])
  // First visit: I'm reading the website in the background. Look again a few times.
  useEffect(() => {
    if (!data?.reading || polls.current >= 6) return
    const t = window.setTimeout(() => { polls.current++; void load() }, 5000)
    return () => window.clearTimeout(t)
  }, [data])

  const ex = FACT_KINDS.find((k) => k.kind === kind)
  async function add() {
    if (!value.trim()) return toast("Type the fact first, then save it.")
    setBusy("add")
    const d = await call({ op: "add", kind, label: label.trim() || kindName(kind), value: value.trim() })
    setBusy(null)
    if (d) { setData(d); setLabel(""); setValue(""); setAdding(false) }
  }
  async function addDate() {
    const month = Number(dm), day = Number(dd)
    if (!dl.trim() || !month || !day) return toast("Tell me what the date is, then pick the month and day.")
    setBusy("date")
    const d = await call({ op: "date_add", label: dl.trim(), month, day })
    setBusy(null)
    if (d) { setData(d); setDl(""); setDm(""); setDd("") }
  }
  async function reread() {
    setBusy("reread")
    const d = await call({ op: "reread" })
    setBusy(null)
    if (d) setData(d)
  }

  const facts = data?.facts ?? []
  const groups = FACT_KINDS.map((k) => ({ ...k, rows: facts.filter((f) => f.kind === k.kind) })).filter((g) => g.rows.length)

  return (
    <SettingsSection
      id="facts"
      title="What I know about your business"
      text="The facts I use when I write: hours, prices, your team, your policies. When you fill in a [bracket] in a draft or correct me, I save it here so I never ask twice."
      footer={canEdit && data ? <Button size="sm" variant="ghost" loading={busy === "reread"} onClick={() => void reread()}>Read my website again</Button> : undefined}
    >
      {failed ? (
        <p className="xl-mut" role="alert">I couldn’t load this just now. Refresh the page to try again.</p>
      ) : !data ? (
        <><Skeleton kind="row" /><Skeleton kind="row" /><Skeleton kind="row" /></>
      ) : (
        <div className="xl-stack">
          {data.reading && <div className="xl-row"><Pill tone="info" dot>Reading your website</Pill><span className="xl-mut">About a minute. Facts land here as I find them.</span></div>}
          {groups.length === 0 && !data.reading && <p className="xl-mut">Add your hours, a price or your service area, and I’ll use them in every draft from now on.</p>}
          {groups.length > 0 && (
            <div className="xl-list">
              {groups.map((g) => (
                <div key={g.kind} className="xl-list">
                  <div className="xl-group">{g.name}</div>
                  {g.rows.map((f) => <FactRow key={`${f.id}:${f.value}`} f={f} canEdit={canEdit} onChange={setData} />)}
                </div>
              ))}
            </div>
          )}

          {canEdit && (adding ? (
            <div className="xl-form">
              <Field label="What kind of fact?"><Select value={kind} onChange={(e) => setKind(e.target.value as FactKind)} options={FACT_KINDS.map((k) => ({ value: k.kind, label: k.name }))} /></Field>
              <Field label="What is it?" optional hint="A few words, like “Price of a furnace tune-up”."><TextInput value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kindName(kind)} maxLength={90} /></Field>
              <Field label="The fact"><TextInput value={value} onChange={(e) => setValue(e.target.value)} placeholder={ex?.example} maxLength={300} onKeyDown={(e) => { if (e.key === "Enter") void add() }} /></Field>
              <div className="xl-row">
                <Button variant="primary" loading={busy === "add"} onClick={() => void add()}>Save it</Button>
                <Button variant="ghost" onClick={() => setAdding(false)} disabled={busy === "add"}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="xl-row"><Button onClick={() => setAdding(true)}>Add a fact</Button></div>
          ))}

          <div className="xl-list">
            <div className="xl-group">Your key dates</div>
            <p className="xl-mut">Add your anniversary, a yearly sale or a local event, and I’ll plan a post two to three weeks ahead. Public holidays and your busy seasons are already on my calendar.</p>
            {data.dates.map((d) => (
              <div key={d.id} className="xl-fact">
                <div className="xl-fact__b"><div className="xl-fact__v">{d.label}</div><div className="xl-fact__m">{dateText(d)}, every year</div></div>
                {canEdit && <div className="xl-fact__a"><Button size="sm" variant="ghost" onClick={async () => { const r = await call({ op: "date_delete", id: d.id }); if (r) setData(r) }}>Delete</Button></div>}
              </div>
            ))}
            {canEdit && (
              <div className="xl-date">
                <Field label="What is it?"><TextInput value={dl} onChange={(e) => setDl(e.target.value)} placeholder="Our anniversary sale" maxLength={80} /></Field>
                <Field label="Month"><Select value={dm} onChange={(e) => setDm(e.target.value)} placeholder="Month" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></Field>
                <Field label="Day"><TextInput value={dd} onChange={(e) => setDd(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="12" inputMode="numeric" /></Field>
              </div>
            )}
            {canEdit && <div className="xl-row"><Button loading={busy === "date"} onClick={() => void addDate()}>Add the date</Button></div>}
          </div>
        </div>
      )}
    </SettingsSection>
  )
}

"use client"

import { useEffect, useRef, useState } from "react"
import { Button, Pill, SettingsSection, Skeleton } from "@/components/workspace/ui"
import { useCan } from "@/components/workspace/role"
import { toast } from "@/lib/workspace/events"
import { friendlyError } from "@/lib/errors"
import "./learning.css"

// "I noticed…" (lib/learning): style rules I distilled from the owner's own edits and feedback,
// each backed by 2 or more of them. A new rule is a suggestion: nothing changes in my writing
// until the owner taps Keep. Don't do that = dropped, never proposed again. `LearnedRulesCard` sits in Settings → Your business (under "How I
// write"); `NoticedCard` shows once on the Briefing when there is something new.

type Rule = { id: string; rule: string; noticed: string; status: "new" | "kept" | "off"; count: number; at: string }
type Data = { rules: Rule[]; card?: boolean; edits?: number; lastRun?: string | null; said?: string; error?: string }

async function post(body: object): Promise<Data | null> {
  const res = await fetch("/api/workspace/learning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
  const d = (await res?.json().catch(() => null)) as Data | null
  if (!res?.ok) { toast(friendlyError(d?.error, "save")); return null }
  if (d?.said) toast(d.said)
  return d
}

function RuleRow({ r, canEdit, onChange }: { r: Rule; canEdit: boolean; onChange: (rules: Rule[]) => void }) {
  const [busy, setBusy] = useState<"keep" | "off" | null>(null)
  async function decide(op: "keep" | "off") {
    setBusy(op)
    const d = await post({ op, id: r.id })
    setBusy(null)
    if (d) onChange(d.rules)
  }
  return (
    <div className={`xl-rule${r.status === "off" ? " off" : ""}`}>
      <div className="xl-rule__n">{r.noticed}</div>
      <div className="xl-rule__r">{r.status === "off" ? "I don’t do this." : r.status === "new" ? `My suggestion: ${r.rule}` : `So now: ${r.rule}`}</div>
      <div className="xl-row">
        {r.status === "kept" && <Pill tone="ok" dot>Kept</Pill>}
        {r.status === "off" && <Pill tone="idle">Turned off</Pill>}
        {canEdit && r.status !== "kept" && <Button size="sm" variant={r.status === "new" ? "primary" : "secondary"} loading={busy === "keep"} disabled={!!busy} onClick={() => void decide("keep")}>{r.status === "off" ? "Use it after all" : "Keep"}</Button>}
        {canEdit && r.status !== "off" && <Button size="sm" variant="ghost" loading={busy === "off"} disabled={!!busy} onClick={() => void decide("off")}>Don’t do that</Button>}
      </div>
    </div>
  )
}

export function LearnedRulesCard() {
  const [data, setData] = useState<Data | null>(null)
  const [busy, setBusy] = useState(false)
  const canEdit = useCan("settings")
  useEffect(() => {
    fetch("/api/workspace/learning").then((r) => (r.ok ? r.json() : null)).then((d: Data | null) => setData(d ?? { rules: [] })).catch(() => setData({ rules: [] }))
  }, [])
  async function run() {
    setBusy(true)
    const d = await post({ op: "run" })
    setBusy(false)
    if (d) setData((cur) => ({ ...(cur ?? {}), rules: d.rules }))
  }
  return (
    <SettingsSection
      id="learned"
      title="What I noticed in your edits"
      text="Each week I compare what I wrote with what you published. When you make the same change in 2 or more drafts, I suggest a rule. I only follow it once you tap Keep."
      footer={canEdit && data ? <Button size="sm" variant="ghost" loading={busy} onClick={() => void run()}>Look at my edits now</Button> : undefined}
    >
      {!data ? (
        <><Skeleton kind="row" /><Skeleton kind="row" /></>
      ) : data.rules.length === 0 ? (
        <p className="xl-mut">I’m watching how you edit. Change a draft before you publish it, or tell me why you deleted one, and I’ll suggest a rule for what repeats.</p>
      ) : (
        <div className="xl-list">{data.rules.map((r) => <RuleRow key={`${r.id}:${r.status}`} r={r} canEdit={canEdit} onChange={(rules) => setData((cur) => ({ ...(cur ?? {}), rules }))} />)}</div>
      )}
    </SettingsSection>
  )
}

/** Briefing: shown once per batch of new rules, then it lives in Settings. Renders nothing when there is nothing new. */
export function NoticedCard() {
  const [rules, setRules] = useState<Rule[] | null>(null)
  const canEdit = useCan("settings")
  const told = useRef(false)
  useEffect(() => {
    let off = false
    fetch("/api/workspace/learning").then((r) => (r.ok ? r.json() : null)).then((d: Data | null) => {
      if (off || !d?.card) return
      setRules(d.rules.filter((r) => r.status === "new"))
      // Shown once: after this it stays in Settings.
      if (!told.current) { told.current = true; void fetch("/api/workspace/learning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "seen" }) }).catch(() => null) }
    }).catch(() => null)
    return () => { off = true }
  }, [])
  if (!rules?.length) return null
  return (
    <section className="ax-card xl-noticed" aria-label="What I noticed in your edits">
      <div className="xl-row"><h3>I noticed how you edit</h3><Pill tone="info">{rules.length === 1 ? "1 thing" : `${rules.length} things`}</Pill></div>
      <p className="xl-mut">I compared my drafts with what you published. Tap Keep and I’ll write this way from now on. Your call.</p>
      <div className="xl-list">{rules.map((r) => <RuleRow key={`${r.id}:${r.status}`} r={r} canEdit={canEdit} onChange={(next) => setRules(next.filter((x) => rules.some((o) => o.id === x.id)))} />)}</div>
      <div className="xl-row"><Button size="sm" variant="ghost" href="/dashboard/settings/business#learned">See everything I’ve learned</Button></div>
    </section>
  )
}

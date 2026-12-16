"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "@/lib/workspace/events"
import { friendlyError } from "@/lib/errors"
import { Button, SectionHeader } from "./ui"

// Email flows: I write each series, the owner's platform sends it. Each email goes in as a draft.
type Data = {
  platform: string | null
  suggested: { id: string; name: string; trigger: string; done: boolean }[]
  written: { id: string; flow: string; name: string; trigger: string; exit: string; howTo: string; emails: { subject: string; delayDays: number }[] }[]
}

export function EmailFlows() {
  const [d, setD] = useState<Data | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const load = useCallback(async () => {
    const r = await fetch("/api/workspace/email-flows").catch(() => null)
    if (r?.ok) setD((await r.json()) as Data)
  }, [])
  useEffect(() => { void load() }, [load])
  async function post(key: string, payload: object) {
    setBusy(key)
    const r = await fetch("/api/workspace/email-flows", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null)
    const j = (await r?.json().catch(() => null)) as { error?: string; note?: string; warnings?: string[] } | null
    setBusy(null)
    if (!r?.ok) return toast(friendlyError(j?.error, "That didn’t go through. Nothing changed."))
    toast(j?.note ? `${j.note}${j.warnings?.length ? ` Worth a look: ${j.warnings[0]}` : ""}` : "Written. Have a look below.")
    void load()
  }
  if (!d) return null
  const todo = d.suggested.filter((s) => !d.written.some((w) => w.flow === s.id)).slice(0, 4)
  if (!todo.length && !d.written.length) return null
  return (
    <section id="flows">
      <SectionHeader title="Emails that run themselves" sub="I write the series. Your platform sends it when someone signs up, buys or goes quiet." />
      <div className="ax-card x3-pad">
        {d.written.map((w) => (
          <div key={w.id} className="x3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
            <b>{w.name}</b>
            <span className="ax-t13 xe-mut">{w.trigger}. {w.howTo}</span>
            {w.emails.map((e, i) => (
              <div key={i} className="x3-row">
                <span className="ax-t13">{i === 0 ? "Right away" : `Day ${e.delayDays}`}: {e.subject}</span>
                {d.platform && <Button size="sm" variant="secondary" loading={busy === `${w.id}:${i}`} onClick={() => void post(`${w.id}:${i}`, { op: "push", flowRowId: w.id, index: i })}>Put in {d.platform}</Button>}
              </div>
            ))}
          </div>
        ))}
        {todo.map((s) => (
          <div key={s.id} className="x3-row">
            <span><b>{s.name}</b><br /><span className="ax-t13 xe-mut">{s.trigger}</span></span>
            <Button size="sm" variant="primary" loading={busy === s.id} onClick={() => void post(s.id, { op: "write", flow: s.id })}>Write it</Button>
          </div>
        ))}
      </div>
    </section>
  )
}

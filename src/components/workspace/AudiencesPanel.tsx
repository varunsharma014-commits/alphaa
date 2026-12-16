"use client"

import { useCallback, useEffect, useState } from "react"
import { friendlyError } from "@/lib/errors"
import { toast } from "@/lib/workspace/events"
import { Button, Field, Pill, SectionHeader, TextArea } from "./ui"
import "./p3.css"

// Ads > "Your audiences" (Meta). The audiences I made when the owner approved a plan, and a place to
// give me a customer list so customers are kept out of acquisition ads. Only scrambled (SHA-256)
// copies are kept. Nothing here spends money.
type Data = { connected: boolean; hasPixel: boolean; made: string[]; list: { count: number; usable: boolean; uploadedAt: string } | null; min: number }

async function call(body?: unknown): Promise<(Data & { said?: string }) | null> {
  const res = await fetch("/api/workspace/meta-audiences", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined).catch(() => null)
  const d = (await res?.json().catch(() => null)) as (Data & { error?: string; said?: string }) | null
  if (!res?.ok) { toast(friendlyError(d?.error, "That didn’t work. Nothing changed.")); return null }
  if (d?.said) toast(d.said)
  return d
}

export function AudiencesPanel() {
  const [d, setD] = useState<Data | null>(null)
  const [text, setText] = useState("")
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => { void call().then(setD) }, [])
  useEffect(() => { load() }, [load])
  if (!d) return null
  const save = async () => { setBusy(true); const r = await call({ op: "list_save", text, consent }); setBusy(false); if (r) { setD(r); setText(""); setConsent(false) } }
  const clear = async () => { setBusy(true); const r = await call({ op: "list_clear" }); setBusy(false); if (r) setD(r) }
  return (
    <section className="ax-card x3-pad x3-col">
      <SectionHeader first title="Your audiences" sub="I set these up on your Facebook & Instagram ad account when you approve a plan. They never spend anything." />
      {d.made.length ? <div className="x3-acts">{d.made.map((m) => <Pill key={m}>{m.replace("Winnie · ", "")}</Pill>)}</div> : <p className="ax-p">None yet. I make them the next time you approve a plan{d.hasPixel ? "" : " (site visitors need your Meta pixel)"}.</p>}
      {d.list ? (
        <div className="x3-row">
          <span className="ax-p">Your customer list: {d.list.count.toLocaleString("en-US")} people{d.list.usable ? "." : `. Meta needs ${d.min}+ before it uses a list.`}</span>
          <Button size="sm" variant="ghost" loading={busy} onClick={() => void clear()}>Delete my list</Button>
        </div>
      ) : (
        <>
          <Field label="Keep my customers out of my ads" hint="Paste one email or phone number per line. I only keep scrambled copies.">
            <TextArea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
          </Field>
          <label className="x3-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> These are my own customers or people who agreed to hear from me.</label>
          <div><Button size="sm" variant="primary" loading={busy} disabled={!consent || text.trim().length < 3} onClick={() => void save()}>Save my list</Button></div>
        </>
      )}
    </section>
  )
}

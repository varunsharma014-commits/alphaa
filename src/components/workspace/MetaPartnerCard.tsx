"use client"

import { friendlyError } from "@/lib/errors"
import { useCallback, useEffect, useState } from "react"
import { askAlphaa, toast } from "@/lib/workspace/events"
import { Button, ChannelMark, ConnectionCard, CopyButton, Field, Pill, Select, Sheet, Skeleton, TextInput, useConfirm } from "./ui"

// "Connect your ads" on Meta, the way an ad agency gets access: the business adds my Business
// portfolio as a partner in Meta Business Settings and shares its ad account, Page, dataset and
// Instagram account. Three steps in a sheet; every check runs on the server
// (/api/workspace/meta-partner, lib/metaads/partner.ts). Facebook login stays as the second option.
type Conn = { kind: "partner" | "login"; account: { id: string; name: string; currency: string; active: boolean } | null; page: { id: string; name: string } | null; instagram: string | null; pixel: string | null; since: string }
type State = { growth: boolean; configured: boolean; missing: string[]; businessId: string | null; businessName?: string | null; partnersUrl: string; loginHref: string | null; connection: Conn | null }
type Found = { account: { id: string; name: string; currency: string; status: number }; pages: { id: string; name: string; ig: { id: string; name: string } | null }[]; pixels: { id: string; name: string }[] }

const post = async <T,>(body: Record<string, unknown>): Promise<{ ok: boolean; d: (T & { error?: string }) | null }> => {
  const r = await fetch("/api/workspace/meta-partner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
  const d = (await r?.json().catch(() => null)) as (T & { error?: string }) | null
  return { ok: !!r?.ok, d }
}

export function MetaPartnerCard({ autoOpen = false }: { autoOpen?: boolean }) {
  const [s, setS] = useState<State | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [act, setAct] = useState("")
  const [found, setFound] = useState<Found | null>(null)
  const [page, setPage] = useState("")
  const [pixel, setPixel] = useState("")
  const [email, setEmail] = useState("")
  const [err, setErr] = useState<string | null>(null)
  const [notes, setNotes] = useState<string[]>([])
  const [removed, setRemoved] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const { confirm, node } = useConfirm()

  const load = useCallback(async () => {
    const r = await fetch("/api/workspace/meta-partner").catch(() => null)
    const d = (await r?.json().catch(() => null)) as State | null
    if (r?.ok && d) {
      setS(d)
      if (autoOpen && d.growth && d.configured && !d.connection) setOpen(true)
    }
    else setFailed(true)
  }, [autoOpen])
  useEffect(() => { void load() }, [load])

  if (!s && failed) return null
  if (!s) return <section className="ax-card x3-pad" aria-busy="true"><Skeleton lines={2} /></section>
  if (!s.growth) return null
  const c = s.connection

  async function find() {
    setErr(null); setFound(null); setBusy("find")
    const { ok, d } = await post<Found>({ op: "find", adAccount: act })
    setBusy(null)
    if (!ok || !d) return setErr(friendlyError(d?.error, "That didn’t work. Try again."))
    setFound(d)
    setPage(d.pages.length === 1 ? d.pages[0].id : "")
    setPixel(d.pixels.length === 1 ? d.pixels[0].id : "")
  }
  async function check() {
    if (!found) return
    setErr(null); setBusy("connect")
    const ig = found.pages.find((p) => p.id === page)?.ig?.id ?? null
    const { ok, d } = await post<State & { notes: string[] }>({ op: "connect", adAccount: found.account.id, page, instagram: ig, pixel: pixel || null })
    setBusy(null)
    if (!ok || !d) return setErr(friendlyError(d?.error, "That didn’t work. Try again."))
    setS(d); setNotes(d.notes ?? []); setFound(null); setAct(""); setRemoved(null)
    toast("Connected. I can see your ad account, and nothing spends yet.")
    if (!(d.notes ?? []).length) setOpen(false)
  }
  async function send() {
    setBusy("send")
    const { ok, d } = await post({ op: "send", email })
    setBusy(null)
    toast(ok ? `Sent to ${email}` : friendlyError(d?.error, "The email didn’t send, so they have nothing yet. Try again in a minute."))
  }
  async function disconnect() {
    const yes = await confirm({ title: "Stop my access to your Facebook & Instagram ads?", text: "I pause any campaign I’m running first, so nothing keeps spending without me watching it.", confirmLabel: "Stop access", danger: true })
    if (!yes) return
    setBusy("off")
    const { ok, d } = await post<State & { said: string; remove: string }>({ op: "disconnect" })
    setBusy(null)
    if (!ok || !d) return toast(friendlyError(d?.error, "That didn’t work. Nothing changed."))
    setS(d); setRemoved(`${d.said} ${d.remove}`); setNotes([]); setOpen(false)
  }

  const logo = <ChannelMark channel="facebook" size={22} />
  const name = "Facebook & Instagram ads"
  const loginLink = s.loginHref && <Button size="sm" variant="undo" href={s.loginHref}>Connect with Facebook instead</Button>

  let card
  if (c?.kind === "partner") {
    card = (
      <ConnectionCard
        logo={logo} name={name} state={c.account?.active === false ? "warn" : "ok"}
        status={c.account ? `Partner access to ${c.account.name} (${c.account.currency}).${c.account.active ? "" : " Meta has this account on hold."}` : "Partner access is on."}
        subs={[
          ...(c.page ? [{ label: "Facebook Page", value: c.page.name }] : []),
          { label: "Instagram", value: c.instagram ?? "Not shared yet" },
          { label: "Dataset (pixel)", value: c.pixel ?? "None picked yet" },
        ]}
        action={<span className="x3-acts"><Button size="sm" onClick={() => askAlphaa({ topic: "ads", label: "My Facebook & Instagram ads" })}>Plan my ads</Button><Button size="sm" variant="undo" loading={busy === "off"} onClick={() => void disconnect()}>Stop access</Button></span>}
      >
        {notes.map((n) => <p key={n} className="x3-pa-note">{n}</p>)}
      </ConnectionCard>
    )
  } else if (c) {
    card = (
      <ConnectionCard
        logo={logo} name={name} state="ok"
        status={c.account ? `Connected with your Facebook login: ${c.account.name} (${c.account.currency}).` : "Connected with your Facebook login. Next, pick the ad account I should use."}
        action={<span className="x3-acts"><Button size="sm" onClick={() => askAlphaa({ topic: "ads", label: "My Facebook & Instagram ads" })}>Plan my ads</Button>{s.configured && <Button size="sm" variant="undo" onClick={() => setOpen(true)}>Use partner access instead</Button>}</span>}
      />
    )
  } else if (!s.configured) {
    card = (
      <ConnectionCard logo={logo} name={<>{name} <Pill tone="idle">Opening soon</Pill></>} state="off" status="Partner access opens soon. You’ll add me to your ad account the way you’d add an agency, and I’ll tell you the day it’s ready." action={loginLink || undefined}>
        {s.missing.length > 0 && <p className="x3-pa-note">Founders only: partner access turns on when these are set on Railway: {s.missing.join(", ")}. Steps are in docs/ads-agency-access.md.</p>}
      </ConnectionCard>
    )
  } else {
    card = (
      <ConnectionCard
        logo={logo} name={name} state="off"
        status="Add me to your ad account the way you’d add an agency. About 3 minutes, no password, and you can remove me any time."
        action={<Button variant="primary" size="sm" onClick={() => setOpen(true)}>Connect my ads</Button>}
      >
        {removed && <p className="x3-pa-note">{removed}</p>}
      </ConnectionCard>
    )
  }

  const pageOptions = found?.pages.map((p) => ({ value: p.id, label: p.ig ? `${p.name} (with ${p.ig.name})` : p.name })) ?? []
  return (
    <>
      {card}
      <Sheet
        open={open} onClose={() => setOpen(false)} wide
        title="Connect your Facebook & Instagram ads"
        sub="Three short steps, the same way you’d add an agency. You stay the owner, Meta bills you directly, and you can remove me any time."
        footer={<>{loginLink}<Button variant="primary" loading={busy === "connect"} disabled={!found || !page} onClick={() => void check()}>Check access</Button></>}
      >
        <ol className="x3-pa">
          <li>
            <b>Add me as a partner</b>
            <p>In Meta Business Settings go to Users, then Partners. Click Add, then “Give a partner access to your assets”, and paste this Business ID.</p>
            <div className="x3-copy"><TextInput readOnly aria-label="My Business ID" value={s.businessId ?? ""} onFocus={(e) => e.currentTarget.select()} /><CopyButton text={s.businessId ?? ""} /></div>
            {s.businessName && <p>Meta shows the partner as “{s.businessName}”. That’s my business portfolio, so you’re in the right place.</p>}
            <ul>
              <li>Ad account: turn on “Manage campaigns”.</li>
              <li>Facebook Page: turn on Ads and Leads.</li>
              <li>Also share your dataset (pixel) and Instagram account, if you use them.</li>
            </ul>
            <div className="x3-acts"><Button size="sm" href={s.partnersUrl} external>Open Partners in Meta</Button></div>
            <details className="x3-pa-send">
              <summary>Someone else runs your ads? Send them these steps</summary>
              <div className="x3-inline">
                <Field label="Their email"><TextInput type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Button loading={busy === "send"} disabled={!/^\S+@\S+\.\S+$/.test(email)} onClick={() => void send()}>Send</Button>
              </div>
            </details>
          </li>
          <li>
            <b>Tell me your ad account</b>
            <p>Paste your ad account ID. Ads Manager shows it next to the account name.</p>
            <div className="x3-inline">
              <Field label="Ad account ID"><TextInput inputMode="numeric" placeholder="act_1234567890" value={act} onChange={(e) => { setAct(e.target.value); setFound(null); setErr(null) }} onKeyDown={(e) => { if (e.key === "Enter" && act.trim()) void find() }} /></Field>
              <Button loading={busy === "find"} disabled={act.trim().length < 5} onClick={() => void find()}>Find it</Button>
            </div>
            {found && <p className="x3-pa-ok">I can see: {found.account.name} ({found.account.currency}){found.account.status === 1 ? "" : ". Meta has it on hold"}</p>}
          </li>
          <li>
            <b>Check access</b>
            {found ? (
              <>
                {pageOptions.length > 0 ? (
                  <Field label="Facebook Page your ads come from"><Select value={page} onChange={(e) => setPage(e.target.value)} placeholder="Pick your Page" options={pageOptions} /></Field>
                ) : (
                  <Field label="Facebook Page ID" hint="I don’t see a Page from the same business yet. Share it under Partners, or paste its ID (Page settings, then Page transparency)."><TextInput inputMode="numeric" placeholder="1234567890" value={page} onChange={(e) => setPage(e.target.value)} /></Field>
                )}
                {found.pixels.length > 0 && (
                  <Field label="Dataset (pixel)" optional><Select value={pixel} onChange={(e) => setPixel(e.target.value)} options={[{ value: "", label: "None" }, ...found.pixels.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
                )}
                <p>Tap Check access and I’ll make sure I can work in both. Nothing is built and nothing spends.</p>
              </>
            ) : (
              <p>Once I can see your ad account, you pick your Page and you’re set.</p>
            )}
          </li>
        </ol>
        {err && <p className="x3-pa-err" role="alert">{err}</p>}
        {notes.map((n) => <p key={n} className="x3-pa-note">{n}</p>)}
      </Sheet>
      {node}
    </>
  )
}

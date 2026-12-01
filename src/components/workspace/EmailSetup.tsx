"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { EmailData, EmailTool } from "@/lib/workspace/email"
import { PLATFORMS, PROVIDERS, PROVIDER_NAME, isProvider, type Provider, type RemoteList, type RemoteSender } from "@/lib/email-integrations/types"
import { askAlphaa } from "@/lib/workspace/events"
import { safeFrom } from "@/lib/workspace/from"
import { Button, Field, Glyph, Pill, SectionHeader, Select, Sheet, Skeleton, TextInput, useConfirm } from "./ui"
import "./email-setup.css"

// Email & Flows setup. I write the emails; the business's own email platform sends them (owner
// decision 2026-11-28, "We are not another email marketing software"). (1) "Your email platform":
// the 7 tiles (pick a list and From address there; one per brand), (2) no platform: copy the email
// or download the HTML, plus two free plans to start with, (3) hand an approved email over as a draft.

type Json = Record<string, unknown> & { error?: string; note?: string }
async function post(url: string, body: unknown): Promise<Json> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const j = (await r.json().catch(() => ({}))) as Json
  if (!r.ok) throw new Error(friendlyError(j.error, "That didn’t work. Nothing changed. Try again."))
  return j
}
/** Opens the "Put it in <platform>" sheet on this month's email (HandOffButton listens). */
const HANDOFF_EVENT = "alphaa:email-handoff"
const fail = (e: unknown) => toast(e instanceof Error ? e.message : "That didn’t work. Nothing changed. Try again.")

// ── 1. Your email platform (Mailchimp, Klaviyo, Constant Contact, Brevo, MailerLite, ActiveCampaign, Kit) ──

type Tools = EmailData["tools"]
const NAME = PROVIDER_NAME
const Mark = ({ p }: { p: Provider }) => <span className={`xe-mark xe-mark--${p}`} aria-hidden="true">{PLATFORMS[p].mark}</span>
const connectedOf = (tools: Tools) => PROVIDERS.find((p) => tools[p].connection) ?? null
const readyOf = (tools: Tools) => PROVIDERS.filter((p) => tools[p].configured && tools[p].connection?.list && tools[p].connection?.status !== "broken")

/** Where the owner finds their key, in their platform's own words. */
const KEY_STEPS: Partial<Record<Provider, { where: string; make: string; access?: string; placeholder: string; prefix?: string }>> = {
  klaviyo: { where: "In Klaviyo, open Settings, then API keys", make: "Choose Create Private API Key", access: "Give it Read access to Accounts, Lists and Profiles, and Full access to Campaigns and Templates.", placeholder: "pk_…", prefix: "pk_" },
  brevo: { where: "In Brevo, open the menu under your name, then SMTP & API", make: "On the API keys tab, choose Generate a new API key", placeholder: "xkeysib-…", prefix: "xkeysib-" },
  mailerlite: { where: "In MailerLite, open Integrations, then API", make: "Choose Generate new token and copy it", placeholder: "Your API token" },
  activecampaign: { where: "In ActiveCampaign, open Settings, then Developer", make: "Copy your API URL and your API key", placeholder: "Your API key" },
  kit: { where: "In Kit, open Settings, then Developer", make: "Add a new v4 API key and copy it", placeholder: "Your v4 API key" },
}

const CONNECT_NOTES: Record<string, (n: string) => string> = {
  connected: (n) => `${n} is connected. Now pick who gets my emails.`,
  denied: (n) => `${n} isn’t connected yet. Try again when you’re ready.`,
  expired: (n) => `That ${n} sign in timed out. Nothing changed. Try again.`,
  one: () => "I work with one email platform per business. Disconnect the current one first.",
  failed: (n) => `${n} didn’t connect. Nothing changed. Try again.`,
}

/** The platform tiles + the sheet that connects and manages the picked one. */
export function PlatformTiles({ tools, compact = false, issueReady = false }: { tools: Tools; compact?: boolean; /** This month's email is written and can be handed over. */ issueReady?: boolean }) {
  const router = useRouter()
  const [state, setState] = useState(tools)
  useEffect(() => setState(tools), [tools])
  const [open, setOpen] = useState<Provider | null>(null)
  const cur = connectedOf(state)
  // Opened from somewhere else (the first-run screen, setup): ?from=<that page> is the way back.
  const [from, setFrom] = useState<string | null>(null)
  // Back from a platform's own sign in: /api/email/connect/<p>/callback adds ?connect=<result>&p=<provider>.
  // ?connect=pick&p= (from "Pick the list" on another page) opens the sheet without a message.
  useEffect(() => {
    const u = new URL(window.location.href)
    setFrom(safeFrom(u.searchParams.get("from")))
    const note = u.searchParams.get("connect")
    const p = u.searchParams.get("p")
    if (!note) return
    const name = p && isProvider(p) ? NAME[p] : "Your email platform"
    if (note !== "pick") toast((CONNECT_NOTES[note] ?? CONNECT_NOTES.failed)(name))
    if ((note === "connected" || note === "pick") && p && isProvider(p)) setOpen(p)
    u.searchParams.delete("connect")
    u.searchParams.delete("p")
    window.history.replaceState(null, "", u.toString())
  }, [])
  const choose = (p: Provider) => {
    if (!state[p].configured) return
    if (cur && cur !== p) { toast(`You’re on ${NAME[cur]}. I work with one email platform per business, so disconnect it first.`); return }
    setOpen(p)
  }
  return (
    <>
      <div className={`xe-plats${compact ? " sm" : ""}`} role="list" aria-label="Email platforms">
        {PROVIDERS.map((p) => {
          const t = state[p]
          const c = t.connection
          const st = !t.configured ? "Coming soon" : c ? (c.status === "broken" ? "Reconnect" : c.list ? "Connected" : "Pick a list") : null
          return (
            <button key={p} type="button" role="listitem" className={`xe-plat${c ? " on" : ""}${!t.configured ? " off" : ""}`} disabled={!t.configured} onClick={() => choose(p)} aria-label={`${NAME[p]}${st ? `, ${st}` : ""}`}>
              <Mark p={p} />
              <span className="xe-plat__n">{NAME[p]}</span>
              {st && <span className={`xe-plat__s${c && c.status !== "broken" && c.list ? " ok" : c ? " warn" : ""}`}>{st}</span>}
            </button>
          )
        })}
      </div>
      <button type="button" className="xe-link ax-t11" onClick={() => askAlphaa({ say: "My email platform isn’t in the list. Can you connect it?" })}>Use a different one? Tell me and I’ll look into it</button>
      {open && <PlatformSheet p={open} tool={state[open]} from={from} issueReady={issueReady} onClose={() => setOpen(null)} onChange={(t) => { setState(t); router.refresh() }} />}
    </>
  )
}

function PlatformSheet({ p, tool, from: backTo, issueReady, onClose, onChange }: { p: Provider; tool: EmailTool; from: string | null; issueReady: boolean; onClose: () => void; onChange: (t: Tools) => void }) {
  const meta = PLATFORMS[p]
  const steps = KEY_STEPS[p]
  const c = tool.connection
  const [key, setKey] = useState("")
  const [url, setUrl] = useState("")
  const [lists, setLists] = useState<RemoteList[] | null>(null)
  const [listId, setListId] = useState(c?.list?.id ?? "")
  const [senders, setSenders] = useState<RemoteSender[] | null>(null)
  const [from, setFrom] = useState(c?.fromEmail ?? "")
  const [view, setView] = useState<"main" | "list" | "key">(c ? "main" : meta.auth === "oauth" ? "main" : "key")
  const [busy, setBusy] = useState<string | null>(null)
  const { confirm, node } = useConfirm()
  const broken = c?.status === "broken"

  const act = async (body: Record<string, unknown>, k: string, after?: (j: Json) => void) => {
    setBusy(k)
    try {
      const j = await post("/api/email/integrations", { provider: p, ...body })
      const next = j.integrations as Tools | undefined
      if (next) onChange(next)
      if (j.note) toast(j.note)
      after?.(j)
      return j
    } catch (e) { fail(e); return null } finally { setBusy(null) }
  }
  const openLists = async () => {
    setView("list")
    setLists(null)
    await act({ op: "lists" }, "lists", (j) => { const l = (j.lists as RemoteList[]) ?? []; setLists(l); setListId(c?.list?.id ?? l[0]?.id ?? "") })
  }
  const linked = c && !broken ? c.connectedAt : null
  useEffect(() => {
    if (!linked || meta.sender !== "pick") return
    void post("/api/email/integrations", { provider: p, op: "senders" }).then((j) => setSenders((j.senders as RemoteSender[] | null) ?? []), () => setSenders([]))
  }, [linked, meta.sender, p])
  const disconnect = async () => {
    if (!(await confirm({ title: `Disconnect ${meta.name}?`, text: `Your emails stay safe here, and nothing changes in ${meta.name}. You can connect again any time.`, confirmLabel: "Disconnect", danger: true }))) return
    await act({ op: "disconnect" }, "disconnect", () => onClose())
  }
  const keyOk = key.trim().length >= 10 && (!steps?.prefix || key.trim().startsWith(steps.prefix)) && (meta.auth !== "key_url" || url.trim().startsWith("https://"))

  // Not connected (or the key stopped working): sign in, or paste a key.
  if (!c || (broken && view === "key")) {
    const oauth = meta.auth === "oauth"
    return (
      <Sheet open onClose={onClose} title={`Connect ${meta.name}`} sub={meta.blurb}
        footer={oauth ? <Button variant="primary" href={`/api/email/connect/${p}`}>Sign in to {meta.name}</Button> : <Button variant="primary" loading={busy === "key"} disabled={!keyOk} onClick={() => void act({ op: "key", key, ...(meta.auth === "key_url" ? { url } : {}) }, "key", () => { setKey(""); setView("main") })}>Connect</Button>}>
        {oauth ? (
          <ul className="xe-bul">
            <li>Sign in on {meta.name}’s own page. You choose what I can reach.</li>
            <li>I add approved emails as drafts for the {meta.listWord} you pick.</li>
            <li>You press send, never me.</li>
          </ul>
        ) : steps && (
          <>
            <ol className="xe-steps">
              <li><b>{steps.where}</b><span>{steps.make}.</span></li>
              {steps.access && <li><b>Give it this access</b><span>{steps.access}</span></li>}
              <li><b>Paste it below</b><span>I keep it encrypted and never show it again.</span></li>
            </ol>
            {meta.auth === "key_url" && <Field label="API URL" hint="It looks like https://youraccount.api-us1.com"><TextInput value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youraccount.api-us1.com" autoComplete="off" spellCheck={false} inputMode="url" /></Field>}
            <Field label={meta.auth === "key_url" ? "API key" : p === "mailerlite" ? "API token" : "API key"}><TextInput value={key} onChange={(e) => setKey(e.target.value)} placeholder={steps.placeholder} autoComplete="off" spellCheck={false} /></Field>
          </>
        )}
        {node}
      </Sheet>
    )
  }

  if (view === "list") {
    return (
      <Sheet open onClose={() => setView("main")} title={`Pick your ${meta.listWord}`} sub={meta.name} footer={<Button variant="primary" loading={busy === "pick"} disabled={!listId} onClick={() => void act({ op: "pick", listId }, "pick", () => setView("main"))}>Use this {meta.listWord}</Button>}>
        {lists == null ? <Skeleton kind="row" rows={2} /> : lists.length ? (
          <Field label={meta.listWord[0].toUpperCase() + meta.listWord.slice(1)}><Select value={listId} onChange={(e) => setListId(e.target.value)} options={lists.map((l) => ({ value: l.id, label: l.count != null ? `${l.name} (${l.count.toLocaleString("en-US")})` : l.name }))} /></Field>
        ) : <p className="ax-t13 xe-mut">I don’t see a {meta.listWord} in that account yet. Add one in {meta.name}, then come back and I’ll pick it up.</p>}
      </Sheet>
    )
  }

  const senderOk = meta.sender === "default" || !!c.fromEmail
  return (
    <Sheet open onClose={onClose} title={meta.name} sub={`Connected as ${c.account}`}
      footer={<Button variant="ghost" loading={busy === "disconnect"} onClick={() => void disconnect()}>Disconnect</Button>}>
      {broken && (
        <div className="xe-mb warn"><Glyph name="mail" size={16} /><span>{friendlyError(c.error, "The connection stopped working")}. Your emails are safe. Reconnect and I’ll carry on.</span></div>
      )}
      {broken ? (meta.auth === "oauth" ? <Button variant="primary" href={`/api/email/connect/${p}`}>Sign in again</Button> : <Button variant="primary" onClick={() => setView("key")}>Add my key again</Button>) : (
        <div className="xe-psteps">
          <div className="xe-pstep">
            <div className="x3-row"><b>{meta.listWord[0].toUpperCase() + meta.listWord.slice(1)}</b>{c.list ? <Pill tone="ok" dot>Picked</Pill> : <Pill tone="warn" dot>Pick one</Pill>}</div>
            <p className="ax-t13 xe-mut">{c.list ? `“${c.list.name}”${c.list.count != null ? `, ${c.list.count.toLocaleString("en-US")} people` : ""}. Each email is addressed to them.` : `Choose who gets my emails. You can change it any time.`}</p>
            <div className="x3-acts"><Button size="sm" variant={c.list ? "secondary" : "primary"} loading={busy === "lists"} onClick={() => void openLists()}>{c.list ? `Change ${meta.listWord}` : `Pick a ${meta.listWord}`}</Button></div>
          </div>
          {meta.sender !== "default" && (
            <div className="xe-pstep">
              <div className="x3-row"><b>From address</b>{c.fromEmail ? <Pill tone="ok" dot>Set</Pill> : <Pill tone="warn" dot>Pick one</Pill>}</div>
              {meta.sender === "pick" ? (
                senders == null ? <Skeleton kind="line" /> : senders.length ? (
                  <Field label={`A sender you verified in ${meta.name}`}><Select value={from || senders[0].email} onChange={(e) => setFrom(e.target.value)} options={senders.map((s) => ({ value: s.email, label: s.name ? `${s.name} (${s.email})` : s.email }))} /></Field>
                ) : <p className="ax-t13 xe-mut">I don’t see a verified sender in {meta.name} yet. Verify your address there and it shows up here.</p>
              ) : (
                <Field label="From address" hint={`Use an address you verified in ${meta.name}.`}><TextInput type="email" inputMode="email" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="hello@yourbusiness.com" /></Field>
              )}
              {(meta.sender === "type" || (senders?.length ?? 0) > 0) && (
                <div className="x3-acts"><Button size="sm" variant="secondary" loading={busy === "sender"} disabled={!(from || senders?.[0]?.email) || (from || senders?.[0]?.email) === c.fromEmail} onClick={() => void act({ op: "sender", email: from || senders?.[0]?.email }, "sender")}>Use this address</Button></div>
              )}
            </div>
          )}
          {c.list && senderOk && (
            <div className="xe-pstep">
              <div className="x3-row"><b>You’re all set</b><Pill tone="ok" dot>Ready</Pill></div>
              <p className="ax-t13 xe-mut">{issueReady
                ? `This month’s email is written and waiting. Put it in ${meta.name} as a draft, read it there, and press send when you’re happy.`
                : `From here on, every email I write has a “Put it in ${meta.name}” button. It lands there as a draft, and you press send.`}</p>
              <div className="x3-acts">
                {issueReady && <Button size="sm" variant="primary" onClick={() => { onClose(); window.setTimeout(() => window.dispatchEvent(new CustomEvent(HANDOFF_EVENT)), 80) }}>Put this month’s email in as a draft</Button>}
                {backTo && <Button size="sm" variant="secondary" href={`${backTo}${backTo.includes("?") ? "&" : "?"}connected=email&payoff=email`}>Back to where I was</Button>}
              </div>
            </div>
          )}
        </div>
      )}
      {node}
    </Sheet>
  )
}

// ── 3. Hand an approved email to their platform ─────────────────────────────────

export function HandOffButton({ campaignId, tools }: { campaignId: string; tools: Tools }) {
  const router = useRouter()
  const ready = readyOf(tools).filter((p) => PLATFORMS[p].sender === "default" || tools[p].connection?.fromEmail)
  const [open, setOpen] = useState(false)
  const [p, setP] = useState<Provider | null>(ready[0] ?? null)
  const [schedule, setSchedule] = useState(false)
  const [when, setWhen] = useState("")
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const can = ready.length > 0 && !!p
  // "Put this month's email in as a draft" from the platform sheet, or ?handoff=1 from another page:
  // open the same confirmation (the owner still ticks "I've read this email").
  useEffect(() => {
    if (!can) return
    const show = () => {
      setOk(false)
      setOpen(true)
      document.getElementById("issue")?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
    window.addEventListener(HANDOFF_EVENT, show)
    const u = new URL(window.location.href)
    if (u.searchParams.get("handoff") === "1") {
      u.searchParams.delete("handoff")
      window.history.replaceState(null, "", u.toString())
      show()
    }
    return () => window.removeEventListener(HANDOFF_EVENT, show)
  }, [can])
  if (!ready.length || !p) return null
  const name = NAME[p]
  const list = tools[p].connection?.list
  const go = async () => {
    setBusy(true)
    try {
      const j = await post("/api/email/integrations", { op: "push", provider: p, id: campaignId, ...(schedule && when ? { when: new Date(when).toISOString() } : {}) })
      toast(j.note ?? "Done. It’s in your email platform.")
      setOpen(false)
      if (typeof j.url === "string") window.open(j.url, "_blank", "noopener")
      router.refresh()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return (
    <>
      <Button variant="primary" onClick={() => { setOk(false); setOpen(true) }}>Put it in {ready.length === 1 ? NAME[ready[0]] : "my email platform"}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Put it in ${name}`} sub={list ? `To “${list.name}”${list.count != null ? `, ${list.count.toLocaleString("en-US")} people` : ""}` : undefined} footer={<Button variant="primary" loading={busy} disabled={!ok || (schedule && !when)} onClick={() => void go()}>{schedule ? "Schedule it" : `Put it in ${name}`}</Button>}>
        {ready.length > 1 && <Field label="Where it goes"><Select value={p} onChange={(e) => setP(e.target.value as Provider)} options={ready.map((x) => ({ value: x, label: NAME[x] }))} /></Field>}
        <ul className="xe-bul">
          <li>It lands in {name} as a draft, with {name}’s own unsubscribe link.</li>
          <li>{name} sends it from your verified sender. Replies come to you.</li>
          <li>No time picked? It waits as a draft until you press send.</li>
        </ul>
        <label className="x3-check"><input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} /> Schedule it for a time I pick</label>
        {schedule && <Field label="Send at (your time)" hint={SCHEDULE_HINT[p]}><TextInput type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>}
        <label className="x3-check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I’ve read this email and it’s OK to {schedule ? "send at that time" : "put in my account"}.</label>
      </Sheet>
    </>
  )
}

const SCHEDULE_HINT: Partial<Record<Provider, string>> = {
  mailchimp: "Mailchimp sends on the quarter hour. A paid Mailchimp plan is needed to schedule.",
  mailerlite: "MailerLite sends on the minute you pick.",
}

// ── 2. Email & Flows → "Your email platform": the tiles, or the honest way without one ──────────

/** Free plans to start with when there is no email tool yet (their own pricing pages). */
const FREE_PLANS = [
  { name: "Brevo", url: "https://www.brevo.com/pricing/" },
  { name: "MailerLite", url: "https://www.mailerlite.com/pricing" },
] as const

export function YourPlatform({ data }: { data: EmailData }) {
  const cur = connectedOf(data.tools)
  return (
    <section id="platform" className="xe-send">
      <SectionHeader title={cur ? "Your email platform" : "Pick where your emails land"} sub={cur ? `Every email you approve lands in ${NAME[cur]} as a draft. You press send there.` : "Tap yours and approved emails land there as drafts. You press send, never me."} />
      <div className="ax-card x3-pad">
        <PlatformTiles tools={data.tools} issueReady={!!data.issue && !!data.address} />
      </div>
      {!cur && (
        <div className="ax-card x3-pad">
          <div className="x3-row"><b>New to email platforms?</b></div>
          <p className="ax-t13 xe-mut">Brevo and MailerLite both have free plans. Sign up, add your customers, then tap its tile above.</p>
          <div className="x3-acts">
            {FREE_PLANS.map((f) => <Button key={f.name} size="sm" variant="secondary" href={f.url} external>{f.name} ↗</Button>)}
          </div>
          <p className="ax-t11 xe-mut">Only a few customers? Copy this month’s email into Gmail or Outlook, with the addresses in Bcc so nobody sees the others.</p>
        </div>
      )}
    </section>
  )
}

/** Copy the email (as formatted text, so it pastes into Gmail, Outlook or any tool) or download the HTML. */
export function CopyEmail({ issue }: { issue: NonNullable<EmailData["issue"]> }) {
  const copy = issue.copy
  if (!copy) return null
  const copyIt = async () => {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([copy.html], { type: "text/html" }), "text/plain": new Blob([copy.text], { type: "text/plain" }) })])
      } else {
        await navigator.clipboard.writeText(copy.text)
      }
      toast(`Copied. Paste it into any email tool. Subject: ${issue.subject}`)
    } catch {
      toast("That didn’t copy. Tap Download HTML and you’ll have the same email.")
    }
  }
  const download = () => {
    const doc = /<html[\s>]/i.test(copy.html) ? copy.html : `<!doctype html><html><head><meta charset="utf-8"><title>${issue.subject.replace(/[<>&]/g, "")}</title></head><body>${copy.html}</body></html>`
    const url = URL.createObjectURL(new Blob([doc], { type: "text/html" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${issue.subject.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "email"}.html`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <>
      <Button variant="secondary" onClick={() => void copyIt()}>Copy the email</Button>
      <Button variant="secondary" onClick={download}>Download HTML</Button>
    </>
  )
}


"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { DnsRow, SenderDomain } from "@/lib/email-campaigns/domain-rules"
import { dnsText, statusLine } from "@/lib/email-campaigns/domain-rules"
import type { EmailData, EmailTool } from "@/lib/workspace/email"
import type { RemoteList } from "@/lib/email-integrations/payloads"
import { REFUSAL as MAILBOX_REFUSAL } from "@/lib/email-mailbox/rules"
import { Button, ConnectionCard, CopyButton, Field, Glyph, Menu, Pill, SectionHeader, Select, Sheet, Skeleton, TextInput, useConfirm } from "./ui"
import "./email-setup.css"

// Email & Flows setup: "How it sends" (SendOptions: email tool, business mailbox, own domain),
// (1) send from the business's own domain (Resend Domains API: DNS records
// with Copy buttons, Check again, per-record status), (2) Mailchimp / Klaviyo connections
// (pick a list, import subscribers, hand an approved email over as a draft in their tool).

type Json = Record<string, unknown> & { error?: string; note?: string }
async function post(url: string, body: unknown): Promise<Json> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const j = (await r.json().catch(() => ({}))) as Json
  if (!r.ok) throw new Error(j.error || "That didn’t work. Try again.")
  return j
}
const fail = (e: unknown) => toast(e instanceof Error ? e.message : "That didn’t work. Try again.")

const recTone = (r: DnsRow) => (r.status === "verified" ? "ok" : r.status === "failed" ? "bad" : r.optional ? "idle" : r.status === "pending" || r.status === "temporary_failure" ? "warn" : "idle") as "ok" | "bad" | "warn" | "idle"
const recLabel = (r: DnsRow) => (r.status === "verified" ? "Found" : r.status === "failed" ? "Not found" : r.optional ? "Optional" : r.status === "pending" || r.status === "temporary_failure" ? "Checking" : "Not added yet")

// ── 1. Send from your own domain ───────────────────────────────────────────────

export function DomainStep({ initial, ownerEmail }: { initial: SenderDomain | null; ownerEmail?: string | null }) {
  const router = useRouter()
  const [sender, setSender] = useState<SenderDomain | null>(initial)
  const [address, setAddress] = useState(initial?.replyTo ?? ownerEmail ?? "")
  const [main, setMain] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [webOpen, setWebOpen] = useState(false)
  const [webEmail, setWebEmail] = useState("")
  const { confirm, node } = useConfirm()
  const polls = useRef(0)

  const run = useCallback(async (op: "start" | "check" | "remove", quiet = false) => {
    setBusy(op)
    try {
      const j = await post("/api/email/domain", op === "start" ? { op, address, main } : { op })
      const next = (j.sender as SenderDomain | null) ?? null
      setSender(next)
      if (!quiet && op === "check") toast(next?.status === "verified" ? "Verified. Your emails go out from your own address now." : "Not all records are showing yet. DNS can take a few hours.")
      if (next?.status === "verified" || op !== "check") router.refresh()
    } catch (e) {
      if (!quiet) fail(e)
    } finally {
      setBusy(null)
    }
  }, [address, main, router])

  // While records are pending: check on open, then every 30 seconds for 5 minutes.
  useEffect(() => {
    if (!sender || sender.status === "verified") return
    const t = window.setInterval(() => {
      if (polls.current++ >= 10 || document.hidden) return
      void run("check", true)
    }, 30_000)
    return () => window.clearInterval(t)
  }, [sender, run])

  const remove = async () => {
    if (!(await confirm({ title: "Remove your sending domain?", text: "I’ll stop sending email until you set one up again. Your list and drafts stay.", confirmLabel: "Remove it", danger: true }))) return
    await run("remove")
  }

  const sendWeb = async () => {
    setBusy("web")
    try {
      await post("/api/agent/handoff", { what: "dns", email: webEmail.trim() })
      toast(`Sent the records to ${webEmail.trim()}.`)
      setWebOpen(false)
    } catch (e) { fail(e) } finally { setBusy(null) }
  }

  if (sender?.status === "verified") {
    return (
      <div id="domain">
        <ConnectionCard
          logo={<Glyph name="mail" size={18} />}
          name="Your sending address"
          state="ok"
          status={`Emails go out from ${sender.from}. Replies go to ${sender.replyTo}.`}
          synced={sender.verifiedAt ? `Verified ${new Date(sender.verifiedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : undefined}
          action={<Menu label="Sending address options" items={[{ label: "Remove this domain", danger: true, onClick: () => void remove() }]} />}
        />
        {node}
      </div>
    )
  }

  if (!sender) {
    return (
      <section className="ax-card x3-pad" id="domain">
        <div className="x3-row"><b>Send from your own email address</b><Pill tone="warn">Needed to send</Pill></div>
        <p className="ax-t13 xe-mut">Your customers see your name and your address, and replies come to you. I never send from my own address.</p>
        <Field label="Your email address" hint="The address on your website’s domain your customers know, like hello@yourbusiness.com.">
          <TextInput type="email" inputMode="email" autoComplete="email" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="hello@yourbusiness.com" />
        </Field>
        <label className="x3-check"><input type="checkbox" checked={main} onChange={(e) => setMain(e.target.checked)} /> Send from my main domain instead of a mail subdomain</label>
        <p className="ax-t11 xe-mut">I recommend a subdomain like mail.yourbusiness.com: if a send ever goes badly, your everyday inbox keeps its good name.</p>
        <div className="x3-acts"><Button variant="primary" loading={busy === "start"} disabled={!address.includes("@")} onClick={() => void run("start")}>Set it up</Button></div>
      </section>
    )
  }

  const needed = sender.records.filter((r) => !r.optional)
  const found = needed.filter((r) => r.status === "verified").length
  return (
    <section className="ax-card x3-pad" id="domain">
      <div className="x3-row"><b>Send from {sender.from}</b><Pill tone={sender.status === "failed" || sender.status === "partially_failed" ? "bad" : "warn"} dot>{found} of {needed.length} found</Pill></div>
      <p className="ax-t13 xe-mut">{statusLine(sender)} Replies go to {sender.replyTo}.</p>
      <ol className="xe-steps">
        <li><b>Open the DNS settings for {sender.apex}</b><span>Where you bought the domain (GoDaddy, Namecheap, Cloudflare, Squarespace…) or where your web person manages it.</span></li>
        <li><b>Add these {needed.length} records</b><span>Copy each one exactly. Keep the records already there.</span></li>
        <li><b>Tap Check again</b><span>Most show up in minutes. Some take a few hours. I keep checking while this page is open.</span></li>
      </ol>
      <div className="xe-recs" role="list" aria-label="DNS records">
        {sender.records.map((r) => (
          <div className="xe-rec" role="listitem" key={r.key}>
            <div className="x3-row"><span className="xe-rec__l">{r.label}</span><Pill tone={recTone(r)} dot>{recLabel(r)}</Pill></div>
            <dl className="xe-kv">
              <div><dt>Type</dt><dd><code>{r.type}</code></dd></div>
              <div><dt>Host / Name</dt><dd><code>{r.host}</code><CopyButton text={r.host} /></dd></div>
              <div><dt>Value</dt><dd><code className="xe-val">{r.value}</code><CopyButton text={r.value} /></dd></div>
              {r.priority != null && <div><dt>Priority</dt><dd><code>{r.priority}</code></dd></div>}
            </dl>
            {r.optional && <p className="ax-t11 xe-mut">Optional. Tells inboxes what to do with mail that fails these checks. p=none only watches, it never blocks your mail.</p>}
          </div>
        ))}
      </div>
      <p className="ax-t11 xe-mut">If your DNS host adds {sender.apex} to the name by itself, enter just the Host part above. TTL can stay on Auto.</p>
      <div className="x3-acts">
        <Button variant="primary" loading={busy === "check"} onClick={() => void run("check")}>Check again</Button>
        <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(dnsText(sender)).then(() => toast("Copied all the records"), () => toast("Couldn’t copy")) }}>Copy all</Button>
        <Button variant="secondary" onClick={() => setWebOpen(true)}>Send to my web person</Button>
        <Button variant="ghost" loading={busy === "remove"} onClick={() => void remove()}>Use a different address</Button>
      </div>
      <Sheet open={webOpen} onClose={() => setWebOpen(false)} title="Send the records to your web person" sub="I email them the records and where they go. Replies come to you." footer={<Button variant="primary" loading={busy === "web"} disabled={!webEmail.includes("@")} onClick={() => void sendWeb()}>Send it</Button>}>
        <Field label="Their email"><TextInput type="email" value={webEmail} onChange={(e) => setWebEmail(e.target.value)} placeholder="name@theirstudio.com" /></Field>
      </Sheet>
      {node}
    </section>
  )
}

// ── 2. Mailchimp and Klaviyo ───────────────────────────────────────────────────

const NAME = { mailchimp: "Mailchimp", klaviyo: "Klaviyo" } as const
type P = keyof typeof NAME
const Mark = ({ p }: { p: P }) => <span className={`xe-mark xe-mark--${p}`} aria-hidden="true">{p === "mailchimp" ? "M" : "K"}</span>

export function EmailTools({ tools }: { tools: EmailData["tools"] }) {
  const router = useRouter()
  const [state, setState] = useState(tools)
  useEffect(() => setState(tools), [tools])
  // Back from Mailchimp's login: /api/email/connect/mailchimp/callback adds ?connect=<result>.
  useEffect(() => {
    const note = new URL(window.location.href).searchParams.get("connect")
    if (!note) return
    const text = note === "mailchimp" ? "Connected Mailchimp. Now pick which audience to use." : note === "denied" ? "Mailchimp wasn’t connected." : note === "expired" ? "That Mailchimp connection expired. Try again." : "Mailchimp didn’t connect. Try again."
    toast(text)
    const u = new URL(window.location.href)
    u.searchParams.delete("connect")
    window.history.replaceState(null, "", u.toString())
  }, [])
  return (
    <section>
      <SectionHeader title="Bring your list from" sub="Already use Mailchimp or Klaviyo? Connect it to import your subscribers, or let it send my emails for you." />
      <div className="xe-tools">
        {(["mailchimp", "klaviyo"] as const).map((p) => <ToolCard key={p} p={p} tool={state[p]} onChange={(t) => { setState((s) => ({ ...s, [p]: t })); router.refresh() }} />)}
      </div>
    </section>
  )
}

function ToolCard({ p, tool, onChange }: { p: P; tool: EmailTool; onChange: (t: EmailTool) => void }) {
  const [sheet, setSheet] = useState<null | "key" | "list" | "import">(null)
  const [key, setKey] = useState("")
  const [lists, setLists] = useState<RemoteList[] | null>(null)
  const [listId, setListId] = useState("")
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const { confirm, node } = useConfirm()
  const c = tool.connection

  const act = async (body: Record<string, unknown>, after?: (j: Json) => void) => {
    setBusy(true)
    try {
      const j = await post("/api/email/integrations", { provider: p, ...body })
      const next = (j.integrations as Record<P, EmailTool> | undefined)?.[p]
      if (next) onChange(next)
      if (j.note) toast(j.note)
      after?.(j)
      return j
    } catch (e) { fail(e); return null } finally { setBusy(false) }
  }
  const openLists = async () => {
    setSheet("list")
    setLists(null)
    await act({ op: "lists" }, (j) => { const l = (j.lists as RemoteList[]) ?? []; setLists(l); setListId(c?.list?.id ?? l[0]?.id ?? "") })
  }
  const disconnect = async () => {
    if (!(await confirm({ title: `Disconnect ${NAME[p]}?`, text: "People already on your Alphaa list stay there. Nothing changes in your account there.", confirmLabel: "Disconnect", danger: true }))) return
    await act({ op: "disconnect" })
  }

  if (!tool.configured) return <ConnectionCard logo={<Mark p={p} />} name={NAME[p]} state="off" status="Coming soon" />

  if (!c) {
    return (
      <>
        <ConnectionCard
          logo={<Mark p={p} />}
          name={NAME[p]}
          state="off"
          status={p === "mailchimp" ? "Import your audience, or send my emails through your Mailchimp." : "Import your list, or send my emails through your Klaviyo."}
          action={p === "mailchimp" ? <Button size="sm" variant="secondary" href="/api/email/connect/mailchimp">Connect</Button> : <Button size="sm" variant="secondary" onClick={() => setSheet("key")}>Connect</Button>}
        />
        <Sheet open={sheet === "key"} onClose={() => setSheet(null)} title="Connect Klaviyo" sub="Klaviyo connects with a private API key from your own account." footer={<Button variant="primary" loading={busy} disabled={!key.trim().startsWith("pk_")} onClick={() => void act({ op: "key", key }, () => { setSheet(null); setKey("") })}>Connect</Button>}>
          <ol className="xe-steps">
            <li><b>In Klaviyo, open Settings, then API keys</b><span>Choose Create Private API Key.</span></li>
            <li><b>Give it Read access to Accounts, Lists and Profiles, and Full access to Campaigns and Templates</b><span>That’s all I need to read your list and add drafts.</span></li>
            <li><b>Paste it here</b><span>I keep it encrypted and never show it again.</span></li>
          </ol>
          <Field label="Private API key"><TextInput value={key} onChange={(e) => setKey(e.target.value)} placeholder="pk_…" autoComplete="off" spellCheck={false} /></Field>
        </Sheet>
      </>
    )
  }

  const broken = c.status === "broken"
  return (
    <>
      <ConnectionCard
        logo={<Mark p={p} />}
        name={NAME[p]}
        state={broken ? "warn" : c.list ? "ok" : "warn"}
        status={broken ? `${c.error ?? "The connection stopped working"}. Connect it again.` : c.list ? `Connected as ${c.account}. Using “${c.list.name}”${c.list.count != null ? ` (${c.list.count.toLocaleString("en-US")} people)` : ""}.` : `Connected as ${c.account}. Pick which list to use.`}
        synced={c.lastImport ? `Last import added ${c.lastImport.added.toLocaleString("en-US")} on ${new Date(c.lastImport.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : undefined}
        action={
          <>
            {broken ? (p === "mailchimp" ? <Button size="sm" variant="primary" href="/api/email/connect/mailchimp">Reconnect</Button> : <Button size="sm" variant="primary" onClick={() => setSheet("key")}>Add key again</Button>)
              : c.list ? <Button size="sm" variant="secondary" onClick={() => { setConsent(false); setSheet("import") }}>Import subscribers</Button>
              : <Button size="sm" variant="primary" onClick={() => void openLists()}>Pick a list</Button>}
            <Menu label={`${NAME[p]} options`} items={[{ label: "Change list", onClick: () => void openLists() }, "sep", { label: "Disconnect", danger: true, onClick: () => void disconnect() }]} />
          </>
        }
      />
      <Sheet open={sheet === "list"} onClose={() => setSheet(null)} title={`Pick your ${p === "mailchimp" ? "audience" : "list"}`} footer={<Button variant="primary" loading={busy} disabled={!listId} onClick={() => void act({ op: "pick", listId }, () => setSheet(null))}>Use this one</Button>}>
        {lists == null ? <Skeleton kind="row" rows={2} /> : lists.length ? (
          <Field label={p === "mailchimp" ? "Audience" : "List"}><Select value={listId} onChange={(e) => setListId(e.target.value)} options={lists.map((l) => ({ value: l.id, label: l.count != null ? `${l.name} (${l.count.toLocaleString("en-US")})` : l.name }))} /></Field>
        ) : <p className="ax-t13 xe-mut">I didn’t find any lists in that account.</p>}
      </Sheet>
      <Sheet open={sheet === "import"} onClose={() => setSheet(null)} title={`Import from ${NAME[p]}`} sub={c.list ? `From “${c.list.name}”` : undefined} footer={<Button variant="primary" loading={busy} disabled={!consent} onClick={() => void act({ op: "import", consent: true }, () => setSheet(null))}>Import them</Button>}>
        <ul className="xe-bul">
          <li>I only bring in people subscribed to email there. Unsubscribed, cleaned and suppressed people stay out.</li>
          <li>Anyone who unsubscribed from you here before stays off.</li>
          <li>Your list holds up to 2,000 people.</li>
        </ul>
        <label className="x3-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> These people signed up to hear from my business, and {NAME[p]} keeps their sign up record.</label>
      </Sheet>
      {p === "klaviyo" && (
        <Sheet open={sheet === "key"} onClose={() => setSheet(null)} title="Add your Klaviyo key again" footer={<Button variant="primary" loading={busy} disabled={!key.trim().startsWith("pk_")} onClick={() => void act({ op: "key", key }, () => { setSheet(null); setKey("") })}>Connect</Button>}>
          <Field label="Private API key"><TextInput value={key} onChange={(e) => setKey(e.target.value)} placeholder="pk_…" autoComplete="off" spellCheck={false} /></Field>
        </Sheet>
      )}
      {node}
    </>
  )
}

// ── 3. Hand an approved email to Mailchimp / Klaviyo ───────────────────────────

export function SendThroughButton({ campaignId, tools, verified }: { campaignId: string; tools: EmailData["tools"]; verified: boolean }) {
  const router = useRouter()
  const ready = (["mailchimp", "klaviyo"] as const).filter((p) => tools[p].configured && tools[p].connection?.list && tools[p].connection?.status !== "broken")
  const [open, setOpen] = useState(false)
  const [p, setP] = useState<P>(ready[0] ?? "mailchimp")
  const [schedule, setSchedule] = useState(false)
  const [when, setWhen] = useState("")
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!ready.length) return null
  const list = tools[p].connection?.list
  const go = async () => {
    setBusy(true)
    try {
      const j = await post("/api/email/integrations", { op: "push", provider: p, id: campaignId, ...(schedule && when ? { when: new Date(when).toISOString() } : {}) })
      toast(j.note ?? "Done.")
      setOpen(false)
      if (typeof j.url === "string") window.open(j.url, "_blank", "noopener")
      router.refresh()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }
  return (
    <>
      <Button variant="secondary" onClick={() => { setOk(false); setOpen(true) }}>Send through {ready.length === 1 ? NAME[ready[0]] : "my email tool"}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Send through ${NAME[p]}`} sub={list ? `To “${list.name}”${list.count != null ? `, ${list.count.toLocaleString("en-US")} people` : ""}` : undefined} footer={<Button variant="primary" loading={busy} disabled={!ok || (schedule && !when)} onClick={() => void go()}>{schedule ? "Schedule it" : `Put it in ${NAME[p]}`}</Button>}>
        {ready.length > 1 && <Field label="Which tool"><Select value={p} onChange={(e) => setP(e.target.value as P)} options={ready.map((x) => ({ value: x, label: NAME[x] }))} /></Field>}
        <ul className="xe-bul">
          <li>I add it to {NAME[p]} as a draft campaign: subject, preview line and this email, with {NAME[p]}’s own unsubscribe link.</li>
          <li>{NAME[p]} sends it from the sender you verified there. Replies come to you.</li>
          <li>Without a time it waits there as a draft until you send it.</li>
        </ul>
        <label className="x3-check"><input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} /> Schedule it for a time I pick</label>
        {schedule && <Field label="Send at (your time)" hint={p === "mailchimp" ? "Mailchimp sends on the quarter hour. A paid Mailchimp plan is needed to schedule." : undefined}><TextInput type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>}
        <label className="x3-check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I’ve read this email and it’s OK to {schedule ? "send at that time" : "put in my account"}.</label>
      </Sheet>
    </>
  )
}

// ── How it sends: one way per brand, shown in the owner's order ────────────────

const MAILBOX_NOTES: Record<string, string> = {
  connected: "Connected. Your emails go out from your mailbox now.",
  refused: MAILBOX_REFUSAL,
  denied: "The mailbox wasn’t connected.",
  expired: "That sign in expired. Try again.",
  failed: "The mailbox didn’t connect. Try again.",
}

type Sending = EmailData["sending"]
type Method = NonNullable<Sending["method"]>

export function SendOptions({ data, onConnectTool }: { data: EmailData; onConnectTool: () => void }) {
  const router = useRouter()
  const [s, setS] = useState<Sending>(data.sending)
  useEffect(() => setS(data.sending), [data.sending])
  const [busy, setBusy] = useState<string | null>(null)
  const [showDomain, setShowDomain] = useState(!!data.sender)
  const { confirm, node } = useConfirm()

  // Back from the Unipile sign in: /api/email/mailbox/callback adds ?mailbox=<result>.
  useEffect(() => {
    const u = new URL(window.location.href)
    const note = u.searchParams.get("mailbox")
    if (!note) return
    toast(MAILBOX_NOTES[note] ?? MAILBOX_NOTES.failed)
    u.searchParams.delete("mailbox")
    window.history.replaceState(null, "", u.toString())
    window.setTimeout(() => document.getElementById("sender")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
  }, [])

  const act = async (body: Record<string, unknown>, key: string) => {
    setBusy(key)
    try {
      const j = await post("/api/email/mailbox", body)
      if (typeof j.url === "string") { window.location.href = j.url; return }
      if (j.note) toast(j.note)
      router.refresh()
    } catch (e) { fail(e) } finally { setBusy(null) }
  }
  const disconnect = async () => {
    if (!(await confirm({ title: "Disconnect your mailbox?", text: "I stop sending from it straight away. Your list and drafts stay.", confirmLabel: "Disconnect", danger: true }))) return
    await act({ op: "disconnect" }, "disconnect")
  }

  const current = (m: Method) => s.method === m
  const tag = (m: Method, ready: boolean) =>
    current(m) && ready ? <Pill tone="ok" dot>Sending this way</Pill> : current(m) ? <Pill tone="warn" dot>Picked, not ready</Pill> : null
  const pickButton = (m: Method) => <Button size="sm" variant="secondary" loading={busy === `use-${m}`} onClick={() => void act({ op: "choose", method: m }, `use-${m}`)}>Use this</Button>

  const toolNames = (["mailchimp", "klaviyo"] as const).filter((p) => data.tools[p].connection?.list && data.tools[p].connection?.status !== "broken").map((p) => NAME[p])
  const mb = s.mailbox
  const dom = data.sender
  const domainVerified = dom?.status === "verified"

  return (
    <section id="sender" className="xe-send">
      <SectionHeader first title="How it sends" sub="Pick one. Nothing goes out until it’s set up, and never from my own address." />
      <div className="xe-opts" role="list" aria-label="Ways to send">
        <article role="listitem" className={`ax-card xe-opt${current("tool") ? " cur" : ""}`}>
          <div className="x3-row"><b>1. Your email tool</b>{tag("tool", s.ready.tool) ?? <Pill tone="info">Recommended if you use one</Pill>}</div>
          <p className="ax-t13 xe-mut">Klaviyo or Mailchimp sends my emails to your list there, with its own unsubscribe link.</p>
          <dl className="xe-facts">
            <div><dt>For</dt><dd>Businesses that already use Klaviyo or Mailchimp</dd></div>
            <div><dt>Speed</dt><dd>As fast as your tool sends</dd></div>
            <div><dt>Setup</dt><dd>About 2 minutes</dd></div>
          </dl>
          <div className="x3-acts">
            {s.ready.tool ? (
              <>
                <span className="ax-t11 xe-mut">Connected: {toolNames.join(" and ")}</span>
                {!current("tool") && pickButton("tool")}
              </>
            ) : <Button size="sm" variant={s.method ? "secondary" : "primary"} onClick={onConnectTool}>Connect Klaviyo or Mailchimp</Button>}
          </div>
        </article>

        <article role="listitem" className={`ax-card xe-opt${current("mailbox") ? " cur" : ""}`}>
          <div className="x3-row"><b>2. Your business mailbox</b>{tag("mailbox", s.ready.mailbox)}</div>
          <p className="ax-t13 xe-mut">Google Workspace or Microsoft 365. Emails come from the inbox you already use, and replies land there.</p>
          <dl className="xe-facts">
            <div><dt>For</dt><dd>Lists of a few hundred to about 2,000</dd></div>
            <div><dt>Speed</dt><dd>{s.cap ?? "Up to 1,500 a day on Google, 1,000 on Microsoft, spread over the day"}</dd></div>
            <div><dt>Setup</dt><dd>About a minute: sign in once</dd></div>
          </dl>
          <p className="ax-t11 xe-mut">Business email on your own domain only. I never send from a personal Gmail or Outlook.</p>
          {mb && (
            <div className={`xe-mb${mb.status === "ok" ? "" : " warn"}`}>
              <Glyph name="mail" size={16} />
              <span>{mb.status === "ok" ? (s.estimate ?? <b>{mb.email}</b>) : <><b>{mb.email}</b> · {mb.error ?? "Needs you to sign in again"}</>}</span>
            </div>
          )}
          <div className="x3-acts">
            {!s.mailboxOn ? <Pill tone="idle">Opens soon</Pill>
              : !mb ? <Button size="sm" variant={s.method ? "secondary" : "primary"} loading={busy === "link"} onClick={() => void act({ op: "link" }, "link")}>Connect my mailbox</Button>
              : mb.status !== "ok" ? <Button size="sm" variant="primary" loading={busy === "link"} onClick={() => void act({ op: "link" }, "link")}>Connect it again</Button>
              : !current("mailbox") ? pickButton("mailbox") : null}
            {mb && <Menu label="Mailbox options" items={[{ label: "Check it again", onClick: () => void act({ op: "check" }, "check") }, "sep", { label: "Disconnect", danger: true, onClick: () => void disconnect() }]} />}
          </div>
        </article>

        <article role="listitem" className={`ax-card xe-opt${current("domain") ? " cur" : ""}${s.bigList && !current("domain") ? " hint" : ""}`}>
          <div className="x3-row"><b>3. Your own domain</b>{tag("domain", s.ready.domain) ?? (s.bigList ? <Pill tone="info">Best for your list</Pill> : <Pill tone="idle">For big lists</Pill>)}</div>
          <p className="ax-t13 xe-mut">I send from an address on your website’s domain through my email service. Replies still come to you.</p>
          <dl className="xe-facts">
            <div><dt>For</dt><dd>Big lists, or no business mailbox</dd></div>
            <div><dt>Speed</dt><dd>The whole list in minutes</dd></div>
            <div><dt>Setup</dt><dd>About 15 minutes: add a few DNS records</dd></div>
          </dl>
          {s.bigList && <p className="ax-t11 xe-mut">Your list needs more than 3 days from your mailbox. Your own domain sends it in minutes.</p>}
          <div className="x3-acts">
            {domainVerified ? (!current("domain") && pickButton("domain"))
              : <Button size="sm" variant={s.bigList ? "primary" : "secondary"} onClick={() => { setShowDomain(true); window.setTimeout(() => document.getElementById("domain")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50) }}>{dom ? "See my DNS records" : "Set it up"}</Button>}
          </div>
        </article>
      </div>
      {!s.method && <p className="ax-t11 xe-mut">Sending stays off until one of these is ready.</p>}
      {(showDomain || dom) && <DomainStep initial={dom} />}
      {node}
    </section>
  )
}

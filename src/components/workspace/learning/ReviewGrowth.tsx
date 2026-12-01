"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Button, Field, Pill, SectionHeader, Skeleton, TextInput } from "@/components/workspace/ui"
import { toast } from "@/lib/workspace/events"
import { friendlyError } from "@/lib/errors"
import "./learning.css"

// Reviews page, two blocks (lib/learning):
//  - <ReviewAsk>: the review request I wrote, for the owner to send themselves: a draft in their
//    own email platform, Copy / Download, a text for their phone, the review link and a printable
//    QR card. I never send it and I keep no customer list.
//  - <ReviewContent>: what customers praise (from the synced Google reviews) and reviews that can
//    become a quote card: their words, word for word, first name only.

type Ask = { link: string; subject: string; emailText: string; sms: string; cardLine: string }
type AskData = { link: string | null; ask: Ask | null; qr: string | null; platform: { provider: string; name: string; ready: boolean } | null; hasAddress: boolean; error?: string }
const FREE_PLANS = [{ name: "Brevo", url: "https://www.brevo.com/pricing/" }, { name: "MailerLite", url: "https://www.mailerlite.com/pricing" }] as const

const copy = (text: string, done = "Copied") => navigator.clipboard?.writeText(text).then(() => toast(done), () => toast("I couldn’t copy that. Select the text and copy it yourself."))

export function ReviewAsk() {
  const [data, setData] = useState<AskData | null>(null)
  const [link, setLink] = useState("")
  const [busy, setBusy] = useState<"link" | "push" | null>(null)
  const [pushed, setPushed] = useState<{ platform: string; url: string | null; listName: string } | null>(null)

  const load = () => fetch("/api/workspace/review-ask").then((r) => r.json()).then((d: AskData) => setData(d)).catch(() => setData({ link: null, ask: null, qr: null, platform: null, hasAddress: false, error: "x" }))
  useEffect(() => { void load() }, [])

  async function post(body: object) {
    const res = await fetch("/api/workspace/review-ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string; platform?: string; url?: string | null; listName?: string } | null
    if (!res?.ok) { toast(friendlyError(d?.error, "That didn’t go through. Nothing changed.")); return null }
    return d
  }
  async function saveLink() {
    if (!link.trim()) return
    setBusy("link")
    const d = await post({ op: "link", url: link.trim() })
    setBusy(null)
    if (d) { toast("Saved your review link"); void load() }
  }
  async function push() {
    setBusy("push")
    const d = await post({ op: "push" })
    setBusy(null)
    if (d?.platform) { setPushed({ platform: d.platform, url: d.url ?? null, listName: d.listName ?? "" }); toast(`It’s in ${d.platform} as a draft`) }
  }
  function download() {
    if (!data?.ask) return
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([data.ask.emailText], { type: "text/plain;charset=utf-8" }))
    a.download = "review-request.txt"
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (data?.error) return null // not on this plan, or it didn’t load
  const p = data?.platform ?? null
  return (
    <section id="ask">
      <SectionHeader title="Ask customers for a review" sub="I write the request. You send it from your own email platform or your own phone, so it comes from you. I never send it and I keep no customer list." />
      {!data ? (
        <div className="ax-card xl-pad"><Skeleton kind="line" lines={4} /></div>
      ) : !data.ask || !data.link ? (
        <div className="ax-card xl-pad xl-stack">
          <p className="xl-mut">I need your Google review link first. On your Google listing, tap “Ask for reviews” and copy the link it shows.</p>
          <Field label="Your Google review link"><TextInput value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://g.page/r/…/review" inputMode="url" onKeyDown={(e) => { if (e.key === "Enter") void saveLink() }} /></Field>
          <div className="xl-row"><Button variant="primary" loading={busy === "link"} onClick={() => void saveLink()}>Save the link</Button></div>
        </div>
      ) : (
        <div className="xl-stack">
          <div className="ax-card xl-pad xl-ask">
            <div className="xl-stack">
              <div className="xl-group">The email · subject “{data.ask.subject}”</div>
              <div className="xl-ask__msg">{data.ask.emailText}</div>
              <div className="xl-row">
                {pushed ? (
                  <><Pill tone="ok" dot>In {pushed.platform} as a draft{pushed.listName ? ` for “${pushed.listName}”` : ""}</Pill>{pushed.url && <Button size="sm" href={pushed.url} external>Open it in {pushed.platform}</Button>}</>
                ) : p?.ready ? (
                  <Button variant="primary" loading={busy === "push"} onClick={() => void push()}>Put it in {p.name}</Button>
                ) : p ? (
                  <Button variant="primary" href="/dashboard/email#platform">Finish setting up {p.name}</Button>
                ) : null}
                <Button onClick={() => void copy(data.ask!.emailText, "Email copied")}>Copy the email</Button>
                <Button variant="ghost" onClick={download}>Download</Button>
              </div>
              {pushed && <p className="xl-mut">It’s a draft. In {pushed.platform}, pick who gets it (your recent customers) and send it when you’re ready. Your customer list stays there.</p>}
              {p?.ready && !pushed && <p className="xl-mut">It goes in as a draft. You pick who gets it in {p.name} and you send it. To ask many customers at once, upload your recent customers there. I don’t store lists.</p>}
              {!p && (
                <div className="xl-stack">
                  <p className="xl-mut"><b>No email tool yet?</b> Brevo and MailerLite both have free plans. Sign up, add your customers there, then <Link href="/dashboard/email#platform">connect it here</Link>.</p>
                  <div className="xl-row">{FREE_PLANS.map((f) => <Button key={f.name} size="sm" href={f.url} external>{f.name} ↗</Button>)}</div>
                </div>
              )}
              <div className="xl-group">The text message · {data.ask.sms.length} characters</div>
              <div className="xl-ask__msg">{data.ask.sms}</div>
              <div className="xl-row">
                <Button onClick={() => void copy(data.ask!.sms, "Text copied")}>Copy the text</Button>
                <Button variant="ghost" href={`sms:?&body=${encodeURIComponent(data.ask.sms)}`}>Open in Messages</Button>
              </div>
              <p className="xl-mut">Send the same ask to every customer. Google doesn’t allow asking only happy customers or offering anything in return.</p>
            </div>
            <div className="xl-qr">
              <div className="xl-group">For your counter</div>
              {data.qr && <div dangerouslySetInnerHTML={{ __html: data.qr }} />}
              <Button size="sm" href="/api/workspace/review-ask?card=1" external>Print the QR card</Button>
              <div className="xl-link">{data.link}</div>
              <Button size="sm" variant="ghost" onClick={() => void copy(data.link!, "Link copied")}>Copy the link</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

type Theme = { id: string; theme: string; count: number; of: number; quote: string }
type Card = { reviewId: string; quote: string; name: string | null; rating: number; at: string }

export function ReviewContent() {
  const [data, setData] = useState<{ themes: Theme[]; cards: Card[]; of: number } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [made, setMade] = useState<Record<string, boolean>>({})
  useEffect(() => {
    fetch("/api/workspace/review-posts").then((r) => (r.ok ? r.json() : null)).then((d) => setData(d ?? { themes: [], cards: [], of: 0 })).catch(() => setData({ themes: [], cards: [], of: 0 }))
  }, [])

  async function make(c: Card) {
    setBusy(c.reviewId)
    const res = await fetch("/api/workspace/review-posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "make", reviewId: c.reviewId }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string } | null
    setBusy(null)
    if (!res?.ok) return toast(friendlyError(d?.error, "I couldn’t make that post just now. Try again in a minute."))
    setMade((m) => ({ ...m, [c.reviewId]: true }))
    toast("It’s a draft in Social Studio, waiting for your OK")
  }

  if (!data || (!data.themes.length && !data.cards.length)) return null
  return (
    <section id="praise">
      <SectionHeader title="What your customers say" sub="Real words from your Google reviews. I plan posts around what they praise, and a review can become a post: their words exactly, first name only." />
      <div className="xl-stack">
        {data.themes.length > 0 && (
          <div className="ax-card xl-pad xl-stack">
            <div className="xl-group">What they praise most</div>
            <div className="xl-themes">{data.themes.map((t) => <Pill key={t.id} tone="ok">{t.theme} · {t.count} of {t.of} reviews</Pill>)}</div>
          </div>
        )}
        {data.cards.length > 0 && (
          <div className="xl-quotes">
            {data.cards.map((c) => (
              <article key={c.reviewId} className="ax-card xl-quote">
                <q>{c.quote}</q>
                <div className="xl-quote__who">{c.name ?? "A customer"} · {c.rating} stars on Google</div>
                <div className="xl-row">
                  {made[c.reviewId] ? <><Pill tone="ok" dot>Draft made</Pill><Button size="sm" href="/dashboard/social">See it in Social Studio</Button></> : <Button size="sm" loading={busy === c.reviewId} disabled={!!busy} onClick={() => void make(c)}>Make it a post</Button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

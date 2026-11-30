"use client"

import { friendlyError } from "@/lib/errors"
import { useEffect, useState } from "react"
import type { EmailData, CampaignCard } from "@/lib/workspace/email"
import { PROVIDER_NAME } from "@/lib/email-integrations/types"
import { askAlphaa, ISLAND_EVENT, toast } from "@/lib/workspace/events"
import type { Need } from "@/lib/needs-rules"
import { useCan } from "./role"
import { Button, EmptyState, Glyph, List, ListRow, PageHeader, Pill, PlanGate, SectionHeader, Skeleton, Tabs, useInspector, useTabParam } from "./ui"
import { CopyEmail, HandOffButton, YourPlatform } from "./EmailSetup"
import { DraftFeedback } from "./learning/DraftFeedback"
import { NeedConnection } from "./NeedConnection"
import "./p3.css"

// Email & Flows: I write the customer emails, the business's own email platform sends them (owner
// decision 2026-11-28). "How it runs" = your email platform, the monthly note (steps you can tap)
// and this month's note as the real email with "Put it in <platform>" or Copy / Download HTML.
// Opens and clicks live in their platform, so they're never shown here.

type Tab = "flow" | "emails"
const TABS = ["flow", "emails"] as const
const tone = (pc: CampaignCard["pc"]) => (pc === "g" ? "ok" : pc === "b" ? "info" : pc === "a" ? "warn" : "idle") as "ok" | "info" | "warn" | "idle"

export function EmailView({ data }: { data: EmailData | null }) {
  const { node, open } = useInspector()
  const [tab, setTab] = useTabParam<Tab>(TABS, "flow")
  // Approved with no email platform: "Approved, waiting for a connection" (lib/needs.ts).
  const [held, setHeld] = useState<boolean>(!!data?.issueWaiting)
  const [holdBusy, setHoldBusy] = useState(false)
  const canPublish = useCan("publish")
  async function hold(on: boolean) {
    if (!data?.issue) return
    setHoldBusy(true)
    const res = await fetch("/api/workspace/needs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(on ? { op: "hold", kind: "email", id: data.issue.id } : { op: "undo", kind: "email", id: data.issue.id }) }).catch(() => null)
    const d = (await res?.json().catch(() => null)) as { error?: string; message?: string; need?: Need | null } | null
    setHoldBusy(false)
    if (!res?.ok) return toast(friendlyError(d?.error, "That didn’t go through. Nothing changed."))
    setHeld(on)
    toast(on ? d?.need?.held ?? "Approved. It goes into your email platform as a draft as soon as one is connected." : "Back to a draft")
  }
  useEffect(() => {
    if (!data?.island) return
    const t = window.setTimeout(() => window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: data.island })), 0)
    return () => { window.clearTimeout(t); window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: null })) }
  }, [data?.island])

  const sub = "I write emails to your own customers in your voice and put them in your email platform, ready to send."
  const pill = <Pill tone="info">Pro</Pill>
  if (!data) {
    return (
      <>
        <PageHeader title="Email & Flows" sub={sub} pill={pill} />
        <PlanGate plan="Pro" title="Email comes with the Pro plan" text="Pro adds emails to your past customers (written by me, sent by your email platform), social posts, Google posts, review replies and lead tracking." />
      </>
    )
  }

  const tool = data.ready ? PROVIDER_NAME[data.ready] : null
  const toPlatform = () => { setTab("flow"); window.setTimeout(() => document.getElementById("platform")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50) }
  const handed = data.campaigns.filter((c) => c.via)
  const last = handed[0]
  const nodes = [
    { next: !tool, k: "Goes to", t: tool ?? "Your email platform", d: tool ? "Your list there, with its own unsubscribe link" : "Connect yours, or copy the email", go: toPlatform },
    { next: !!tool && !data.address, k: "I write", t: "One email a month", d: "In your voice, only facts you gave me", go: () => (data.issue ? document.getElementById("issue")?.scrollIntoView({ behavior: "smooth", block: "start" }) : askAlphaa({ chip: data.chips.write })) },
    { next: false, k: data.auto ? "Then" : "Waits for", t: data.auto ? "Into your platform" : "Your OK", d: data.auto ? "Autopilot puts it there as a draft. You send it" : "Turn on Autopilot to put it there without asking", go: () => askAlphaa({ topic: "autopilot", label: "What I do without asking" }) },
    { next: false, k: "Sent by", t: tool ?? "You", d: last ? `Last one handed over ${last.when}` : "Nothing handed over yet", go: () => setTab("emails") },
  ]

  // The drafted issue is the first row under Emails, even before the list loads it as a campaign.
  const issueRow = data.issue && !data.campaigns.some((c) => c.id === data.issue!.id) ? data.issue : null
  const openCampaign = (c: CampaignCard) => open({ eb: `Email · ${c.status}`, title: c.subject, rows: [{ k: "Preview line", v: c.preview }, { k: "Body", v: c.body.join("\n\n"), box: true }, ...(c.via ? [{ k: "Where it is", v: `In your ${PROVIDER_NAME[c.via.provider] ?? "email platform"} for “${c.via.listName}”. ${c.via.scheduledFor ? "It sends it at the time you picked." : "It waits there as a draft until you send it."}`, ...(c.via.url ? { href: c.via.url } : {}) }] : [])], cta: { label: "Open it in chat", topic: "email" } })

  return (
    <>
      <PageHeader
        title="Email & Flows"
        sub={sub}
        pill={pill}
        tabs={<Tabs<Tab> label="Email sections" value={tab} onChange={setTab} tabs={[{ key: "flow", label: "How it runs" }, { key: "emails", label: "Emails", count: (data.campaigns.length + (issueRow ? 1 : 0)) || undefined }]} />}
      />

      {!data.address && (
        <section className="ax-card ax-q x3-top">
          <div className="x3-qb">
            <span className="ax-eb">One question · a new fact</span>
            <p className="t">What’s your business mailing address?</p>
            <p className="s">The law (CAN-SPAM, CASL) needs it at the bottom of every marketing email, so I put it in every email I write.</p>
          </div>
          <div className="acts"><Button variant="primary" onClick={() => askAlphaa({ chip: data.chips.address })}>Add my address</Button></div>
        </section>
      )}

      {tab === "flow" && (
        <div className="x3-col x3-top">
          <YourPlatform data={data} />
          <section>
            <SectionHeader title="The monthly note" sub="Tap any step to change it." />
            <div className="ax-card x3-flow" role="list" aria-label="How the monthly note runs">
              {nodes.map((n, i) => (
                <button key={i} type="button" role="listitem" className={`x3-node${n.next ? " next" : ""}`} onClick={n.go}>
                  <span className="x3-node__n"><i>{i + 1}</i>{n.k}</span>
                  <span className="x3-node__t">{n.t}</span>
                  <span className="x3-node__d">{n.d}</span>
                </button>
              ))}
            </div>
          </section>

          {data.issue ? (
            <section className="ax-card x3-issue" id="issue">
              <div className="x3-issue__h">
                <div>
                  <div className="ax-eb">Issue #{data.issue.number} · {data.issue.subject}</div>
                  <div className="x3-issue__t">{tool ? `This month’s note. Put it in ${tool} and send it from there.` : data.address ? "This month’s note. Copy it into your email tool, or connect your platform above." : "This month’s note. Add your mailing address and it’s ready to hand off."}</div>
                </div>
                <div className="x3-acts">
                  {data.address && tool && <HandOffButton campaignId={data.issue.id} tools={data.tools} />}
                  {(tool || !data.need) && <CopyEmail issue={data.issue} />}
                  {!data.address && <Button variant="primary" onClick={() => askAlphaa({ chip: data.chips.address })}>Add my address</Button>}
                </div>
              </div>
              <DraftFeedback kind="email" itemId={data.issue.id} topic={data.issue.subject} />
              {/* No platform yet: the same ask as everywhere else, right beside the email it unlocks. */}
              {!tool && data.need && data.address && (
                <NeedConnection
                  className="x3-issue__need"
                  compact
                  approved={held}
                  need={{ ...data.need, options: [] }}
                  onUndo={held && canPublish ? () => void hold(false) : null}
                  extra={<>
                    {!held && canPublish && <Button size="sm" variant="primary" loading={holdBusy} onClick={() => void hold(true)}>Approve it</Button>}
                    {data.need.options.length > 0 && <Button size="sm" variant={held || !canPublish ? "primary" : "secondary"} onClick={toPlatform}>Pick my email platform</Button>}
                    <CopyEmail issue={data.issue} />
                  </>}
                />
              )}
              <iframe title={`Issue #${data.issue.number}`} srcDoc={data.issue.html} sandbox="" loading="lazy" />
            </section>
          ) : data.writingIssue ? (
            <section className="ax-card x3-pad" aria-busy="true">
              <div className="x3-row"><b>I’m writing this month’s note</b><Pill tone="info" dot>Writing</Pill></div>
              <Skeleton kind="line" width="60%" /><Skeleton kind="line" /><Skeleton kind="line" width="80%" />
              <div className="ax-t11">It shows up here in a minute or two.</div>
            </section>
          ) : null}

          <div className="x3-next"><Glyph name="clock" size={16} /><span><b>Next:</b> a welcome email for each new customer, and a win back note for customers you haven’t seen in a while.</span></div>
        </div>
      )}

      {tab === "emails" && (
        <div className="x3-col x3-top">
          {issueRow || data.campaigns.length ? (
            <List card label="Emails">
              {issueRow && (
                <ListRow
                  lead={<span className="xd-row__ic"><Glyph name="mail" size={16} /></span>}
                  title={issueRow.subject}
                  meta={`Issue #${issueRow.number} · ready for your OK`}
                  end={<Pill tone="idle">Draft</Pill>}
                  onClick={() => { setTab("flow"); window.setTimeout(() => document.getElementById("issue")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50) }}
                  wrapEnd
                />
              )}
              {data.campaigns.map((c) => (
                <ListRow
                  key={c.id}
                  lead={<span className="xd-row__ic"><Glyph name="mail" size={16} /></span>}
                  title={c.subject}
                  meta={c.via ? `Handed to ${PROVIDER_NAME[c.via.provider] ?? "your email platform"} for “${c.via.listName}” · ${c.when}` : c.preview}
                  end={<Pill tone={tone(c.pc)}>{c.status}</Pill>}
                  onClick={() => openCampaign(c)}
                  wrapEnd
                />
              ))}
            </List>
          ) : data.writingIssue ? (
            <div className="ax-card x3-pad"><Skeleton kind="row" rows={1} /><div className="ax-t11">I’m writing this month’s note. It shows up here in a minute or two.</div></div>
          ) : (
            <EmptyState
              icon={<Glyph name="mail" size={22} />}
              title="No emails yet"
              text="I write one in your voice from what’s new at your business. You see it before it goes anywhere."
              actions={<Button variant="primary" onClick={() => askAlphaa({ chip: data.chips.write })}>Write an email</Button>}
            />
          )}
        </div>
      )}
      {node}
    </>
  )
}

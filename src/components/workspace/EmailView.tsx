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
import { EmailFlows } from "./EmailFlows"
import { DraftFeedback } from "./learning/DraftFeedback"
import { NeedConnection } from "./NeedConnection"
import "./p3.css"

// Email & Flows: I write the customer emails, the business's own email platform sends them (owner
// decision 2026-11-28). "This month" reads as one story (voice guide 2026-12-01): this month's email
// as the real email with "Put it in <platform>" or Copy / Download HTML → how each month runs (one
// sentence per step, each tappable) → your email platform → what's coming. Opens and clicks live in
// their platform, so they're never shown here.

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
    toast(on ? d?.need?.held ?? "Approved. It lands in your email platform as a draft the moment you connect one." : "Back to a draft. Nothing went anywhere.")
  }
  useEffect(() => {
    if (!data?.island) return
    const t = window.setTimeout(() => window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: data.island })), 0)
    return () => { window.clearTimeout(t); window.dispatchEvent(new CustomEvent<string | null>(ISLAND_EVENT, { detail: null })) }
  }, [data?.island])

  const sub = "I write to your customers in your voice, and you approve each email. It lands in your email platform ready to send, and shows in your Calendar too."
  const pill = <Pill tone="info">Pro</Pill>
  if (!data) {
    return (
      <>
        <PageHeader title="Email & Flows" sub={sub} pill={pill} />
        <PlanGate plan="Pro" title="Email your customers with Pro" text="On Pro I write to your past customers in your voice, and your email platform sends it. Social posts, Google posts, review replies and lead tracking come with it." />
      </>
    )
  }

  const tool = data.ready ? PROVIDER_NAME[data.ready] : null
  const toPlatform = () => { setTab("flow"); window.setTimeout(() => document.getElementById("platform")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50) }
  const handed = data.campaigns.filter((c) => c.via)
  const last = handed[0]
  // How each month runs, as one sentence per step in the order it happens (no fragment labels).
  // Every step is still tappable: it opens the thing that step is about.
  const steps = [
    { next: !!tool && !data.address, t: "I write one email a month, in your voice.", d: "Only from facts you’ve given me.", go: () => (data.issue ? document.getElementById("issue")?.scrollIntoView({ behavior: "smooth", block: "start" }) : askAlphaa({ chip: data.chips.write })) },
    { next: false, t: data.auto ? "Autopilot gives the OK for you." : "You read it and give your OK.", d: data.auto ? "Your call. Change it any time." : "Rather skip this step? Turn on Autopilot.", go: () => askAlphaa({ topic: "autopilot", label: "What I do without asking" }) },
    { next: !tool, t: tool ? `It lands in ${tool} as a draft.` : "It lands in your email platform as a draft.", d: tool ? "Addressed to your list, with its own unsubscribe link." : "Pick yours when you’re ready, or copy the email.", go: toPlatform },
    { next: false, t: tool ? `You press send in ${tool}.` : "You press send there, never me.", d: last ? `The last one went over ${last.when}.` : "Every email I hand over shows under All emails.", go: () => setTab("emails") },
  ]

  // The drafted issue is the first row under Emails, even before the list loads it as a campaign.
  const issueRow = data.issue && !data.campaigns.some((c) => c.id === data.issue!.id) ? data.issue : null
  const openCampaign = (c: CampaignCard) => open({ eb: `Email · ${c.status}`, title: c.subject, rows: [{ k: "Preview line", v: c.preview }, { k: "The email", v: c.body.join("\n\n"), box: true }, ...(c.via ? [{ k: "Where it is now", v: `In ${PROVIDER_NAME[c.via.provider] ?? "your email platform"}, for “${c.via.listName}”. ${c.via.scheduledFor ? "It goes out at the time you picked." : "It waits there as a draft until you press send."}`, ...(c.via.url ? { href: c.via.url } : {}) }] : [])], cta: { label: "Open it in chat", topic: "email" } })

  return (
    <>
      <PageHeader
        title="Email & Flows"
        sub={sub}
        pill={pill}
        tabs={<Tabs<Tab> label="Email sections" value={tab} onChange={setTab} tabs={[{ key: "flow", label: "This month" }, { key: "emails", label: "All emails", count: (data.campaigns.length + (issueRow ? 1 : 0)) || undefined }]} />}
      />

      {!data.address && (
        <section className="ax-card ax-q x3-top">
          <div className="x3-qb">
            <span className="ax-eb">One quick thing</span>
            <p className="t">What’s your business mailing address?</p>
            <p className="s">The law asks for it at the bottom of every marketing email. Tell me once and I’ll add it to each one.</p>
          </div>
          <div className="acts"><Button variant="primary" onClick={() => askAlphaa({ chip: data.chips.address })}>Add my address</Button></div>
        </section>
      )}

      {tab === "flow" && (
        <div className="x3-col x3-top">
          {data.issue ? (
            <section className="ax-card x3-issue" id="issue">
              <div className="x3-issue__h">
                <div>
                  <div className="ax-eb">Issue #{data.issue.number} · {data.issue.subject}</div>
                  <div className="x3-issue__t">{tool ? `This month’s email is ready. Put it in ${tool} and press send there.` : data.address ? "This month’s email is ready. Pick your email platform below, or copy it into any tool." : "This month’s email is written. Add your mailing address above and it’s ready to go."}</div>
                </div>
                <div className="x3-acts">
                  {data.address && tool && <HandOffButton campaignId={data.issue.id} tools={data.tools} />}
                  {(tool || !data.need) && <CopyEmail issue={data.issue} />}
                  {/* The address is asked ONCE, in the card at the top of this page (never a second button here). */}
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
                    {!held && canPublish && <Button size="sm" variant="primary" loading={holdBusy} onClick={() => void hold(true)}>Approve</Button>}
                    {data.need.options.length > 0 && <Button size="sm" variant={held || !canPublish ? "primary" : "secondary"} onClick={toPlatform}>Pick my email platform</Button>}
                    <CopyEmail issue={data.issue} />
                  </>}
                />
              )}
              <iframe title={`Issue #${data.issue.number}`} srcDoc={data.issue.html} sandbox="" loading="lazy" />
            </section>
          ) : data.ask ? (
            <section className="ax-card ax-q" id="issue">
              <div className="x3-qb">
                <span className="ax-eb">{data.ask.title}</span>
                <p className="t">{data.ask.text}</p>
                <p className="s">{data.ask.why}</p>
              </div>
              <div className="acts"><Button variant="primary" onClick={() => askAlphaa({ chip: data.ask!.chip })}>{data.ask.chip.label}</Button></div>
            </section>
          ) : data.writingIssue ? (
            <section className="ax-card x3-pad" aria-busy="true">
              <div className="x3-row"><b>I’m writing this month’s email</b><Pill tone="info" dot>Writing</Pill></div>
              <Skeleton kind="line" width="60%" /><Skeleton kind="line" /><Skeleton kind="line" width="80%" />
              <div className="ax-t11">It’ll be here in a minute or two, ready for you to read.</div>
            </section>
          ) : null}

          <section>
            <SectionHeader first={!data.issue && !data.writingIssue && !data.ask} title="How each month runs" sub="Four steps, start to send. Tap any one to change it." />
            <ol className="ax-card x3-run" aria-label="How each month runs">
              {steps.map((s, i) => (
                <li key={i}>
                  <button type="button" className={`x3-run__s${s.next ? " next" : ""}`} onClick={s.go}>
                    <i aria-hidden="true">{i + 1}</i>
                    <span className="x3-run__b"><b>{s.t}</b><small>{s.d}</small></span>
                    <span className="x3-run__c" aria-hidden="true"><Glyph name="chevron" size={14} /></span>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          <YourPlatform data={data} />

          <EmailFlows />

          <div className="x3-next"><Glyph name="clock" size={16} /><span><b>Coming next:</b> a welcome email for every new customer, and a win back email for the ones you haven’t seen in a while.</span></div>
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
                  meta={c.via ? `In ${PROVIDER_NAME[c.via.provider] ?? "your email platform"} for “${c.via.listName}” · ${c.when}` : c.preview}
                  end={<Pill tone={tone(c.pc)}>{c.status}</Pill>}
                  onClick={() => openCampaign(c)}
                  wrapEnd
                />
              ))}
            </List>
          ) : data.writingIssue ? (
            <div className="ax-card x3-pad"><Skeleton kind="row" rows={1} /><div className="ax-t11">I’m writing this month’s email. It’ll be here in a minute or two.</div></div>
          ) : (
            <EmptyState
              icon={<Glyph name="mail" size={22} />}
              title="Ready for your first email"
              text="Tap below and I’ll write it in your voice, from what’s new at your business. You read it before it goes anywhere."
              bullets={["Your voice, your real facts", "One tap to approve", "Sent from your own email platform"]}
              actions={<Button variant="primary" onClick={() => askAlphaa({ chip: data.chips.write })}>Write my first email</Button>}
            />
          )}
        </div>
      )}
      {node}
    </>
  )
}

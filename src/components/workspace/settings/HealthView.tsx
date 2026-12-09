"use client"

import { DataTable, EmptyState, PageHeader, Pill, StatRow, StatTile, Tabs, useTabParam, type Column } from "@/components/workspace/ui"
import type { EmailStat, EventCount, Funnel, HealthRow, ReasonCount } from "@/lib/retention/health"
import "./settings.css"
import "./retention.css"

// Founders only: who is at risk and why, how far new customers get, what owners do, why they
// start cancelling, and how our own emails land. Numbers come from lib/retention/health.ts.
export type HealthData = { rows: HealthRow[]; funnel: Funnel; events: EventCount[]; reasons: ReasonCount[]; emails: EmailStat[]; suppressed: number; webhookOn: boolean }

const TABS = ["brands", "funnel", "cancels", "emails"] as const
const DAY = 86_400_000
const ago = (iso: string | null) => {
  if (!iso) return "Never"
  const d = Math.floor((Date.now() - Date.parse(iso)) / DAY)
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`
}
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "·")
const EVENT_LABEL: Record<string, string> = {
  connected: "Connected something", draft_approved: "Approved a draft", draft_edited: "Edited a draft", draft_deleted: "Deleted a draft", published: "Something published",
  setup_skipped: "Skipped a setup step", cancel_started: "Opened the cancel flow", cancel_reason: "Gave a reason", cancel_offer_shown: "Saw an offer", cancel_confirmed: "Cancelled",
  cancel_undone: "Undid a cancel", cancel_kept: "Left the flow, stayed", offer_accepted: "Accepted an offer", pause_resumed: "Pause ended", plan_ended: "Plan ended", reactivated: "Came back",
  payment_failed: "Payment failed", payment_recovered: "Payment recovered",
}

export function HealthView({ data }: { data: HealthData }) {
  const [tab, setTab] = useTabParam(TABS, "brands")
  const risky = data.rows.filter((r) => r.risks.length).length
  const f = data.funnel

  const cols: Column<HealthRow>[] = [
    { key: "brand", label: "Brand", value: (r) => r.name, render: (r) => <span className="xs-cell"><b>{r.name}</b><span>{r.email}</span></span>, sortable: true },
    { key: "risk", label: "At risk", value: (r) => r.risks.length, sortable: true, render: (r) => r.risks.length ? <span className="xr-risk">{r.risks.map((x) => <Pill key={x.key} tone={x.key === "payment_failed" || x.key === "cancel_scheduled" ? "bad" : "warn"}>{x.text}</Pill>)}</span> : <Pill tone="ok">Fine</Pill> },
    { key: "plan", label: "Plan", value: (r) => r.plan, sortable: true, render: (r) => <>{r.plan}{r.state && <span className="xr-sub">{r.state}</span>}</> },
    { key: "days", label: "Days in", num: true, value: (r) => r.daysIn, sortable: true },
    { key: "renew", label: "Renews in", num: true, value: (r) => r.renewsIn, render: (r) => (r.renewsIn === null ? "·" : `${r.renewsIn}d`), sortable: true, hideOnCards: true },
    { key: "conn", label: "Connected", num: true, value: (r) => r.connections.length, render: (r) => <span title={r.connections.join(", ")}>{r.connections.length}{r.connections.length > 0 && <span className="xr-sub">{r.connections.join(", ")}</span>}</span>, sortable: true },
    { key: "approve", label: "Last approval", value: (r) => r.lastApprovalAt ?? "", render: (r) => <>{ago(r.lastApprovalAt)}<span className="xr-sub">{r.approvals14} in 14 days{r.autopilot ? " · Autopilot on" : ""}</span></>, sortable: true },
    { key: "publish", label: "Last publish", value: (r) => r.lastPublishAt ?? "", render: (r) => ago(r.lastPublishAt), sortable: true, hideOnCards: true },
    { key: "wait", label: "Drafts waiting", num: true, value: (r) => r.draftsWaiting, sortable: true, hideOnCards: true },
    { key: "trend", label: "Named in AI answers", value: (r) => r.trend ?? "", render: (r) => r.trend ? <>{r.trend}{r.trendDir && <span className="xr-sub">{r.trendDir === "up" ? "Going up" : r.trendDir === "down" ? "Going down" : "Flat"}</span>}</> : "Not measured yet", hideOnCards: true },
    { key: "pay", label: "Payment", value: (r) => r.payment, render: (r) => r.payment === "failed" ? <Pill tone="bad">Failed</Pill> : r.payment === "ok" ? "OK" : "No charge", sortable: true, hideOnCards: true },
  ]
  const eventCols: Column<EventCount>[] = [
    { key: "name", label: "What owners did", value: (r) => EVENT_LABEL[r.name] ?? r.name, sortable: true },
    { key: "count", label: "Times", num: true, value: (r) => r.count, sortable: true },
    { key: "brands", label: "Brands", num: true, value: (r) => r.brands, sortable: true },
  ]
  const reasonCols: Column<ReasonCount>[] = [
    { key: "label", label: "Reason given", value: (r) => r.label, sortable: true },
    { key: "count", label: "Times", num: true, value: (r) => r.count, sortable: true },
    { key: "stayed", label: "Stayed", num: true, value: (r) => r.stayed, sortable: true },
    { key: "cancelled", label: "Cancelled", num: true, value: (r) => r.cancelled, sortable: true },
  ]
  const emailCols: Column<EmailStat>[] = [
    { key: "kind", label: "Email", value: (r) => r.kind, sortable: true },
    { key: "sent", label: "Sent", num: true, value: (r) => r.sent, sortable: true },
    { key: "delivered", label: "Delivered", num: true, value: (r) => r.delivered, render: (r) => `${r.delivered} (${pct(r.delivered, r.sent)})`, sortable: true },
    { key: "opened", label: "Opened", num: true, value: (r) => r.opened, render: (r) => `${r.opened} (${pct(r.opened, r.delivered || r.sent)})`, sortable: true },
    { key: "clicked", label: "Clicked", num: true, value: (r) => r.clicked, render: (r) => `${r.clicked} (${pct(r.clicked, r.delivered || r.sent)})`, sortable: true },
    { key: "bounced", label: "Bounced", num: true, value: (r) => r.bounced, sortable: true, hideOnCards: true },
    { key: "complained", label: "Spam reports", num: true, value: (r) => r.complained, sortable: true, hideOnCards: true },
    { key: "skipped", label: "Held by the cap", num: true, value: (r) => r.skipped, sortable: true, hideOnCards: true },
  ]

  return (
    <div className="xs-page wide">
      <PageHeader
        title="Customer health"
        sub="Every paying brand, who is at risk and why. Test brands and reviewer logins are left out."
        tabs={<Tabs label="Customer health" value={tab} onChange={setTab} tabs={[{ key: "brands", label: "Brands", count: data.rows.length }, { key: "funnel", label: "Activation" }, { key: "cancels", label: "Cancels" }, { key: "emails", label: "Emails" }]} />}
      />
      <div className="xs-stack">
        {tab === "brands" && (
          <>
            <StatRow>
              <StatTile label="Brands" value={String(data.rows.length)} />
              <StatTile label="At risk" value={String(risky)} hint={risky ? "Sorted to the top" : "Nobody right now"} />
              <StatTile label="Payment failing" value={String(data.rows.filter((r) => r.payment === "failed").length)} />
              <StatTile label="Cancelling or paused" value={String(data.rows.filter((r) => r.state).length)} />
            </StatRow>
            <DataTable columns={cols} rows={data.rows} rowKey={(r) => r.id} stickyFirst label="Brands" empty={<EmptyState plain title="No paying brands yet" text="The first paying customer shows up here the day they start." />} />
            <p className="xs-fine">At risk = no approval in 14 days (a publish counts when Autopilot is on), nothing connected after 7 days, a failed payment, a scheduled cancel, or 3 drafts deleted in a row. Approvals and deletes are counted from 2026-11-30, when product events started.</p>
          </>
        )}
        {tab === "funnel" && (
          <>
            <div className="xr-funnel">
              <StatTile label="Brands" value={String(f.paying)} />
              <StatTile label="Connected something" value={String(f.connected)} hint={pct(f.connected, f.paying)} />
              <StatTile label="Approved a draft" value={String(f.approved)} hint={pct(f.approved, f.paying)} />
              <StatTile label="Had something published" value={String(f.published)} hint={pct(f.published, f.paying)} />
            </div>
            <DataTable columns={eventCols} rows={data.events} rowKey={(r) => r.name} defaultSort={{ key: "count", dir: "desc" }} label="Product events, 30 days" empty={<EmptyState plain title="No events yet" text="Events are recorded from 2026-11-30: connections, approvals, edits, deletes, publishes, skipped setup steps and every step of the cancel flow." />} />
          </>
        )}
        {tab === "cancels" && (
          <DataTable columns={reasonCols} rows={data.reasons} rowKey={(r) => r.reason} label="Cancel reasons, 90 days" empty={<EmptyState plain title="Nobody has started cancelling" text="When someone opens the cancel flow, their reason and what they chose show up here, and you get an email at once." />} />
        )}
        {tab === "emails" && (
          <>
            {!data.webhookOn && <div className="xs-banner warn"><div><b>Opens, clicks and bounces are not being recorded yet.</b> Add the webhook in Resend (agentwinnie.ai/api/webhooks/resend) and set RESEND_WEBHOOK_SECRET on Railway. Sends and holds below are already real.</div></div>}
            <StatRow>
              <StatTile label="Addresses I no longer email" value={String(data.suppressed)} hint="Hard bounce or spam report" />
            </StatRow>
            <DataTable columns={emailCols} rows={data.emails} rowKey={(r) => r.kind} label="Our emails, 30 days" empty={<EmptyState plain title="No emails in the last 30 days" text="Every email I send is logged here by kind." />} />
          </>
        )}
      </div>
    </div>
  )
}

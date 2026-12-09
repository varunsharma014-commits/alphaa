import { Body, Button, Container, Head, Html, Link, Preview, Section, Text } from "@react-email/components"
import { hi } from "@/emails/copy"
import type { Recap } from "@/lib/proof/recap-rules"

// "Your November": outcomes first (calls, leads, review replies, posts live, rating, AI answers,
// Google rankings), each against the month before and against day 1; then what I did, about how
// many hours that is, and what is next. A quiet month gets the short version. Every number is
// measured (lib/agent/recap.ts); nothing here is a revenue claim. Sent on the 1st
// (api/cron/monthly-recap, with catch-up through the 3rd).

export interface MonthlyRecapEmailProps {
  firstName?: string | null
  /** The business this recap is about. */
  brand?: string | null
  recap: Recap
  dashboardUrl: string
  footer?: { address?: string | null; unsubscribeUrl?: string | null }
}

export default function MonthlyRecapEmail({ firstName, brand, recap: r, dashboardUrl, footer: foot }: MonthlyRecapEmailProps) {
  const rows = r.quiet ? r.lines.slice(0, 3) : r.lines
  return (
    <Html>
      <Head />
      <Preview>{r.summary}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={{ padding: "36px 32px 8px" }}>
            {brand && <Text style={eyebrow}>{r.quiet ? "A quiet month" : "Your month"} · {brand}</Text>}
            <Text style={muted}>{hi(firstName)}</Text>
            <Text style={title}>Your {r.month}</Text>
            <Text style={{ ...para, margin: "12px 0 0" }}>{r.summary}</Text>
          </Section>

          {rows.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              {rows.map((l) => (
                <Section key={l.key} style={stat}>
                  <Text style={label}>{l.label}</Text>
                  <Text style={big}>{l.value}</Text>
                  {(l.vsPrev || l.vsBase) && (
                    <Text style={small}>
                      {l.vsPrev && <span style={{ color: l.dir === "up" ? "#1f9d55" : l.dir === "down" ? "#b45309" : "#424245", fontWeight: 600 }}>{l.vsPrev}</span>}
                      {l.vsPrev && l.vsBase ? " · " : ""}
                      {l.vsBase}
                    </Text>
                  )}
                </Section>
              ))}
            </Section>
          )}

          {r.milestones.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              {r.milestones.map((m) => <Text key={m} style={first}>★ {m}</Text>)}
            </Section>
          )}

          {!r.quiet && r.hours.jobs.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              <Text style={lead}>What I did in {r.month}</Text>
              {r.hours.jobs.map((j) => <Text key={j.key} style={row}><span style={{ color: "#1f9d55", fontWeight: 700 }}>✓</span>&nbsp; {j.label}</Text>)}
              {r.hours.line && (
                <Text style={{ ...para, margin: "12px 0 0" }}>
                  <b>{r.hours.line}.</b>{r.hours.valueLine ? ` ${r.hours.valueLine}` : ""}
                </Text>
              )}
              {r.hours.line && <Text style={{ ...muted, margin: "6px 0 0" }}>My estimate of the time these jobs take a person{r.hours.valueLine ? `, at an assumed $${r.hours.rate} an hour. You can change the rate in Monday reports` : ""}. It’s not a claim about your revenue.</Text>}
            </Section>
          )}

          {r.next.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              <Text style={lead}>{r.changing ? "What I’m changing" : "What’s next"}</Text>
              {r.next.map((n) => <Text key={n} style={row}>{n}</Text>)}
            </Section>
          )}

          <Section style={{ padding: "16px 32px 32px" }}>
            <Button style={button} href={dashboardUrl}>See the full report</Button>
          </Section>
          <Section style={footer}>
            <Text style={footerText}>You’re receiving this once a month because {brand ? `${brand} has` : "you have"} an Agent Winnie plan. Agent Winnie, your AI agent</Text>
            <Text style={footerText}>Agent Winnie{foot?.address ? ` · ${foot.address}` : ""}</Text>
            {foot?.unsubscribeUrl && <Text style={footerText}><Link href={foot.unsubscribeUrl} style={{ color: "#86868b", textDecoration: "underline" }}>Unsubscribe</Link></Text>}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

const SAMPLE_JOBS = [
  { key: "blog" as const, count: 4, label: "4 blog posts written", minutes: 360 },
  { key: "social" as const, count: 12, label: "12 social posts written", minutes: 240 },
  { key: "review" as const, count: 9, label: "9 review replies written", minutes: 45 },
  { key: "ai_check" as const, count: 4, label: "4 weekly AI checks", minutes: 180 },
]

MonthlyRecapEmail.PreviewProps = {
  firstName: "Maria",
  brand: "Maria’s Bakery",
  recap: {
    key: "2026-10", month: "October", prevMonth: "September",
    subject: "Your October: 37 calls and leads, named in 11 of 40 AI answers",
    summary: "Calls from Google: 12, down 2 from September. Here’s what I’m changing.",
    quiet: false,
    lines: [
      { key: "calls", label: "Calls from Google", value: "12", vsPrev: "Down 2 from September", vsBase: "Up 5 since day 1", dir: "down" },
      { key: "leads", label: "Leads I counted", value: "25", vsPrev: "Up 6 from September", vsBase: "Not measured at the start", dir: "up" },
      { key: "replies", label: "Review replies posted", value: "9", vsPrev: "Up 4 from September", vsBase: null, dir: "up" },
      { key: "rating", label: "Google rating", value: "4.6", vsPrev: "Same as September", vsBase: "Up 0.1 since day 1", dir: "flat" },
      { key: "ai", label: "AI answers that name you", value: "11 of 40", vsPrev: "September: 8 of 40", vsBase: "Day 1: 0 of 40", dir: "up" },
    ],
    changing: true,
    hours: { minutes: 825, hours: 13.5, line: "About 13.5 hours of work in October", valueLine: "At $40 an hour that’s about $540.", rate: 40, jobs: SAMPLE_JOBS },
    jobs: 29,
    next: ["3 posts are scheduled to go out.", "2 drafts are waiting for your OK. Approving them is the fastest way to move these numbers.", "I ask the four AIs your customers’ questions again on Wednesday."],
    milestones: ["10 review replies posted"],
  },
  dashboardUrl: "https://agentwinnie.ai/dashboard/reports",
} satisfies MonthlyRecapEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const eyebrow = { color: "#86868b", fontSize: "12px", fontWeight: "600", letterSpacing: "0.04em", textTransform: "uppercase" as const, margin: "0 0 10px" }
const muted = { color: "#86868b", fontSize: "14px", margin: "0 0 6px" }
const title = { color: "#1d1d1f", fontSize: "28px", fontWeight: "700", lineHeight: "1.2", margin: "0" }
const stat = { backgroundColor: "#f5f5f7", borderRadius: "14px", padding: "14px 18px", margin: "0 0 10px" }
const big = { color: "#000000", fontSize: "30px", fontWeight: "700", lineHeight: "1.15", margin: "2px 0 0" }
const label = { color: "#424245", fontSize: "14px", margin: "0" }
const small = { color: "#6e6e73", fontSize: "14px", lineHeight: "1.4", margin: "4px 0 0" }
const first = { color: "#1d1d1f", fontSize: "16px", fontWeight: "600", margin: "0 0 8px" }
const lead = { color: "#1d1d1f", fontSize: "16px", fontWeight: "600", margin: "8px 0 10px" }
const row = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.45", margin: "0 0 8px" }
const para = { color: "#1d1d1f", fontSize: "16px", lineHeight: "1.5", margin: "0" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "600", padding: "14px 26px", textDecoration: "none", display: "inline-block" }
const footer = { padding: "18px 32px", borderTop: "1px solid #e5e5ea" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0 0 4px" }

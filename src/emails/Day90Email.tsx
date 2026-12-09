import { Body, Button, Container, Head, Html, Link, Preview, Section, Text } from "@react-email/components"
import { hi } from "@/emails/copy"
import type { Day90 } from "@/lib/proof/day90-rules"

// "Your first 90 days": every customer gets it at day 90, either way. Where they started and where
// they are (the signup baseline, lib/proof), how often AI named them across the 90 days, whether
// the guarantee applies (the credit is already issued when it does) and what is next.
// Built by lib/proof/day90.ts from measured numbers only.

export interface Day90EmailProps {
  firstName?: string | null
  brand?: string | null
  report: Day90
  reportUrl: string
  footer?: { address?: string | null; unsubscribeUrl?: string | null }
}

export default function Day90Email({ firstName, brand, report: r, reportUrl, footer: foot }: Day90EmailProps) {
  const rows = r.rows.slice(0, 8)
  const credited = !!r.guarantee?.credited
  return (
    <Html>
      <Head />
      <Preview>{credited ? `Your next month is free. ${r.line}` : r.line}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={{ padding: "36px 32px 8px" }}>
            {brand && <Text style={eyebrow}>90 days · {brand}</Text>}
            <Text style={muted}>{hi(firstName)}</Text>
            <Text style={title}>Your first 90 days</Text>
            <Text style={{ ...para, margin: "12px 0 0" }}>Here’s where you started, where you are now, and what I do next.</Text>
          </Section>

          {rows.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              <Text style={lead}>Before and now</Text>
              {rows.map((x) => (
                <Section key={x.key} style={stat}>
                  <Text style={label}>{x.label}</Text>
                  <Text style={big}>
                    <span style={{ color: "#86868b", fontWeight: 600 }}>{x.before ?? "Not measured"}</span>
                    <span style={{ color: "#86868b", fontWeight: 400 }}>&nbsp;→&nbsp;</span>
                    {x.now ?? "Not measured"}
                  </Text>
                  <Text style={small}>{x.beforeNote}{x.change === "worse" ? " · Down since then" : x.change === "better" ? " · Up since then" : x.change === "same" ? " · No change" : ""}</Text>
                </Section>
              ))}
            </Section>
          )}

          <Section style={{ padding: "8px 32px" }}>
            <Text style={lead}>How often AI named you</Text>
            <Text style={para}>{r.line}</Text>
            {r.engines.length > 0 && <Text style={{ ...small, margin: "8px 0 0" }}>Now: {r.engines.filter((e) => e.now).map((e) => `${e.name} ${e.now}`).join(" · ")}</Text>}
          </Section>

          {r.guarantee && (
            <Section style={{ padding: "8px 32px" }}>
              <Section style={{ ...stat, backgroundColor: credited ? "#e8f7ee" : "#f5f5f7" }}>
                <Text style={{ ...lead, margin: "0 0 6px" }}>{credited ? "Your next month is free" : "The 90-day guarantee"}</Text>
                <Text style={{ ...para, fontSize: "15px" }}>{r.guarantee.text}</Text>
              </Section>
            </Section>
          )}

          {r.next.length > 0 && (
            <Section style={{ padding: "8px 32px" }}>
              <Text style={lead}>What’s next</Text>
              {r.next.map((n) => <Text key={n} style={row}>{n}</Text>)}
            </Section>
          )}

          <Section style={{ padding: "16px 32px 32px" }}>
            <Button style={button} href={reportUrl}>See the full report</Button>
          </Section>
          <Section style={footer}>
            <Text style={footerText}>You’re receiving this because {brand ? `${brand} has` : "you have"} been with Agent Winnie for 90 days. Agent Winnie, your AI agent</Text>
            <Text style={footerText}>Agent Winnie{foot?.address ? ` · ${foot.address}` : ""}</Text>
            {foot?.unsubscribeUrl && <Text style={footerText}><Link href={foot.unsubscribeUrl} style={{ color: "#86868b", textDecoration: "underline" }}>Unsubscribe</Link></Text>}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

Day90Email.PreviewProps = {
  firstName: "Maria",
  brand: "Maria’s Bakery",
  report: {
    at: "2026-11-30T15:00:00.000Z",
    startedAt: "2026-09-01T15:00:00.000Z",
    rows: [
      { key: "ai", label: "AI answers that name you", before: "0 of 40", beforeNote: "Day 1", now: "11 of 40", change: "better" },
      { key: "calls", label: "Calls from Google · 30 days", before: "7", beforeNote: "Day 1", now: "12", change: "better" },
      { key: "leads", label: "Leads I counted · 30 days", before: null, beforeNote: "Not measured at the start", now: "25", change: null },
      { key: "rating", label: "Google rating", before: "4.5 ★", beforeNote: "Day 1", now: "4.6 ★", change: "better" },
    ],
    engines: [{ name: "ChatGPT", before: "0 of 10", now: "4 of 10" }, { name: "Gemini", before: "0 of 10", now: "3 of 10" }, { name: "Claude", before: "0 of 10", now: "2 of 10" }, { name: "Perplexity", before: "0 of 10", now: "2 of 10" }],
    named: 62,
    asked: 480,
    line: "AI named you in 62 of the 480 answers I checked in your first 90 days.",
    guarantee: { applies: false, credited: null, via: null, text: "That’s 1 in 10 or more, so the guarantee does not apply. You are being named, and I keep working to raise it." },
    next: ["3 posts are scheduled to go out.", "I ask the four AIs your customers’ questions again on Wednesday."],
    emailed: false,
  },
  reportUrl: "https://agentwinnie.ai/dashboard/reports#day90",
} satisfies Day90EmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const eyebrow = { color: "#86868b", fontSize: "12px", fontWeight: "600", letterSpacing: "0.04em", textTransform: "uppercase" as const, margin: "0 0 10px" }
const muted = { color: "#86868b", fontSize: "14px", margin: "0 0 6px" }
const title = { color: "#1d1d1f", fontSize: "28px", fontWeight: "700", lineHeight: "1.2", margin: "0" }
const stat = { backgroundColor: "#f5f5f7", borderRadius: "14px", padding: "14px 18px", margin: "0 0 10px" }
const big = { color: "#000000", fontSize: "24px", fontWeight: "700", lineHeight: "1.2", margin: "2px 0 0" }
const label = { color: "#424245", fontSize: "14px", margin: "0" }
const small = { color: "#6e6e73", fontSize: "14px", lineHeight: "1.4", margin: "4px 0 0" }
const lead = { color: "#1d1d1f", fontSize: "16px", fontWeight: "600", margin: "8px 0 10px" }
const row = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.45", margin: "0 0 8px" }
const para = { color: "#1d1d1f", fontSize: "16px", lineHeight: "1.5", margin: "0" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "600", padding: "14px 26px", textDecoration: "none", display: "inline-block" }
const footer = { padding: "18px 32px", borderTop: "1px solid #e5e5ea" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0 0 4px" }

import { Body, Button, Column, Container, Head, Html, Link, Preview, Row, Section, Text } from "@react-email/components"
import { hi } from "@/emails/copy"

// The weekly briefing for ONE brand: what I did, what's waiting for an OK (one-tap Approve links
// that work without logging in), then where the business stands with the four AIs and what I'm
// doing about it. Leads with the work, never with a score (owner decision 2026-11-30). A person
// with several brands gets ONE BriefingDigestEmail instead; `quiet` = the short "quiet week" note.

export type BriefingEmailItem = { title: string; quote?: string | null; text?: string | null; approveUrl?: string | null; /** Button words when the tap does not publish ("Approve it", "Put it in my email platform"). */ approveLabel?: string | null; openUrl: string; openLabel: string; /** Finished work waiting for a yes (not a setup step). */ needsOk?: boolean }

export interface BriefingEmailProps {
  firstName?: string | null
  /** The business this briefing is about. */
  brand?: string | null
  /** "I got 6 things done for Agent Winnie this week…": the first thing they read. */
  lead?: string | null
  /** Where they stand with the four AIs, in a sentence, with the change since last week. */
  standing?: string | null
  /** Inbox preview text. */
  preview?: string | null
  /** Nothing new and nothing to approve: the short note. */
  quiet?: boolean
  /** The quiet week's why + one action, from real counts (lib/agent/weekly-note.ts). */
  quietNote?: string | null
  headline: string
  lights: { name: string; light: "yes" | "no" | "unknown" }[]
  plan?: string | null
  /** Re-check results, competing pages and the owner's off-site jobs (lib/agent/seo-notes.ts). */
  seo?: string[]
  result?: string | null
  asOf?: string | null
  /** ONE link that approves every piece of this week's plan still waiting (lib/approve-links.ts). */
  weekPlan?: { url: string; count: number; summary: string } | null
  inbox: BriefingEmailItem[]
  ledger: { day: string; text: string }[]
  dashboardUrl: string
  /** Proof of value (lib/proof): a milestone reached this week, each with its share card link. */
  milestones?: { title: string; shareUrl: string }[]
  /** "About 3 hours of work this week": minutes per job x what the ledger shows I did (lib/proof/rules.ts JOB_MINUTES). */
  hoursLine?: string | null
  footer?: { address?: string | null; unsubscribeUrl?: string | null }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s)

export default function BriefingEmail({ firstName, brand, lead: leadLine, standing, preview, quiet, quietNote, headline, lights, plan, seo = [], result, asOf, weekPlan, inbox, ledger, dashboardUrl, milestones = [], hoursLine, footer: foot }: BriefingEmailProps) {
  // Finished work first; setup steps after it.
  const items = [...inbox].sort((a, b) => Number(!!b.needsOk) - Number(!!a.needsOk))
  const waiting = items.filter((it) => it.needsOk).length
  const shown = quiet ? items.slice(0, 1) : items.slice(0, 3)
  const inboxLead = waiting === 0 ? (items.length ? "One thing that would help me:" : "Nothing is waiting for you. I’ve got it from here.") : waiting === 1 ? "One thing is ready for your OK:" : `${waiting} things are ready for your OK:`
  return (
    <Html>
      <Head />
      <Preview>{preview || leadLine || headline}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={content}>
            {brand && <Text style={eyebrow}>{quiet ? "Your next step" : "Your week"} · {brand}</Text>}
            <Text style={muted}>{hi(firstName)}</Text>
            <Text style={headlineStyle}>{leadLine || headline}</Text>
            {quiet && <Text style={{ ...para, margin: "12px 0 0" }}>{quietNote ?? "I’m still checking the four AIs and your site every week. Your next week of content starts with one tap in Agent Winnie."}</Text>}
          </Section>

          {(!quiet || shown.length > 0) && (
            <Section style={sec}>
              <Text style={lead}>{inboxLead}</Text>
              {!quiet && weekPlan && (
                <Section style={card}>
                  <Text style={{ ...para, fontWeight: 600, margin: "0 0 8px" }}>This week’s plan is ready: {weekPlan.summary}.</Text>
                  <Text style={{ ...muted, margin: "0 0 14px" }}>One tap approves all {weekPlan.count}. You see the list first. Social and Google posts go out on their days, website posts go live right away.</Text>
                  <Button style={button} href={weekPlan.url}>Approve this week’s plan</Button>
                </Section>
              )}
              {shown.map((it, i) => (
                <Section key={i} style={card}>
                  <Text style={{ ...para, fontWeight: 600, margin: "0 0 8px" }}>{it.title}</Text>
                  {it.quote && <Text style={quote}>“{clip(it.quote, 220)}”</Text>}
                  {it.text && <Text style={draft}>{clip(it.text, 600)}</Text>}
                  {it.approveUrl ? (
                    <>
                      <Button style={button} href={it.approveUrl}>{it.approveLabel ?? "Approve & publish"}</Button>
                      <Text style={{ ...muted, margin: "10px 0 0" }}>
                        <Link href={it.openUrl} style={link}>Edit it first</Link>
                      </Text>
                    </>
                  ) : (
                    <Button style={button} href={it.openUrl}>{it.openLabel}</Button>
                  )}
                </Section>
              ))}
              {!quiet && items.length > 3 && <Text style={muted}><Link href={dashboardUrl} style={link}>{items.length - 3} more in Agent Winnie</Link></Text>}
            </Section>
          )}

          {!quiet && (
            <Section style={sec}>
              <Text style={lead}>{ledger.length ? "Here’s what I did for you this week:" : "My first full check is running. Next week this lists everything I did."}</Text>
              {ledger.slice(0, 12).map((l, i) => (
                <Text key={i} style={row}>
                  <span style={{ color: "#1f9d55", fontWeight: 700 }}>✓</span>&nbsp; <span style={{ color: "#86868b" }}>{l.day}:</span> {l.text}
                </Text>
              ))}
            </Section>
          )}

          <Section style={sec}>
            <Text style={lead}>Where you stand with the four AIs</Text>
            <Row style={{ margin: "4px 0 12px" }}>
              {lights.map((l) => (
                <Column key={l.name} style={{ ...light, ...(l.light === "yes" ? lightYes : {}) }}>
                  <Text style={{ ...lightMark, color: l.light === "yes" ? "#1f9d55" : "#86868b" }}>{l.light === "yes" ? "Yes" : l.light === "no" ? "Not yet" : "Not checked"}</Text>
                  <Text style={{ ...lightName, color: l.light === "yes" ? "#1d1d1f" : "#86868b" }}>{l.name}</Text>
                </Column>
              ))}
            </Row>
            <Text style={para}>{standing || headline}</Text>
            {plan && <Text style={para}><b>What I’m doing about it:</b> {plan}</Text>}
            {seo.map((l) => <Text key={l} style={para}>{l}</Text>)}
            {result && <Text style={{ ...para, fontWeight: 600 }}>{result}</Text>}
            {asOf && <Text style={muted}>{asOf}</Text>}
            {milestones.map((m) => (
              <Text key={m.shareUrl} style={{ ...para, fontWeight: 600 }}>
                ★ Milestone: {m.title}. <Link href={m.shareUrl} style={link}>See your share card</Link>
              </Text>
            ))}
            <Text style={{ ...muted, margin: "16px 0 0" }}>
              <Link href={dashboardUrl} style={link}>Open Agent Winnie</Link>
            </Text>
          </Section>

          <Section style={footer}>
            {hoursLine && <Text style={{ ...footerText, color: "#424245", margin: "0 0 8px" }}>{hoursLine}. My estimate of the time these jobs take a person.</Text>}
            <Text style={footerText}>You’re getting this Monday report because {brand ? `${brand} has` : "you have"} an Agent Winnie plan. Agent Winnie, your AI agent</Text>
            <Text style={footerText}>Agent Winnie{foot?.address ? ` · ${foot.address}` : ""}</Text>
            {foot?.unsubscribeUrl && (
              <Text style={footerText}>
                <Link href={foot.unsubscribeUrl} style={{ color: "#86868b", textDecoration: "underline" }}>Unsubscribe</Link>
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

BriefingEmail.PreviewProps = {
  firstName: "Maria",
  brand: "Bright Smile Dental",
  lead: "I got 2 things done for Bright Smile Dental this week, and one more is ready for your OK.",
  standing: "ChatGPT and Claude name you today; Gemini and Perplexity don’t yet. Claude started this week.",
  preview: "Posted an update to your Google listing, and 1 more. One thing is ready for your OK.",
  headline: "ChatGPT and Claude name you when customers ask. I’m working on Gemini and Perplexity next.",
  lights: [
    { name: "ChatGPT", light: "yes" },
    { name: "Gemini", light: "no" },
    { name: "Claude", light: "yes" },
    { name: "Perplexity", light: "no" },
  ],
  plan: "When they don’t name you, they name Smith Dental instead. I’m writing pages that answer the questions your customers ask them.",
  result: "6 people found you through AI in the last 30 days.",
  asOf: "As of Wednesday’s check. I check all four again Wednesday.",
  inbox: [{ needsOk: true, title: "Dan left you a 5-star review. Here’s my reply:", quote: "Fast and friendly, fixed my tooth the same day.", text: "Thank you, Dan! We’re glad we could see you the same day.", approveUrl: "https://agentwinnie.ai/approve?t=x", openUrl: "https://agentwinnie.ai/briefing", openLabel: "Open Agent Winnie" }],
  ledger: [{ day: "Tuesday", text: "Posted an update to your Google listing" }, { day: "Monday", text: "Wrote the background file AI assistants read about you and added it to your site" }],
  dashboardUrl: "https://agentwinnie.ai/briefing",
} satisfies BriefingEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const content = { padding: "32px 32px 20px" }
const sec = { padding: "18px 32px", borderTop: "1px solid #e5e5ea" }
const para = { color: "#1d1d1f", fontSize: "16px", lineHeight: "1.5", margin: "0 0 10px" }
const muted = { color: "#86868b", fontSize: "14px", lineHeight: "1.5", margin: "0 0 6px" }
const eyebrow = { color: "#86868b", fontSize: "12px", fontWeight: "600", letterSpacing: "0.04em", textTransform: "uppercase" as const, margin: "0 0 14px" }
const headlineStyle = { color: "#1d1d1f", fontSize: "24px", lineHeight: "1.25", fontWeight: "700", margin: "4px 0 0" }
const lead = { color: "#1d1d1f", fontSize: "17px", fontWeight: "600", margin: "0 0 12px" }
const light = { width: "25%", border: "1px solid #e5e5ea", borderRadius: "12px", textAlign: "center" as const, padding: "8px 2px" }
const lightYes = { borderColor: "#a6dcbc", backgroundColor: "#f0faf4" }
const lightMark = { fontSize: "13px", fontWeight: "700", margin: "0" }
const lightName = { fontSize: "12px", fontWeight: "600", margin: "2px 0 0" }
const card = { border: "1px solid #e5e5ea", borderRadius: "14px", padding: "16px", margin: "0 0 12px" }
const quote = { color: "#6e6e73", fontSize: "14px", fontStyle: "italic" as const, margin: "0 0 10px" }
const draft = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.5", backgroundColor: "#f5f5f7", borderRadius: "10px", padding: "12px", margin: "0 0 14px", whiteSpace: "pre-wrap" as const }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "600", padding: "14px 26px", textDecoration: "none", display: "inline-block" }
const link = { color: "#1d1d1f", textDecoration: "underline" }
const row = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.45", margin: "0 0 8px" }
const footer = { padding: "18px 32px", borderTop: "1px solid #e5e5ea" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0 0 4px" }

import { Body, Button, Container, Head, Html, Link, Preview, Section, Text } from "@react-email/components"
import { hi } from "@/emails/copy"
import type { BriefingEmailItem } from "@/emails/BriefingEmail"

// ONE weekly email for a person with several brands (owner decision 2026-11-30: never one email
// per brand). A short section per brand, the one that needs attention first: its name, what I did,
// the top thing waiting for an OK with its Approve link, and where it stands with the AIs.
// `quiet` = every brand had a quiet week: a few lines, sent at most every other week.

export type DigestSection = {
  brand: string
  /** "I got 6 things done for Agent Winnie this week…" */
  lead: string
  /** Quiet week: the one next step for this brand (lib/agent/weekly-note.ts quietAction). */
  next?: string | null
  /** The top finished thing waiting for a yes, if any. */
  top?: BriefingEmailItem | null
  /** How many more are waiting after `top`. */
  moreWaiting?: number
  /** The first few things I did. */
  done: string[]
  moreDone?: number
  standing?: string | null
  /** A milestone reached this week (lib/proof), with its share card link. */
  milestones?: { title: string; shareUrl: string }[]
  /** "About 3 hours of work this week" (lib/proof). */
  hoursLine?: string | null
  /** ONE link that approves this brand's whole week plan. */
  weekPlan?: { url: string; count: number; summary: string } | null
  openUrl: string
}

export interface BriefingDigestEmailProps {
  firstName?: string | null
  preview?: string | null
  intro: string
  sections: DigestSection[]
  /** Brands with nothing new this week, named in one line. */
  quietBrands?: string[]
  quiet?: boolean
  dashboardUrl: string
  footer?: { address?: string | null; unsubscribeUrl?: string | null }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s)
const listOf = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)

export default function BriefingDigestEmail({ firstName, preview, intro, sections, quietBrands = [], quiet, dashboardUrl, footer: foot }: BriefingDigestEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview || intro}</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={content}>
            <Text style={eyebrow}>{quiet ? "Your next step" : "Your week"} · {sections.length} brands</Text>
            <Text style={muted}>{hi(firstName)}</Text>
            <Text style={headlineStyle}>{intro}</Text>
                      </Section>

          {sections.map((s, i) => (
            <Section key={i} style={sec}>
              <Text style={brandName}>{s.brand}</Text>
              <Text style={para}>{quiet ? (s.next ?? "Your next week of content starts with one tap. Open Agent Winnie and tap “Run my marketing for this week”.") : s.lead}</Text>
              {s.top && (
                <Section style={card}>
                  <Text style={{ ...para, fontWeight: 600, margin: "0 0 8px" }}>{s.top.title}</Text>
                  {s.top.quote && <Text style={quote}>“{clip(s.top.quote, 160)}”</Text>}
                  {s.top.text && <Text style={draft}>{clip(s.top.text, 320)}</Text>}
                  {s.top.approveUrl ? (
                    <>
                      <Button style={button} href={s.top.approveUrl}>{s.top.approveLabel ?? "Approve & publish"}</Button>
                      <Text style={{ ...muted, margin: "10px 0 0" }}>
                        <Link href={s.top.openUrl} style={link}>Edit it first</Link>
                        {s.moreWaiting ? ` · ${s.moreWaiting} more waiting in Agent Winnie` : ""}
                      </Text>
                    </>
                  ) : (
                    <Button style={button} href={s.top.openUrl}>{s.top.openLabel}</Button>
                  )}
                </Section>
              )}
              {!quiet && s.weekPlan && (
                <Text style={{ ...para, margin: "0 0 12px" }}>
                  This week’s plan is ready ({s.weekPlan.summary}). <Link href={s.weekPlan.url} style={link}>Approve this week’s plan</Link>
                </Text>
              )}
              {!quiet && s.done.map((d, j) => (
                <Text key={j} style={row}>
                  <span style={{ color: "#1f9d55", fontWeight: 700 }}>✓</span>&nbsp; {d}
                </Text>
              ))}
              {!quiet && !!s.moreDone && <Text style={muted}>and {s.moreDone} more</Text>}
              {s.standing && <Text style={{ ...muted, margin: "10px 0 0" }}>{s.standing}</Text>}
              {(s.milestones ?? []).map((m) => (
                <Text key={m.shareUrl} style={{ ...muted, margin: "6px 0 0", color: "#1d1d1f", fontWeight: 600 }}>
                  ★ Milestone: {m.title}. <Link href={m.shareUrl} style={link}>See your share card</Link>
                </Text>
              ))}
              {s.hoursLine && <Text style={{ ...muted, margin: "6px 0 0" }}>{s.hoursLine}.</Text>}
            </Section>
          ))}

          <Section style={sec}>
            {quietBrands.length > 0 && <Text style={muted}>{listOf(quietBrands)}: checked this week, ready for the next plan when you are.</Text>}
            <Text style={{ ...muted, margin: "6px 0 0" }}>
              <Link href={dashboardUrl} style={link}>Open Agent Winnie</Link> and pick a brand at the top left to see everything.
            </Text>
          </Section>

          <Section style={footer}>
            <Text style={footerText}>One email a week for all your brands. Choose which brands are in it under Settings → Your business. Agent Winnie, your AI agent</Text>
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

BriefingDigestEmail.PreviewProps = {
  firstName: "Maria",
  preview: "Bright Smile Dental: one reply is ready for your OK. 7 things done across 3 brands.",
  intro: "One thing needs your OK, and I got 7 things done across your 3 brands this week.",
  sections: [
    {
      brand: "Bright Smile Dental",
      lead: "I got 3 things done for Bright Smile Dental this week, and one more is ready for your OK.",
      top: { needsOk: true, title: "Dan left you a 5-star review. Here’s my reply:", quote: "Fast and friendly, fixed my tooth the same day.", text: "Thank you, Dan! We’re glad we could see you the same day.", approveUrl: "https://agentwinnie.ai/approve?t=x", openUrl: "https://agentwinnie.ai/briefing", openLabel: "Open Agent Winnie" },
      moreWaiting: 0,
      done: ["Posted an update to your Google listing", "Wrote a page that answers “How much does a dental implant cost?”", "Checked the links on your site: all working"],
      standing: "ChatGPT and Claude name you today; Gemini and Perplexity don’t yet. Claude started this week.",
      openUrl: "https://agentwinnie.ai/briefing",
    },
    {
      brand: "Bright Smile Kids",
      lead: "I got 4 things done for Bright Smile Kids this week. Nothing needs you.",
      done: ["Published 2 social posts", "Replied to 1 Google review", "Asked the four AIs your customers’ questions"],
      moreDone: 1,
      standing: "None of the four AIs names you yet. Same as last week.",
      openUrl: "https://agentwinnie.ai/briefing",
    },
  ],
  quietBrands: ["Bright Smile Ortho"],
  dashboardUrl: "https://agentwinnie.ai/briefing",
} satisfies BriefingDigestEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const content = { padding: "32px 32px 20px" }
const sec = { padding: "20px 32px", borderTop: "1px solid #e5e5ea" }
const para = { color: "#1d1d1f", fontSize: "16px", lineHeight: "1.5", margin: "0 0 12px" }
const muted = { color: "#86868b", fontSize: "14px", lineHeight: "1.5", margin: "0 0 6px" }
const eyebrow = { color: "#86868b", fontSize: "12px", fontWeight: "600", letterSpacing: "0.04em", textTransform: "uppercase" as const, margin: "0 0 14px" }
const headlineStyle = { color: "#1d1d1f", fontSize: "24px", lineHeight: "1.25", fontWeight: "700", margin: "4px 0 0" }
const brandName = { color: "#1d1d1f", fontSize: "19px", fontWeight: "700", margin: "0 0 6px" }
const card = { border: "1px solid #e5e5ea", borderRadius: "14px", padding: "16px", margin: "0 0 14px" }
const quote = { color: "#6e6e73", fontSize: "14px", fontStyle: "italic" as const, margin: "0 0 10px" }
const draft = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.5", backgroundColor: "#f5f5f7", borderRadius: "10px", padding: "12px", margin: "0 0 14px", whiteSpace: "pre-wrap" as const }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "600", padding: "14px 26px", textDecoration: "none", display: "inline-block" }
const link = { color: "#1d1d1f", textDecoration: "underline" }
const row = { color: "#1d1d1f", fontSize: "15px", lineHeight: "1.45", margin: "0 0 8px" }
const footer = { padding: "18px 32px", borderTop: "1px solid #e5e5ea" }
const footerText = { color: "#86868b", fontSize: "12px", textAlign: "center" as const, margin: "0 0 4px" }

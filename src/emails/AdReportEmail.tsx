import { Body, Button, Container, Head, Html, Preview, Section, Text } from "@react-email/components"
import { hi, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"

// The monthly ad report link (lib/ad-report/links.ts). Goes to the owner, and to one extra address
// only when the owner typed it. The summary lines are the report's own (written in code from the
// ad platforms' numbers); the first one is the lead number.

/** "CoolAir Pro ads in October 2026: 3.2x return." / "…: 12 leads." / "…: your report." Numbers only from the report. */
export function adReportSubject(o: { business: string; period: string; roas?: number | null; leads?: number | null }): string {
  const lead = o.roas != null && o.roas > 0 ? `${o.roas.toLocaleString("en-US")}x return` : o.leads != null && o.leads > 0 ? `${o.leads.toLocaleString("en-US")} ${o.leads === 1 ? "lead" : "leads"}` : "your report"
  return `${o.business} ads in ${o.period}: ${lead}.`
}

export default function AdReportEmail({ firstName, businessName, period, summary, url, expires, shared, footer: foot }: { firstName?: string | null; businessName: string; period: string; summary: string[]; url: string; expires: string; /** Sent to the extra address the owner typed. */ shared?: boolean; footer?: LegalFooterProps }) {
  return (
    <Html>
      <Head />
      <Preview>{summary[0] ?? `The ad report for ${period} is ready.`}</Preview>
      <Body style={{ backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif", margin: 0, padding: "24px 0" }}>
        <Container style={{ backgroundColor: "#ffffff", borderRadius: 18, maxWidth: 560, overflow: "hidden" }}>
          <Section style={{ padding: "28px 32px 8px" }}>
            <Text style={{ fontSize: 13, color: "#6e6e73", margin: 0 }}>{businessName} · ads in {period}</Text>
            <Text style={para}>{hi(shared ? null : firstName)}</Text>
            {summary.length > 0 && <Text style={{ fontSize: 20, lineHeight: "28px", fontWeight: 600, color: "#1d1d1f", margin: "0 0 14px" }}>{summary[0]}</Text>}
            {summary.slice(1).map((s, i) => <Text key={i} style={para}>{s}</Text>)}
            <Section style={{ margin: "18px 0" }}>
              <Button href={url} style={{ backgroundColor: "#000000", color: "#ffffff", borderRadius: 980, padding: "13px 26px", fontSize: 15, textDecoration: "none" }}>Open the report</Button>
            </Section>
            <Text style={{ fontSize: 13, lineHeight: "20px", color: "#6e6e73", margin: "0 0 14px" }}>Anyone with this link can see the report until {expires}.</Text>
            <Text style={para}>Agent Winnie, your AI agent</Text>
          </Section>
          <LegalFooter
            reason={shared ? `${businessName} asked me to send you this report once a month.` : "You’re getting this once a month because you switched it on under Ads, Share a report. You can switch it off there."}
            address={foot?.address}
            unsubscribeUrl={foot?.unsubscribeUrl}
          />
        </Container>
      </Body>
    </Html>
  )
}

const para = { fontSize: 15, lineHeight: "23px", color: "#424245", margin: "10px 0" }

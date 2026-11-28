import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text, Link,
} from "@react-email/components"
import { appUrl, hi, orYourBusiness } from "@/emails/copy"
import { Mark } from "@/emails/Mark"

// Sent when a plan turns on (Stripe checkout, Shopify billing, a comped account's first setup),
// never at account creation. It names the plan and lists only what that plan includes.

export type WelcomePlan = "starter" | "pro" | "growth" | "comped"

interface WelcomeEmailProps {
  firstName?: string | null
  /** Falls back to "your business". */
  businessName?: string | null
  plan: WelcomePlan
}

export const WELCOME_PLAN_NAME: Record<WelcomePlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth", comped: "full access" }

/** "Your Pro plan is active." */
export function welcomeHeadline(plan: WelcomePlan): string {
  return plan === "comped" ? "Your account is ready, with full access." : `Your ${WELCOME_PLAN_NAME[plan]} plan is active.`
}

/** What I do on this plan, in one sentence. Only what the plan includes (lib/plan-features.ts). */
export function welcomeJob(plan: WelcomePlan, biz: string): string {
  if (plan === "starter") return `On Starter my job is AI search: getting ${biz} named when customers ask ChatGPT, Gemini, Claude and Perplexity who to hire.`
  if (plan === "pro") return `On Pro I run the marketing for ${biz}, everything except ads: AI search, your blog, social media, your Google listing, review replies, customer emails and lead tracking.`
  if (plan === "growth") return `On Growth I run the marketing for ${biz}: everything in Pro, plus your Google or Meta ads for 1 ad account.`
  return `I run the marketing for ${biz}: AI search, your blog, social media, your Google listing, review replies, customer emails and lead tracking.`
}

/** What I start on, per plan. Never a feature the plan does not have. */
export function welcomeSteps(plan: WelcomePlan): [string, string][] {
  const ai: [string, string] = ["AI search:", "I ask ChatGPT, Gemini, Claude and Perplexity the questions your customers ask, every week, and tell you what they say about you."]
  const site: [string, string] = ["Your website:", "I fix what stops AI from reading and recommending you, and correct wrong facts once you confirm them."]
  if (plan === "starter") {
    return [ai, site, ["Your blog:", "I write 2 posts a month that answer what customers ask AI."], ["Every week:", "I send one short briefing: what I did, what moved, what needs your OK."]]
  }
  const steps: [string, string][] = [
    ai,
    site,
    ["Your blog:", "I write 4 posts a month that answer what customers ask AI."],
    ["Social media:", "I write 3 branded posts a week for Facebook, Instagram and LinkedIn."],
    ["Your Google listing:", "I write 4 posts a week and reply to your reviews, once you connect Google."],
    ["Customer emails:", "I write them and place them in your email platform, ready for you to send."],
  ]
  if (plan === "growth") steps.push(["Ads:", "I build and tune your Google or Meta ads for 1 ad account. Nothing spends until you approve it."])
  return steps
}

/** How approval works on this plan (Starter has nothing that publishes without asking). */
export function welcomeApproval(plan: WelcomePlan): string {
  return plan === "starter"
    ? "There is no software to learn. I do the work and show it to you. Nothing goes out until you tap approve."
    : "There is no software to learn. I do the work and show it to you. Each item waits for your OK, unless you turn Autopilot on."
}

export default function WelcomeEmail({ firstName, businessName, plan }: WelcomeEmailProps) {
  const base = appUrl()
  const biz = orYourBusiness(businessName)
  return (
    <Html>
      <Head />
      <Preview>{welcomeHeadline(plan)} Here is what I am starting on.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Text style={paragraph}>{hi(firstName)}</Text>
            <Text style={headline}>{welcomeHeadline(plan)}</Text>
            <Text style={paragraph}>{welcomeJob(plan, biz)}</Text>
            <Text style={paragraph}>Here is what I am starting on:</Text>

            <Section style={checklist}>
              {welcomeSteps(plan).map(([label, text]) => (
                <Text key={label} style={checkItem}>• <strong>{label}</strong> {text}</Text>
              ))}
            </Section>

            <Text style={paragraph}>{welcomeApproval(plan)}</Text>

            <Button style={button} href={`${base}/dashboard?upgraded=true`}>Open your briefing</Button>

            <Text style={paragraph}>Reply to this email any time. A person reads it.</Text>
            <Text style={paragraph}>Alphaa, your AI agent</Text>
          </Section>

          <Section style={footer}>
            <Text style={footerText}>
              {plan === "comped" ? "You are getting this because your Alphaa account was set up." : "You are getting this because you started an Alphaa plan."} No contract. Cancel online in a minute.
            </Text>
            <Text style={footerText}>
              <Link href={`${base}/briefing/preferences`} style={footerLink}>Email preferences</Link>
              {" · "}
              <Link href={`${base}/briefing/billing`} style={footerLink}>Billing</Link>
              {" · "}
              <Link href={`${base}/privacy`} style={footerLink}>Privacy</Link>
              {" · "}
              <Link href={`${base}/terms`} style={footerLink}>Terms</Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  )
}

WelcomeEmail.PreviewProps = {
  firstName: "Sarah",
  businessName: "Bright Smile Dental",
  plan: "pro",
} satisfies WelcomeEmailProps

const body = { backgroundColor: "#f5f5f7", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif" }
const container = { maxWidth: "560px", margin: "24px auto", backgroundColor: "#ffffff", borderRadius: "18px", overflow: "hidden" as const }
const header = { padding: "28px 40px 22px", borderBottom: "1px solid #d2d2d7" }
const content = { padding: "32px 40px 8px" }
const headline = { color: "#1d1d1f", fontSize: "24px", fontWeight: "600", margin: "0 0 16px", lineHeight: "1.25" }
const paragraph = { color: "#424245", fontSize: "16px", lineHeight: "1.6", margin: "0 0 16px" }
const checklist = { margin: "0 0 20px" }
const checkItem = { color: "#1d1d1f", fontSize: "15px", margin: "0 0 10px", lineHeight: "1.5" }
const button = { backgroundColor: "#000000", color: "#ffffff", borderRadius: "980px", fontSize: "16px", fontWeight: "500", padding: "14px 28px", textDecoration: "none", display: "inline-block", margin: "4px 0 24px" }
const footer = { padding: "20px 40px", borderTop: "1px solid #d2d2d7" }
const footerText = { color: "#86868b", fontSize: "12px", lineHeight: "1.5", margin: "0 0 4px", textAlign: "center" as const }
const footerLink = { color: "#86868b", textDecoration: "underline" }

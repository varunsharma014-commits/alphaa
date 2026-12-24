import {
  Body, Button, Container, Head, Html,
  Preview, Section, Text,
} from "@react-email/components"
import { appUrl, hi, orYourBusiness, type LegalFooterProps } from "@/emails/copy"
import { LegalFooter } from "@/emails/LegalFooter"
import { Mark } from "@/emails/Mark"

// Sent when a plan turns on (Stripe checkout, Shopify billing, a comped account's first setup),
// never at account creation. It names the plan and lists only what that plan includes.

export type WelcomePlan = "starter" | "pro" | "growth" | "comped"

interface WelcomeEmailProps {
  firstName?: string | null
  /** Falls back to "your business". */
  businessName?: string | null
  plan: WelcomePlan
  footer?: LegalFooterProps
}

export const WELCOME_PLAN_NAME: Record<WelcomePlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth", comped: "full access" }

/** "Your Pro plan is active." */
export function welcomeHeadline(plan: WelcomePlan): string {
  return plan === "comped" ? "Your account is ready, with full access." : `Your ${WELCOME_PLAN_NAME[plan]} plan is active.`
}

/** The first thing they read: the work has started, and when they hear from me next. */
export function welcomeOpener(biz: string): string {
  return `I’ve started. Today I’m asking ChatGPT, Gemini, Claude and Perplexity what they say about ${biz}. On Monday you get my first report: what I found and what I fixed.`
}

/** What I do on this plan, in one sentence. Only what the plan includes (lib/plan-features.ts). */
export function welcomeJob(plan: WelcomePlan, biz: string): string {
  if (plan === "starter") return `On Starter I run the weekly basics for ${biz}: getting named when customers ask the four AIs who to hire, plus blog posts, a social post and a Google post each week, and replies to your reviews.`
  if (plan === "pro") return `On Pro I run the marketing for ${biz}, everything except ads.`
  if (plan === "growth") return `On Growth I run the marketing for ${biz}, ads included.`
  return `I run the marketing for ${biz}.`
}

/** What I start on, per plan. Never a feature the plan does not have. */
export function welcomeSteps(plan: WelcomePlan): [string, string][] {
  const ai: [string, string] = ["AI search:", "every week I ask the four AIs the questions your customers ask, and tell you what they say about you."]
  const site: [string, string] = ["Your website:", "I fix what stops AI from reading it, and correct wrong facts once you confirm them."]
  if (plan === "starter") return [ai, site, ["Your blog:", "I write 4 posts a month that answer what customers ask AI."]]
  const steps: [string, string][] = [
    ai,
    site,
    ["Your blog:", "I write 8 posts a month that answer what customers ask AI."],
    ["Social media:", "I write 3 posts a week for Facebook, Instagram and LinkedIn."],
    ["Your Google listing:", "I write 2 posts a week and reply to your reviews, once you connect it."],
    ["Customer emails:", "I write them and put them in your email platform, ready for you to send."],
  ]
  if (plan === "growth") steps.push(["Ads:", "I build and tune your Google and Meta ads for 2 ad accounts. Nothing spends until you approve it."])
  return steps
}

/** How approval works on this plan (Starter has nothing that publishes without asking). */
export function welcomeApproval(plan: WelcomePlan): string {
  return plan === "starter"
    ? "There’s no software to learn. I do the work and show it to you. Nothing goes out without your OK."
    : "There’s no software to learn. I do the work and show it to you. Each item waits for your OK, unless you turn Autopilot on."
}

export default function WelcomeEmail({ firstName, businessName, plan, footer: foot }: WelcomeEmailProps) {
  const base = appUrl()
  const biz = orYourBusiness(businessName)
  return (
    <Html>
      <Head />
      <Preview>{welcomeHeadline(plan)} I’ve started, and my first report arrives Monday.</Preview>
      <Body style={body}>
        <Container style={container}>
          <Section style={header}>
            <Mark />
          </Section>

          <Section style={content}>
            <Text style={paragraph}>{hi(firstName)}</Text>
            <Text style={headline}>{welcomeHeadline(plan)}</Text>
            <Text style={paragraph}>{welcomeOpener(biz)}</Text>
            <Text style={paragraph}>{welcomeJob(plan, biz)} Here’s what that covers:</Text>

            <Section style={checklist}>
              {welcomeSteps(plan).map(([label, text]) => (
                <Text key={label} style={checkItem}>• <strong>{label}</strong> {text}</Text>
              ))}
            </Section>

            <Text style={paragraph}>{welcomeApproval(plan)}</Text>

            <Button style={button} href={`${base}/dashboard?upgraded=true`}>See what I’m doing</Button>

            <Text style={paragraph}>Reply to this email any time. A person reads it.</Text>
            <Text style={paragraph}>Agent Winnie, your AI agent</Text>
          </Section>

          <LegalFooter
            reason={`${plan === "comped" ? "You’re getting this because your Agent Winnie account was set up." : "You’re getting this because you started an Agent Winnie plan."} No contract. Cancel online in a minute.`}
            address={foot?.address}
            billing
          />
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


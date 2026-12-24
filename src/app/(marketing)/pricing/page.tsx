"use client"

import { useState } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { V3Page, Frame, Section, ServicePills, FinalCta, type SvcKey } from "@/components/marketing/v3"
import { ExBox, Note, Engines } from "@/components/marketing/v3/pages/Examples"
import { plans, freePlan, billingFaqs, planHref, ANNUAL_LABEL } from "./pricing-data"
import { GUARANTEE_LINE, PATIENCE_LINE, REFUND_LINE, RENEWAL_LINE } from "@/lib/offer-copy"
import { GrowthWaitlist } from "@/components/common/GrowthWaitlist"
import { JobsList } from "@/components/marketing/JobsList"


// Each plan gets its own example "product shot": what that plan looks like in use.
const ART: Record<string, { tone: SvcKey; art: React.ReactNode }> = {
  Starter: {
    tone: "se",
    art: (
      <>
        <Note title="A wrong fact, fixed" body="Gemini said you close at 5pm on Saturdays. You confirmed 2pm, and I published the correction." />
        <Engines items={[{ name: "ChatGPT", ok: true }, { name: "Gemini", ok: true }, { name: "Claude", ok: false }, { name: "Perplexity", ok: true }]} />
      </>
    ),
  },
  Pro: {
    tone: "ad",
    art: (
      <>
        <Note title="This week’s social posts are ready" body="3 posts with images in your brand colours, for Facebook, Instagram and LinkedIn. Tap once to approve." />
        <Note title="This month’s email is ready" body="A short note to past customers, already in your email platform. Send it from there." />
      </>
    ),
  },
  Growth: {
    tone: "mk",
    art: (
      <>
        <Note title="When ads open: your first ads" body="2 Facebook & Instagram ads and 1 Google search ad, built from what people search for. Nothing spends until you approve." />
      </>
    ),
  },
}


export default function PricingPage() {
  const [annual, setAnnual] = useState(false)

  return (
    <V3Page>
      <Frame top>
        <Section center>
          <ServicePills />
          <p className="v3-muted" style={{ fontSize: 15, margin: "0 auto 18px" }}>
            Search marketing agencies often charge $1,000+ a month. Your marketing agent starts <b style={{ color: "var(--v-fg)" }}>free</b>, and paid plans start at <b style={{ color: "var(--v-fg)" }}>$29</b>.
          </p>
          <h1 className="v3-h1">
            All your marketing.<br /><span className="v3-blue">Start free. Paid from $29/month.</span>
          </h1>
          <p className="v3-lede">Free gives you a weekly check of what AI says about you, one blog post or social post a month and a short website check, with no card. Starter is the weekly marketing basics: blog posts, a social post and a Google post every week, review replies and AI search fixes. Pro is everything except ads: more of each, plus review requests, email and lead tracking. Growth adds Google and Meta ads (early access). Month to month, or two months free billed yearly. No contracts, no technical skills needed.</p>
          <p style={{ fontSize: 15, margin: "14px auto 0", maxWidth: "60ch" }}><b>90-day AI Visibility Guarantee:</b> {GUARANTEE_LINE}</p>

          <div className="v3-chips" role="tablist" aria-label="Billing period">
            <button type="button" role="tab" className="v3-chip" aria-selected={!annual} onClick={() => setAnnual(false)}>Monthly</button>
            <button type="button" role="tab" className="v3-chip" aria-selected={annual} onClick={() => setAnnual(true)}>{ANNUAL_LABEL}</button>
          </div>

          <div className="pg-plans">
            {plans.map((plan) => {
              const a = ART[plan.name]
              const price = annual ? plan.annual : plan.monthly
              const href = planHref(plan, annual)
              return (
                <article key={plan.name} className={cn("pg-plan", `v3-c-${a.tone}`, plan.highlight && "pg-plan--hi")}>
                  <ExBox tone={a.tone}>{a.art}</ExBox>
                  <div className="pg-plan__body">
                    {plan.badge && <div className="pg-plan__badge">{plan.badge}</div>}
                    <h2>{plan.name}</h2>
                    <p className="pg-plan__desc">{plan.description}</p>
                    <div className="pg-plan__price"><b>${price}</b><span>/month</span></div>
                    <div className="pg-plan__note">
                      {annual ? `Billed yearly: $${plan.annualTotal.toLocaleString("en-US")}/yr` : "Month to month · cancel anytime"}
                      {plan.extra && <><br /><b style={{ color: "var(--v-fg)" }}>{annual ? plan.extra.annual : plan.extra.monthly}</b></>}
                      {plan.waitlist && <><br />Early access: nobody is charged until ads open.</>}
                    </div>
                    {plan.waitlist
                      ? <GrowthWaitlist source="pricing" annual={annual} label={plan.cta} buttonClass={cn("v3-btn", !plan.highlight && "v3-btn--ghost")} />
                      : <Link href={href} className={cn("v3-btn", !plan.highlight && "v3-btn--ghost")}>{plan.cta}</Link>}
                    <p className="pg-plan__fine">{PATIENCE_LINE}</p>
                    <p className="pg-plan__fine">{GUARANTEE_LINE} {RENEWAL_LINE} {REFUND_LINE}</p>
                    <ul>
                      {plan.features.map((f) => <li key={f}>{f}</li>)}
                    </ul>
                  </div>
                </article>
              )
            })}
            <article className={cn("pg-plan", "v3-c-se")}>
              <ExBox tone="se">
                <Note title="Your weekly check" body="This week ChatGPT named two of your competitors and not you. Here is what to fix first." />
              </ExBox>
              <div className="pg-plan__body">
                <h2>{freePlan.name}</h2>
                <p className="pg-plan__desc">{freePlan.description}</p>
                <div className="pg-plan__price"><b>$0</b><span>/month</span></div>
                <div className="pg-plan__note">{freePlan.note} · upgrade any time</div>
                <Link href={freePlan.href} className="v3-btn v3-btn--ghost">{freePlan.cta}</Link>
                <p className="pg-plan__fine">{PATIENCE_LINE}</p>
                <ul>
                  {freePlan.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
              </div>
            </article>
          </div>
        </Section>

        <Section center>
          <h2 className="v3-h2">Everything I do for you.</h2>
          <JobsList />
        </Section>

        <Section center>
          <h2 className="v3-h2">Billing questions.</h2>
          <div className="v3-faq">
            {billingFaqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>
        </Section>

        <FinalCta title={<>Running a business is hard.<br /><span>Agent Winnie can help!</span></>} sub="Month to month. Cancel online in a minute." />
      </Frame>
    </V3Page>
  )
}

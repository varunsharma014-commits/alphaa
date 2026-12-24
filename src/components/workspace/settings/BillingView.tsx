"use client"

import { useState } from "react"
import { Button, PageHeader, Pill, SettingsSection, type Tone } from "@/components/workspace/ui"
import { UsageCard } from "@/components/dashboard/UsageCard"
import { UpgradeButton } from "@/app/(dashboard)/dashboard/upgrade/UpgradeButton"
import { PortalButton } from "./PortalButton"
import { SettingsTabs } from "./SettingsTabs"
import { CancelFlow } from "./CancelFlow"
import { PlanNotices } from "./PlanNotices"
import type { Banner } from "@/lib/retention/flow"
import type { BillingSummary } from "@/lib/billing-summary"
import type { WorkSoFar } from "@/lib/work-so-far"
import "./settings.css"

// Plan & billing: which plan, what it costs, when the next charge is and which card pays, then
// this month's usage, the Growth ad-account stepper (only while Growth is on sale) and a quiet
// cancel row that opens Stripe's own cancel confirmation (not the general billing page).
export type BillingData = {
  summary: BillingSummary
  planName: string | null
  /** The app store's own plan page (Shopify or Wix), when that store bills this account. */
  shopifyUrl: string | null
  /** Which store that is. Default Shopify. */
  store?: "Shopify" | "Wix"
  /** What the store says the account is on right now (read live on every load). */
  shopifyPlan?: { name: string; amount: number | null; currency: string | null; interval: "month" | "year" | null; renewsAt: string | null } | null
  adAccounts: { extra: number; monthly: number; annual: number; plan: number } | null
  /** What I've done for this brand so far (real counts), shown before they cancel. */
  work?: WorkSoFar | null
  /** Pause, scheduled cancel, yearly offer (lib/retention/flow.ts bannerFor). */
  notices?: Banner | null
}

const DATE: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", DATE)
const money = (n: number, cur: string | null) => (cur && cur !== "USD" ? `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur}` : `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`)
const BRAND: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", jcb: "JCB", unionpay: "UnionPay", diners: "Diners Club" }

function statusPill(s: BillingSummary): { tone: Tone; text: string } | null {
  if (s.source === "comped") return { tone: "ok", text: "No charge" }
  if (s.source === "none") return null
  if (s.status === "paused") return { tone: "warn", text: "Paused" }
  if (s.endsAt) return { tone: "warn", text: `Ends ${day(s.endsAt)}` }
  if (s.status === "past_due" || s.status === "unpaid") return { tone: "bad", text: "Payment failed" }
  if (s.status === "active" || s.status === "trialing") return { tone: "ok", text: "Active" }
  return { tone: "idle", text: STATUS_WORD[s.status] ?? "Not active" }
}
// Stripe's own status words never reach the screen.
const STATUS_WORD: Record<string, string> = { canceled: "Cancelled", incomplete: "Payment not finished", incomplete_expired: "Payment not finished", paused: "Paused" }

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`

/** "Since March 3 I’ve written 12 posts, answered 4 reviews and run 9 AI checks for you." Only what is really there. */
function workLines(w: WorkSoFar | null | undefined): { did: string | null; now: string[] } {
  if (!w) return { did: null, now: [] }
  const parts = [w.posts ? `written ${plural(w.posts, "post", "posts")}` : "", w.replies ? `answered ${plural(w.replies, "review", "reviews")}` : "", w.checks ? `run ${plural(w.checks, "AI check", "AI checks")}` : ""].filter(Boolean)
  const list = parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
  const since = new Date(w.since).toLocaleDateString("en-US", { month: "long", day: "numeric" })
  const now = [
    w.naming ? `${w.naming} of the four AIs ${w.naming === 1 ? "names" : "name"} you now.` : "",
    w.waiting ? `${plural(w.waiting, "draft is", "drafts are")} finished and waiting for your OK.` : "",
  ].filter(Boolean)
  return { did: list ? `Since ${since} I’ve ${list} for you.` : null, now }
}

export function BillingView({ data }: { data: BillingData }) {
  const { summary: s, shopifyUrl, adAccounts } = data
  const work = workLines(data.work)
  const failed = s.status === "past_due" || s.status === "unpaid"
  const [asking, setAsking] = useState(false)
  const pill = statusPill(s)
  const stripe = s.source === "stripe"
  const viaStore = s.source === "shopify" || s.source === "wix"
  const store = data.store ?? (s.source === "wix" ? "Wix" : "Shopify")

  const price = stripe && s.amount ? `${money(s.amount, s.currency)} a ${s.interval === "year" ? "year" : "month"}` : null

  return (
    <>
      <PageHeader title="Plan & billing" sub="Your plan, your next charge and what I’ve done with it this month." tabs={<SettingsTabs />} />
      <div className="xs-stack">
        {/* Pause, a scheduled cancel ("Changed my mind"), the yearly offer from day 60. The failed-payment line lives in the plan card below. */}
        {data.notices && <PlanNotices data={{ ...data.notices, dunning: null }} />}
        <section className="ax-card xs-hero">
          <div className="xs-hero__top">
            <div>
              <div className="xs-hero__k">Your plan</div>
              <div className="xs-hero__n">
                <b>{s.source === "comped" ? "Full access" : data.planName ?? "Pick your plan"}</b>
                {pill && <Pill tone={pill.tone} dot>{pill.text}</Pill>}
              </div>
              {s.source === "comped" && <p className="xs-hero__p">Your account has every plan’s features at no charge.</p>}
              {viaStore && data.shopifyPlan && (
                <p className="xs-hero__p">
                  Your {store} plan: <b>{data.shopifyPlan.name}</b>
                  {data.shopifyPlan.amount !== null && data.shopifyPlan.interval ? <>, {money(data.shopifyPlan.amount, data.shopifyPlan.currency)} {data.shopifyPlan.interval === "year" ? "a year" : "every 30 days"}</> : data.shopifyPlan.amount === null && data.shopifyPlan.interval ? <>, billed {data.shopifyPlan.interval === "year" ? "yearly" : "monthly"}</> : null}
                  {data.shopifyPlan.renewsAt ? <>. Renews on <b>{day(data.shopifyPlan.renewsAt)}</b></> : null}.
                </p>
              )}
              {s.source === "shopify" && <p className="xs-hero__p">Billed through Shopify. Pick a different plan or cancel on Shopify’s plan page, and this page shows the change as soon as you’re back.</p>}
              {s.source === "wix" && <p className="xs-hero__p">Billed through Wix. You pick or change your plan on Wix’s plan page and cancel under Subscriptions in your Wix account. This page shows the change as soon as you’re back.</p>}
              {s.source === "none" && <p className="xs-hero__p">Choose a plan and I start on your marketing the same day.</p>}
              {price && <p className="xs-hero__p"><b>{price}</b>{s.discounted ? " before your discount" : ""}{s.extraAdAccounts ? `, including ${s.extraAdAccounts} extra ad account${s.extraAdAccounts === 1 ? "" : "s"}` : ""}</p>}
              {stripe && failed && !s.endsAt && <p className="xs-hero__p" role="status">Your last payment didn’t go through, usually an expired card. I’m still working. Update your card and I’ll try the payment again.</p>}
              {stripe && s.status !== "paused" && (s.nextChargeAt || s.endsAt) && (
                <p className="xs-hero__p">{s.endsAt ? <>Your plan stays on until <b>{day(s.endsAt)}</b>. No more charges after that.</> : <>Next charge on <b>{day(s.nextChargeAt!)}</b>{s.card ? <> to your {BRAND[s.card.brand] ?? s.card.brand} ending <b>{s.card.last4}</b></> : null}.</>}</p>
              )}
            </div>
            <div className="xs-row">
              {stripe && failed && !s.endsAt && <PortalButton flow="card" variant="primary">Update my card</PortalButton>}
              {s.source !== "comped" && <Button variant={stripe && failed && !s.endsAt ? "secondary" : "primary"} href={viaStore && shopifyUrl ? shopifyUrl : "/dashboard/upgrade"}>{s.source === "none" ? "See the plans" : viaStore ? `Change plan in ${store}` : "Change plan"}</Button>}
              {s.source === "comped" && <Button href="/dashboard/upgrade">See the plans</Button>}
            </div>
          </div>
        </section>

        {stripe && (
          <SettingsSection title="Payment and invoices" text="Change your card, update your billing details or download past invoices.">
            <div className="xs-row">
              <PortalButton flow="card">{s.card ? "Change card" : "Add a card"}</PortalButton>
              <PortalButton>Invoices and billing details</PortalButton>
            </div>
            <p className="xs-fine">Opens a secure Stripe page, then brings you back here.</p>
          </SettingsSection>
        )}

        {adAccounts && (
          <SettingsSection title="Ad accounts" text={`Growth includes 2 ad accounts in total, Google or Meta (one of each, or two of the same). Each extra one is $${adAccounts.monthly} a month ($${adAccounts.annual} a month billed yearly).`}>
            <UpgradeButton plan="growth" value={adAccounts.plan} addon={{ monthly: adAccounts.monthly }} initialExtra={adAccounts.extra} label="Update ad accounts" />
            <p className="xs-fine">You pay only the difference for the rest of this billing period.</p>
          </SettingsSection>
        )}

        <UsageCard />

        {(stripe || viaStore) && (
          <SettingsSection title="Cancel your plan" text="Your plan stays on until the end of the period you paid for, and I keep your data in case you come back.">
            <div className="xs-row">
              {s.endsAt ? (
                <p className="xs-mute">Your plan is already set to end on {day(s.endsAt)}. “Changed my mind” at the top of this page puts it back.</p>
              ) : (
                <Button variant="ghost" onClick={() => setAsking(true)}>Cancel my plan</Button>
              )}
            </div>
            <p className="xs-fine">Something not working for you? Email <a href="mailto:hi@agentwinnie.ai">hi@agentwinnie.ai</a> first. A real person reads every message.</p>
          </SettingsSection>
        )}
      </div>

      <CancelFlow
        open={asking}
        onClose={() => setAsking(false)}
        work={{ did: work.did, now: work.now, stop: `If you cancel, I stop${s.nextChargeAt ? ` on ${day(s.nextChargeAt)}` : " at the end of this billing period"}: no more weekly AI checks, no new posts${data.work?.waiting ? ", and those drafts stay unpublished" : ""}. Nothing is charged after that, and anything already published stays live.` }}
      />
    </>
  )
}

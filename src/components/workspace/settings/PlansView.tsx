"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Button, Glyph, PageHeader, Pill, PlanCard, PlanGrid, SectionHeader, Segmented } from "@/components/workspace/ui"
import { UpgradeButton } from "@/app/(dashboard)/dashboard/upgrade/UpgradeButton"
import { PortalButton } from "./PortalButton"
import { SHOPIFY_PLAN_KEYS } from "@/lib/connector/shopify-listing"
import { GrowthWaitlist } from "@/components/common/GrowthWaitlist"
import { REFUND_LINE } from "@/lib/offer-copy"
import "./settings.css"

// The Plans page (/dashboard/upgrade): the same three plans as the marketing pricing page,
// Growth → Pro (Recommended) → Starter, with a Monthly / Yearly switch. Prices and features are
// passed in from PLAN_PRICES / plan-features (never typed here). The button on each card depends
// on where the owner is now: their plan = Manage billing; a plan up = switch now (prorated on the
// same subscription); a plan down = through billing, so nobody ends up with two subscriptions.
export type PlanKey = "starter" | "pro" | "growth"
export type PlanInfo = {
  key: PlanKey
  name: string
  tagline: string
  monthly: number
  annual: number
  annualTotal: number
  /** "Everything in Pro" style first line, shown as the "plus" header. */
  includes: string | null
  features: string[]
}
export type CompareRow = { label: string; sub?: string; values: Record<PlanKey, string | boolean> }
export type PlansData = {
  plans: PlanInfo[]
  /** The plan they pay for now (null for comped accounts). */
  current: PlanKey | null
  comped: boolean
  /** Their Stripe subscription is billed yearly (null = not billed by Stripe / unknown). */
  billedYearly: boolean | null
  /** Billed by an app store (Shopify or Wix): plan changes happen on this page of theirs. */
  shopifyUrl: string | null
  /** Which store that is. Default Shopify. */
  store?: "Shopify" | "Wix"
  /** What Shopify says the store is on right now. */
  shopifyPlan?: { name: string } | null
  growthOnSale: boolean
  /** Already on the Growth early access list. */
  growthJoined: boolean
  growthCta: string
  extraAd: { monthly: number; annual: number }
  extraAdsNow: number
  discount: number
  asked: PlanKey | null
  compare: CompareRow[]
}

const RANK: Record<PlanKey, number> = { starter: 0, pro: 1, growth: 2 }
const usd = (n: number) => `$${n.toLocaleString("en-US")}`

export function PlansView({ data }: { data: PlansData }) {
  const [yearly, setYearly] = useState(data.billedYearly === true)
  const { current, comped, shopifyUrl } = data
  const store = data.store ?? "Shopify"
  // A Shopify store only sees plans it can really pick on Shopify's plan page.
  const plans = shopifyUrl && store === "Shopify" ? data.plans.filter((p) => SHOPIFY_PLAN_KEYS.includes(p.key) || p.key === current) : data.plans

  useEffect(() => {
    if (!data.asked) return
    const el = document.getElementById(`plan-${data.asked}`)
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" })
  }, [data.asked])

  const currentName = current ? data.plans.find((p) => p.key === current)?.name : null
  const sub = comped
    ? "Your account has every feature at no charge, so there’s nothing to change here."
    : shopifyUrl
      ? `${data.shopifyPlan?.name ? `${store} is billing you for ${data.shopifyPlan.name}` : currentName ? `You’re on ${currentName}` : "Pick the plan that fits"}. ${store === "Wix" ? "You choose or change your plan on Wix’s plan page, and cancel under Subscriptions in your Wix account." : "You choose, change or cancel your plan on Shopify’s plan page."}`
    : currentName
      ? `You’re on ${currentName}${data.billedYearly ? ", billed yearly" : data.billedYearly === false ? ", billed monthly" : ""}. Switch whenever you like.`
      : "Pick the plan that fits. Switch or cancel any time, your call."

  function cta(p: PlanInfo): { node: ReactNode; fine?: ReactNode } {
    if (comped) return { node: <Button disabled>Included with your account</Button> }
    // Shopify stores: every plan is picked on Shopify's own plan page (App Store rules 1.2.1-1.2.3).
    // Every card has a working button; none is disabled, and none opens Stripe.
    if (shopifyUrl) {
      if (current === p.key) return { node: <Button href={shopifyUrl} external={store === "Wix"}>Manage in {store}</Button>, fine: `This is the plan ${store} is billing you for.` }
      return { node: <Button variant="primary" href={shopifyUrl} external={store === "Wix"}>Choose {p.name} in {store}</Button>, fine: `Opens ${store}’s plan page. You approve the change there and it shows here as soon as you’re back.` }
    }
    if (current === p.key) return { node: <Button href="/dashboard/settings/billing">Manage billing</Button> }
    const up = current === null || RANK[p.key] > RANK[current]
    if (!up) {
      return {
        node: <PortalButton flow="update">Switch to {p.name}</PortalButton>,
        fine: "Opens your secure billing page, where you confirm the change.",
      }
    }
    if (p.key === "growth" && !data.growthOnSale) {
      // Early access: one tap adds this account to the list (no checkout, nobody is charged).
      return {
        node: data.growthJoined
          ? <Pill tone="ok" dot>You’re on the early access list</Pill>
          : <GrowthWaitlist mode="tap" source="upgrade" annual={yearly} label={data.growthCta} buttonClass="ax-btn s" />,
        fine: data.growthJoined ? "I’ll email you when ads open. Nobody is charged until then." : "Ads open as Google and Meta approve access. Nobody is charged until then.",
      }
    }
    const price = yearly ? p.annual : p.monthly
    const stayYearly = data.billedYearly === true && !yearly
    return {
      node: (
        <UpgradeButton
          plan={p.key as "pro" | "growth"}
          value={price}
          annual={yearly || data.billedYearly === true}
          addon={p.key === "growth" ? { monthly: yearly ? data.extraAd.annual : data.extraAd.monthly } : undefined}
          initialExtra={p.key === "growth" ? data.extraAdsNow : 0}
          variant="primary"
          label={`Switch to ${p.name}`}
        />
      ),
      fine: stayYearly
        ? "You’re billed yearly, so this switches at the yearly price. You pay only the difference for the rest of this year."
        : "Your plan switches today. You pay only the difference for the rest of this billing period.",
    }
  }

  return (
    <div className="xs-page wide">
      <PageHeader
        title="Plans"
        sub={sub}
        pill={comped ? <Pill tone="ok">Full access</Pill> : undefined}
      />

      {shopifyUrl && (
        <div className="xs-bill">
          <Button variant="primary" href={shopifyUrl} external={store === "Wix"}>See plans and prices in {store}</Button>
        </div>
      )}
      {!shopifyUrl && <div className="xs-bill">
        <Segmented
          label="Billing period"
          value={yearly ? "y" : "m"}
          onChange={(v) => setYearly(v === "y")}
          options={[
            { value: "m", label: "Monthly" },
            { value: "y", label: <>Yearly<span className="xs-save">Save {data.discount}%</span></> },
          ]}
        />
      </div>}

      <div className="xs-plans">
        <PlanGrid>
          {plans.map((p) => {
            const { node, fine } = cta(p)
            const isCur = !comped && current === p.key
            const rec = p.key === "pro"
            const early = p.key === "growth" && !data.growthOnSale && !shopifyUrl
            const extra = p.key === "growth" ? `+${usd(yearly ? data.extraAd.annual : data.extraAd.monthly)} a month for each extra ad account` : null
            return (
              <PlanCard
                key={p.key}
                id={`plan-${p.key}`}
                highlight={data.asked === p.key}
                name={p.name}
                current={isCur}
                recommended={rec && !isCur}
                status={isCur ? <Pill tone="ok">Your plan</Pill> : early ? <Pill tone="warn">Early access</Pill> : rec ? <Pill tone="info">Recommended</Pill> : undefined}
                price={shopifyUrl ? `In ${store}` : usd(yearly ? p.annual : p.monthly)}
                per={shopifyUrl ? undefined : "/month"}
                was={shopifyUrl ? (store === "Wix" ? "Wix’s plan page shows the price for your site" : "Shopify’s plan page shows the price for your store") : <>{yearly ? `${usd(p.annualTotal)} billed once a year` : "Billed monthly, cancel any time"}{extra && <div className="xs-extra">{extra}</div>}</>}
                text={<span className="xs-tag">{p.tagline}</span>}
                includes={p.includes ? `${p.includes}, plus:` : "What you get:"}
                features={p.features}
                cta={node}
                fine={fine}
              />
            )
          })}
        </PlanGrid>
        {/* Our own (Stripe) billing only: a store-billed plan is refunded by the store, not by us. */}
        {!shopifyUrl && !comped && <p className="xs-fine">{REFUND_LINE}</p>}
      </div>

      <SectionHeader title="Compare plans" sub="Everything each plan does for you, side by side." />
      <section className="ax-card xs-card">
        <table className="xs-cmp">
          <caption className="sr-only">Plan comparison</caption>
          <colgroup><col className="f" /><col /><col /><col /></colgroup>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Feature</span></th>
              {plans.map((p) => <th key={p.key} scope="col" className={p.key === "pro" ? "rec" : undefined}>{p.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.compare.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}{r.sub && <span className="sub">{r.sub}</span>}</th>
                {plans.map((p) => {
                  const v = r.values[p.key]
                  return (
                    <td key={p.key} className={p.key === "pro" ? "rec" : undefined}>
                      {v === true ? <span className="yes" aria-label="Included"><Glyph name="check" size={16} stroke={2.4} /></span>
                        : v === false ? <span className="no" aria-label="Not included"><Glyph name="x" size={14} stroke={2} /></span>
                          : <span className="v">{v}</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="xs-foot">
        {shopifyUrl ? `${store} bills you for your plan on your ${store} invoice. ` : ""}Prices in US dollars. Month to month, or {data.discount}% off billed yearly. Cancel online any time. Questions? Email <a href="mailto:hi@agentwinnie.ai">hi@agentwinnie.ai</a> and a real person replies.
      </p>
    </div>
  )
}

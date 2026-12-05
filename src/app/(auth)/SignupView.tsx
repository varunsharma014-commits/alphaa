"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { SignUp } from "@clerk/nextjs"
import { clerkAppearance } from "@/lib/clerk-appearance"
import { PLAN_PRICES } from "@/lib/constants"
import { GUARANTEE_LINE, PATIENCE_LINE, REFUND_LINE, RENEWAL_LINE } from "@/lib/offer-copy"
import { GROWTH_FEATURES, PRO_FEATURES, STARTER_FEATURES } from "@/lib/plan-features"
import { GROWTH_ON_SALE } from "@/lib/growth"
import { localPrice } from "@/lib/local-price"
import { cleanIntent } from "@/lib/plan-intent"

export type SignupPlan = "starter" | "pro" | "growth"
/** `intent` = the plan and scan to save on the new account (Clerk unsafe metadata → Clerk webhook, lib/plan-intent.ts). */
export type SignupIntent = { plan?: SignupPlan; annual?: boolean; scan?: string; at: string }
export type SignupPick = { plan: SignupPlan; annual: boolean; next: string; signInUrl: string; showPlan: boolean; intent?: SignupIntent }

const NAME: Record<SignupPlan, string> = { starter: "Starter", pro: "Pro", growth: "Growth" }
const TAGLINE: Record<SignupPlan, string> = {
  starter: "Get named by ChatGPT, Gemini, Claude and Perplexity.",
  pro: "All your marketing. Everything except ads.",
  growth: "Everything in Pro, plus your Google or Meta ads when ads open.",
}
const FEATURES: Record<SignupPlan, string[]> = { starter: STARTER_FEATURES, pro: PRO_FEATURES, growth: GROWTH_FEATURES }
const KEY = "alphaa_signup_pick"

// The plan picked on /pricing (or Pro by default) with its price, what's included and the
// guarantee, next to the sign-up form: nobody creates an account without seeing what it costs.
//
// Clerk's later steps (/signup/verify-email-address…) drop our query string, so the pick made on
// the first step is kept for this tab and reused there. Without it the page would fall back to
// the default plan mid sign-up and send the new account to the wrong checkout.
export function SignupView({ pick: fromUrl, explicit }: { pick: SignupPick; explicit: boolean }) {
  const [pick, setPick] = useState(fromUrl)
  // The server shows "$599"; a visitor from a local market page sees their currency after load.
  const [local, setLocal] = useState(false)
  const [showInc, setShowInc] = useState(false)
  useEffect(() => {
    setLocal(true)
    try {
      if (explicit) {
        sessionStorage.setItem(KEY, JSON.stringify({ ...fromUrl, at: Date.now() }))
        setPick(fromUrl)
        return
      }
      // Only Clerk's own later steps reuse the pick; a fresh visit to /signup shows the default.
      if (window.location.pathname.replace(/\/+$/, "") === "/signup") return
      const saved = JSON.parse(sessionStorage.getItem(KEY) || "null") as (SignupPick & { at: number }) | null
      if (saved && Date.now() - saved.at < 3_600_000 && (saved.plan === "starter" || saved.plan === "pro" || saved.plan === "growth") && typeof saved.next === "string" && saved.next.startsWith("/")) {
        setPick({ plan: saved.plan, annual: !!saved.annual, next: saved.next, signInUrl: typeof saved.signInUrl === "string" && saved.signInUrl.startsWith("/login") ? saved.signInUrl : fromUrl.signInUrl, showPlan: !!saved.showPlan, ...(cleanIntent(saved.intent) ? { intent: cleanIntent(saved.intent)! } : {}) })
      }
    } catch {}
  }, [explicit, fromUrl])

  const form = <SignUp routing="path" path="/signup" signInUrl={pick.signInUrl} forceRedirectUrl={pick.next} signInForceRedirectUrl={pick.next} appearance={clerkAppearance} {...(pick.intent ? { unsafeMetadata: { intent: pick.intent } } : {})} />
  if (!pick.showPlan) return form

  const p = PLAN_PRICES[pick.plan]
  const price = pick.annual ? `$${p.annual}` : local ? localPrice(pick.plan) : `$${p.monthly}`
  const early = pick.plan === "growth" && !GROWTH_ON_SALE
  const features = FEATURES[pick.plan]
  return (
    <div className="su">
      <aside className="su__plan" aria-label="Your plan">
        <p className="su__kicker">Your plan</p>
        <h1 className="su__name">{NAME[pick.plan]}</h1>
        <p className="su__tag">{TAGLINE[pick.plan]}</p>
        <p className="su__price"><b>{price}</b><span>/month</span></p>
        <p className="su__note">
          {pick.annual ? `Billed yearly: $${p.annualTotal.toLocaleString("en-US")} a year.` : "Month to month. Cancel online in a minute."}
          {early ? ` Growth is in early access: nobody is charged for it until ads open. On the next step you can join the list and start on Pro ($${PLAN_PRICES.pro.monthly} a month) today.` :" You pay on the next step, after I show you what I found."}
        </p>
        <div className="su__guarantee" role="note">
          <span aria-hidden="true">✓</span>
          <p><b>90-day guarantee.</b> {GUARANTEE_LINE}</p>
        </div>
        {/* Open on desktop. On a phone it folds to one line so the form stays one swipe away. */}
        <div className={`su__inc${showInc ? " is-open" : ""}`}>
          <div className="su__inc-h">
            <span>What’s included</span>
            <button type="button" onClick={() => setShowInc((o) => !o)} aria-expanded={showInc}>{showInc ? "Hide" : `Show all ${features.length}`}</button>
          </div>
          <ul>{features.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
        <p className="su__fine">{REFUND_LINE}</p>
        <p className="su__fine">{PATIENCE_LINE}</p>
        <p className="su__fine">{RENEWAL_LINE} <Link href="/pricing">Compare plans</Link></p>
      </aside>
      <div className="su__form">{form}</div>
    </div>
  )
}

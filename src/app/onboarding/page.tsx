export const dynamic = "force-dynamic"

import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getAgentSettings } from "@/lib/agent/settings"
import { db } from "@/lib/db"
import { hasPaidPlan, isComped, isFreePlan, isPausedPlan } from "@/lib/billing"
import { completeOnboardingFromScan } from "@/lib/onboarding"
import { StartAgent } from "@/components/agent/StartAgent"
import { ConversionTracker } from "@/components/common/ConversionTracker"
import { NewSiteBar } from "@/components/agent/NewSiteBar"
import { isSiteClerkId, realEmail } from "@/lib/sites"
import { storeMerchant, syncStorePlan } from "@/lib/connector/store-billing"
import { PLAN_LABEL, choiceFromParams, resolveChoice, sellable, validScanId } from "@/lib/plan-intent"
import { finishedScanFor, getIntent, rememberIntent } from "@/lib/plan-intent-store"
import { activateFromReturn } from "@/lib/plan-activation"
import { sendPlanWelcome } from "@/lib/welcome"
import { GROWTH_ON_SALE } from "@/lib/growth"
import { onGrowthWaitlist } from "@/lib/growth-waitlist"
import { SettingUp } from "./SettingUp"
import { CanceledBar, FreeStartBar, GrowthEarlyAccessBar } from "./PlanNotes"

export const metadata = { title: "Getting started", robots: { index: false, follow: false } }

// Setup is the agent conversation from /start, not a form wizard: the agent
// asks for the website, scans it, fills the profile from what it found and
// opens checkout. Arriving with ?scan= (signed up from /start) the business is
// already known, so it skips straight to the last step.
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ scan?: string; paid?: string; plan?: string; billing?: string; retry?: string; session_id?: string; canceled?: string; joined?: string; n?: string }> }) {
  const { userId: clerkId } = await auth()
  if (!clerkId) redirect("/login")

  // No row yet (Clerk webhook still in flight): the dashboard layout creates
  // it and sends the user back here.
  let user = await db.user.findUnique({ where: { clerkId } })
  if (!user) redirect("/dashboard")
  const { scan, paid, plan: planParam, billing, retry, session_id: sessionId, canceled, joined, n } = await searchParams
  // The plan named in the URL (null when the link carries none).
  const fromUrl = choiceFromParams({ plan: planParam, billing })
  const scanId = validScanId(scan) ? scan : undefined

  // Back from Stripe. The success URL carries the Checkout session id: ask Stripe directly
  // whether this account paid and switch the plan on through the same code as the webhook
  // (lib/plan-activation.ts, idempotent). A paid customer never sees the pay step again: while
  // Stripe is still confirming, they get "Setting up your account", which checks again by itself.
  if (paid && !hasPaidPlan(user)) {
    let state: "active" | "pending" | "no" = sessionId ? await activateFromReturn(user, sessionId) : "pending"
    for (let i = 0; i < 6 && state === "pending"; i++) {
      await new Promise((r) => setTimeout(r, 1000))
      user = await db.user.findUnique({ where: { clerkId } })
      if (!user) redirect("/dashboard")
      if (hasPaidPlan(user)) break
      if (sessionId && i % 2 === 1) state = await activateFromReturn(user, sessionId)
    }
    user = await db.user.findUnique({ where: { clerkId } })
    if (!user) redirect("/dashboard")
    // "no" = Stripe says this session is not a payment by this account: the normal page below.
    // No session id (a link from before 2026-11-29) is only waited on for a few tries.
    const tries = Math.max(0, Math.min(99, Number(n) || 0))
    if (!hasPaidPlan(user) && state !== "no" && (sessionId || tries < 3)) {
      const q = new URLSearchParams({ paid: "1", ...(sessionId ? { session_id: sessionId } : {}), n: String(tries + 1) })
      return <SettingUp next={`/onboarding?${q}`} stuck={tries >= 5} />
    }
  }
  // A paused plan is not sold a second one: Plan & billing has "Start again now".
  if (isPausedPlan(user) && user.onboardingCompleted) redirect("/dashboard/settings/billing")
  if (hasPaidPlan(user)) {
    // Paid without finishing the agent setup (e.g. billed through Shopify, which never runs
    // completeOnboardingFromScan): mark it done, or the dashboard layout bounces back here forever.
    if (!user.onboardingCompleted) await db.user.update({ where: { id: user.id }, data: { onboardingCompleted: true } })
    // Picked a bigger plan on /pricing while already paying: the upgrade screen switches the plan.
    if (!paid && fromUrl && fromUrl.plan !== "starter" && !new RegExp(fromUrl.plan, "i").test(user.plan)) redirect(`/dashboard/upgrade?plan=${fromUrl.plan}`)
    redirect(paid ? "/dashboard?upgraded=true" : "/dashboard")
  }
  // Comped accounts (founder, app-store reviewers) skip payment once set up. Finishing setup is
  // their "plan turned on" moment: the welcome email, once, new accounts only (lib/welcome.ts).
  const comped = isComped(user.email)
  const compedIn = async (u: { id: string; plan: string }) => {
    await sendPlanWelcome(u.id, { plan: u.plan, via: "comped" }).catch((e) => console.error("[welcome] comped", e instanceof Error ? e.message : e))
    redirect("/dashboard")
  }
  if (comped && user.onboardingCompleted) await compedIn(user)
  // Shopify merchants pay only through Shopify (App Store rule 1.2.1) and Wix site owners only
  // through Wix (Wix Billing): the store's own plan page, never Stripe checkout.
  const shop = comped ? null : await storeMerchant(user)
  if (shop) {
    // Just approved a plan on the store's page and landed here before the webhook: ask the store
    // now, so an approved charge opens the app instead of sending them round the plan page again.
    const live = await syncStorePlan(user).catch(() => undefined)
    if (live) {
      await db.user.update({ where: { id: user.id }, data: { onboardingCompleted: true } })
      redirect("/dashboard?upgraded=true")
    }
    redirect(shop.url)
  }

  // The plan never gets lost: what this link says is saved on the account (agent settings
  // `intent`), and a link that says nothing restores what was saved. Nothing saved = Pro monthly.
  const intent = await rememberIntent(user.id, { choice: fromUrl, scan: scanId }, await getIntent(user.id))
  const { choice, waitlist } = sellable(resolveChoice(fromUrl, intent), GROWTH_ON_SALE)

  if (scanId && !user.onboardingCompleted) {
    user = (await completeOnboardingFromScan(clerkId, scanId)) ?? user
    // Comped accounts (founder, app-store reviewers) never see checkout.
    if (comped && user.onboardingCompleted) await compedIn(user)
  } else if (!user.onboardingCompleted) {
    // Scanned here before (or on /start) and left without tapping "Get started": pick up from
    // that scan instead of asking for the website again. It also marks setup done, so the
    // "signed up, hasn't paid" emails reach them.
    const resumeFrom = await finishedScanFor(intent)
    if (resumeFrom) user = (await completeOnboardingFromScan(clerkId, resumeFrom)) ?? user
    if (comped && user.onboardingCompleted) await compedIn(user)
  }

  const mode = user.onboardingCompleted ? "resume" : "setup"
  // A store connected before setup (e.g. installed from the Webflow Marketplace, then signed up)
  // must be visible here, so the owner knows it carried over and never authorizes twice.
  const site = (await getAgentSettings(user.id)).site
  const PLATFORM: Record<string, string> = { webflow: "Webflow", shopify: "Shopify", wix: "Wix", wordpress: "WordPress" }
  return (
    <div data-agent="" data-theme="light" data-brand="blue" style={{ minHeight: "100dvh" }}>
      {isSiteClerkId(user.clerkId) && !hasPaidPlan(user) ? <NewSiteBar siteId={user.id} /> : null}
      {site?.platform && site.siteUrl ? (
        <div role="status" style={{ maxWidth: 640, margin: "16px auto 0", padding: "10px 14px", border: "1px solid rgba(0,0,0,.12)", borderRadius: 12, fontSize: 14, background: "#fff", color: "#111" }}>
          ✓ Your {PLATFORM[site.platform] ?? site.platform} site <strong>{site.label || site.siteUrl}</strong> is connected. Agent Winnie publishes there once you approve a change.
        </div>
      ) : null}
      {/* Funnel step: account created from a scan (fires once per session). */}
      {scanId && !retry ? <ConversionTracker event="sign_up" metaEvent="CompleteRegistration" /> : null}
      {waitlist ? <GrowthEarlyAccessBar joined={joined === "1" || (await onGrowthWaitlist(realEmail(user.email)))} annual={choice.annual} /> : null}
      {canceled && !waitlist ? <CanceledBar plan={PLAN_LABEL[choice.plan]} /> : null}
      {/* The free plan (owner decision 2026-12-24): once setup is done, one tap, no card. */}
      {user.onboardingCompleted && !comped && !isFreePlan(user) ? <FreeStartBar /> : null}
      {/* autoCheckout only on the way in from signup: never after a cancel, and never when the plan shown is not the one they asked for. */}
      <StartAgent mode={mode} resumeName={user.businessName ?? undefined} autoCheckout={!!scanId && mode === "resume" && !comped && !canceled && !waitlist} plan={choice.plan} annual={choice.annual} account={{ email: realEmail(user.email), firstName: user.fullName?.trim().split(/\s+/)[0] || null }} />
    </div>
  )
}

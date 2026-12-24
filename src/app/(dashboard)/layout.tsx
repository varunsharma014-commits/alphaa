export const dynamic = "force-dynamic"
import { clerkClient } from "@clerk/nextjs/server"
import { auth, resolveActive } from "@/lib/auth"
import { membershipsFor } from "@/lib/team/store"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { hasPaidPlan, isAdmin, isComped, isFreePlan, isPausedPlan, storeBilled } from "@/lib/billing"
import { syncStorePlan } from "@/lib/connector/store-billing"
import { PurchaseTracker } from "@/components/common/PurchaseTracker"
import { untrackedPurchase } from "@/lib/plan-activation"
import type { DashboardTheme } from "@/lib/theme"
import { ClerkProvider } from "@clerk/nextjs"
import { clerkAppearance } from "@/lib/clerk-appearance"
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell"
import { getShellData } from "@/lib/workspace/shell"
import "./workspace.css"

// Signed-in app tab titles read "Page · Agent Winnie" (lib/page-title.ts pageTitle() sets the same, absolute).
export const metadata = { title: { template: "%s · Agent Winnie", default: "Agent Winnie" } }

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth()
  if (!userId) redirect("/login")

  let user = await db.user.findUnique({ where: { clerkId: userId } })

  // Auto-create DB record if the Clerk webhook was missed (e.g. first deploy, misconfigured endpoint)
  if (!user) {
    try {
      const client = await clerkClient()
      const clerkUser = await client.users.getUser(userId)
      const email = clerkUser.emailAddresses[0]?.emailAddress ?? ""
      const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null
      user = await db.user.create({ data: { clerkId: userId, email, fullName, subscriptionStatus: "none" } })
    } catch {
      redirect("/login")
    }
  }

  // Shopify-billed (or a Shopify store that isn't paid yet): Shopify is the source of truth for
  // the plan. Re-read it (at most every 30 s) so a plan picked or changed on Shopify's page shows
  // the moment the merchant is back, without waiting for the webhook.
  // The same for a Wix site billed through Wix (lib/connector/store-billing.ts).
  if (storeBilled(user) || (!hasPaidPlan(user) && !isPausedPlan(user))) {
    const live = await syncStorePlan(user, { maxAgeMs: 30_000 }).catch(() => undefined)
    if (live !== undefined) user = (await db.user.findUnique({ where: { id: user.id } })) ?? user
  }

  // Teams: who is signed in and their role on this brand (lib/team/resolve.ts).
  const active = await resolveActive()
  const role = active?.role ?? "owner"

  // A team member whose own login has no finished, paid brand (new device, or removed from the
  // brand they had open) lands on a brand they work on instead of their own empty setup.
  const ownUnready = role === "owner" && (!user.onboardingCompleted || (!hasPaidPlan(user) && !isPausedPlan(user) && !isFreePlan(user) && !isComped(user.email)))
  if (ownUnready && active) {
    const shared = await membershipsFor(active.realClerkId).catch(() => [])
    if (shared[0]) redirect(`/api/team/open?id=${encodeURIComponent(shared[0].id)}`)
  }

  if (!user.onboardingCompleted) redirect("/onboarding")

  // Paywall: onboarded users without a real Stripe subscription go to
  // /onboarding (outside this layout — no redirect loop), where the agent's
  // resume step opens checkout. The webhook sets
  // stripeSubscriptionId + status seconds after checkout completes. Status
  // alone isn't trusted: the column's DB default is "trialing".
  // Founder account bypasses so the owner can always dogfood.
  // A paused plan (lib/retention) keeps the app open: the data is there, the work waits.
  // The free plan (owner decision 2026-12-24) is open too: no card, Free limits (lib/plan-limits.ts).
  if (!hasPaidPlan(user) && !isPausedPlan(user) && !isFreePlan(user) && !isComped(user.email)) {
    redirect("/onboarding")
  }

  // Comped accounts never pass checkout: their first login starts the first run (lib/first-run.ts).
  if (isComped(user.email)) void import("@/lib/first-run").then((m) => m.ensureFirstRunForComped(user)).catch(() => null)

  // Light only (owner decision 2026-11-26). The old theme cookie is ignored.
  const theme: DashboardTheme = "light"

  // Sidebar badges, the status island and the chat greeting (cheap DB reads only).
  const shell = await getShellData(user, active ? { role, name: active.name ?? null, email: active.email ?? null } : undefined)

  // A plan this account just bought through Stripe and the browser has not reported yet (owner only).
  const purchase = role === "owner" && hasPaidPlan(user) ? await untrackedPurchase(user.id) : null

  return (
    // Provider lives here, not at the app root, so marketing pages never ship
    // Clerk's ~300 KiB browser SDK. <UserButton>/<UserProfile> need it.
    <ClerkProvider appearance={clerkAppearance} signInUrl="/login" signUpUrl="/signup">
      {/* Funnel's last step: the purchase, once per Checkout session, with the plan, amount and
          currency that were really charged (lib/plan-activation.ts records it when the plan turns
          on; lib/purchase-events.ts builds GA4 `purchase` + Meta `Purchase`/`Subscribe`). */}
      <PurchaseTracker purchase={purchase} />
      <WorkspaceShell data={shell} theme={theme} admin={role === "owner" && isAdmin(user.email)}>
        {children}
      </WorkspaceShell>
    </ClerkProvider>
  )
}

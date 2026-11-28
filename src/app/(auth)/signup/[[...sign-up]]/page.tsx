import { SignUp } from "@clerk/nextjs"
import { clerkAppearance } from "@/lib/clerk-appearance"
import { safeNext } from "@/lib/auth-redirect"
import { choiceFromParams, validScanId } from "@/lib/plan-intent"

// `scan` is the ScanLead id from /start; onboarding prefills the business from
// it so a visitor who just watched the agent work never retypes anything.
//
// Both redirects are forced: when someone taps "Continue with Google" here but
// already has an account, Clerk turns the sign-up into a sign-in — and without
// signInForceRedirectUrl it dropped them on the homepage instead of the path
// to payment. path/signInUrl keep every step (email code, etc.) on
// alphaa.app: the Clerk instance's own defaults point at the accounts.alphaa.app
// portal, whose after-sign-up URL is the homepage — new users landed there
// signed in but stranded. /onboarding is the agent conversation that ends in checkout.
// `redirect_url` (a connector flow such as a Webflow install) wins over the default.
// `plan` comes from /pricing ("pro_monthly", "growth_annual"…): onboarding then sells that plan,
// monthly or yearly.
// The choice also rides Clerk's unsafe metadata, so the Clerk webhook saves it on the new account
// (agent settings `intent`) even when the redirect below is lost (email code opened elsewhere).
// No plan in the link = no plan param: onboarding then sells Pro monthly, the Recommended plan.
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ scan?: string; redirect_url?: string; plan?: string; billing?: string }> }) {
  const { scan, redirect_url, plan, billing } = await searchParams
  const choice = choiceFromParams({ plan, billing })
  const scanId = validScanId(scan) ? scan : undefined
  const q = new URLSearchParams()
  if (scanId) q.set("scan", scanId)
  if (choice) q.set("plan", choice.plan)
  if (choice?.annual) q.set("billing", "annual")
  const fallback = q.size ? `/onboarding?${q}` : "/onboarding"
  const next = safeNext(redirect_url, fallback)
  const signInUrl = next === fallback ? "/login" : `/login?redirect_url=${encodeURIComponent(next)}`
  const intent = choice || scanId ? { ...(choice ?? {}), ...(scanId ? { scan: scanId } : {}), at: new Date().toISOString() } : undefined
  return <SignUp routing="path" path="/signup" signInUrl={signInUrl} forceRedirectUrl={next} signInForceRedirectUrl={next} appearance={clerkAppearance} {...(intent ? { unsafeMetadata: { intent } } : {})} />
}

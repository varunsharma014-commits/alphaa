import type { Metadata } from "next"
import { db } from "@/lib/db"
import { PLAN_NAMES } from "@/lib/constants"
import { hasPaidPlan } from "@/lib/billing"
import { PRO_FEATURES, STARTER_FEATURES, GROWTH_FEATURES } from "@/lib/plan-features"
import { wixAppInstance } from "@/lib/connector/wix"
import { readWixInstance, signWixLink, wixBlogMissing, wixPlanNow, wixUpgradeUrl, type WixInstanceInfo } from "@/lib/connector/wix-app"
import { attachWix, wixLinkedRow } from "@/lib/connector/wix-attach"
import { applyWixPlan } from "@/lib/connector/wix-billing"
import { WixRefresh } from "./WixRefresh"

// The page Wix shows inside a site owner's Wix dashboard (Apps → Alphaa): a "dashboard page"
// extension, framed by Wix. It has NO Alphaa session (a framed page gets no first-party cookies)
// and reads none: the only proof of who is looking is Wix's signed `instance` query parameter,
// checked with the app secret on every load (lib/connector/wix-app.ts readWixInstance).
// It shows the state of this one Wix site and opens everything else in a new tab: Alphaa itself,
// and Wix's own plan page (Wix Billing). Nothing here publishes, charges or changes a setting.

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Agent Winnie", robots: { index: false, follow: false } }

const APP = (process.env.NEXT_PUBLIC_APP_URL || "https://agentwinnie.ai").replace(/\/$/, "")
const btn = "inline-block rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-medium text-white"
const btn2 = "inline-block rounded-full border border-neutral-300 px-5 py-2.5 text-[15px] font-medium text-neutral-900"
const card = "rounded-2xl border border-neutral-200 p-5"

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-white px-5 py-8 text-black">
      <div className="mx-auto w-full max-w-5xl">
        <p className="mb-6 text-[15px] font-semibold tracking-tight">Agent Winnie</p>
        {children}
        <p className="mt-10 text-[13px] text-neutral-500">
          Questions? Write to <a className="underline" href="mailto:hi@agentwinnie.ai">hi@agentwinnie.ai</a>.{" "}
          <a className="underline" href={`${APP}/privacy`} target="_blank" rel="noopener noreferrer">Privacy</a>{" · "}
          <a className="underline" href={`${APP}/terms`} target="_blank" rel="noopener noreferrer">Terms</a>
        </p>
      </div>
    </main>
  )
}

const WHAT_I_DO = [
  "Every week I ask ChatGPT, Gemini, Claude and Perplexity the questions your customers ask, and show you whether they name you.",
  "I write blog posts that answer those questions and publish them to your Wix Blog after your OK.",
  "I check your website for what stops AI and Google from reading it, and tell you what to fix.",
  "You get a Monday report by email with what I did and what changed.",
]

export default async function WixDashboardPage({ searchParams }: { searchParams: Promise<{ instance?: string; preview?: string }> }) {
  const { instance: signed, preview } = await searchParams
  // Listing screenshots only: sample data, never in production, no instance needed.
  if (preview === "1" && process.env.NODE_ENV !== "production") return <Preview />
  const check = readWixInstance(signed)
  if (!check.ok) {
    return (
      <Shell>
        <h1 className="mb-3 text-2xl font-semibold">Open this page from your Wix dashboard.</h1>
        <p className="text-neutral-600">
          {check.why === "expired"
            ? "This page has been open for a while, so I can’t tell which Wix site it belongs to any more. Reload it from your Wix dashboard (Apps → Manage apps → Agent Winnie)."
            : check.why === "anonymous"
              ? "Only the site’s owner and the people who work on it in Wix can see this page. Sign in to Wix and open Agent Winnie from the site’s dashboard."
              : "I couldn’t confirm which Wix site this is, so I’m showing nothing. Open Agent Winnie from your Wix dashboard (Apps → Manage apps → Agent Winnie)."}
        </p>
      </Shell>
    )
  }
  const { instanceId, owner, uid } = check.instance

  const origin = check.instance.originInstanceId
  let linked = await wixLinkedRow(instanceId).catch(() => null)
  // A duplicated site gets a new instance id; if the original is already one of ours, say so.
  const copyOf = !linked && origin ? await wixLinkedRow(origin).catch(() => null) : null
  let info: WixInstanceInfo | null = null
  let note: string | null = null
  if (linked) {
    try {
      const connected = linked.settings.site?.platform === "wix" && linked.settings.site.config?.instanceId === instanceId
      if (!connected) {
        // Linked but not publishing yet (the site wasn't published, had no blog author, or the app
        // was removed and added back): try again now that the owner is looking.
        const r = await attachWix(linked.user, instanceId)
        note = r.ok ? r.note : r.error
        linked = (await wixLinkedRow(instanceId)) ?? linked
      }
      info = await wixAppInstance(instanceId)
      // What Wix says the site pays for, right now (someone coming straight back from Wix's checkout must see it).
      await applyWixPlan(linked.user, instanceId, info)
    } catch (e) {
      console.error("[wix dashboard]", e instanceof Error ? e.message : e)
    }
  }

  if (!linked) {
    const link = `${APP}/api/connect/wix/link?t=${encodeURIComponent(signWixLink({ instanceId, wixUid: uid }))}`
    return (
      <Shell>
        <h1 className="mb-3 text-2xl font-semibold">You’ve added Agent Winnie. One step left.</h1>
        <p className="text-neutral-600">
          I’m an AI agent that gets your business named by ChatGPT, Gemini, Claude and Perplexity. Create your Agent Winnie login (or sign in) and I’ll link it to this Wix site. It opens in a new tab and takes about a minute.
        </p>
        {copyOf && (
          <p className="mt-3 rounded-2xl border border-neutral-200 p-4 text-[15px] leading-relaxed text-neutral-700">
            This site looks like a copy of one I already work on. Sign in with the same Agent Winnie login, and I’ll link this copy to it as its own site, with its own plan.
          </p>
        )}
        <p className="mt-5 flex flex-wrap items-center gap-4">
          <a className={btn} href={link} target="_blank" rel="noopener noreferrer">Finish setting up</a>
          <WixRefresh auto />
        </p>
        <div className={`${card} mt-8`}>
          <p className="mb-3 text-[15px] font-semibold">What I do once you’re set up</p>
          <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-neutral-700">
            {WHAT_I_DO.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="mt-4 text-[14px] text-neutral-500">Plans are bought and managed in Wix. You’ll see them right after you finish setting up.</p>
        </div>
      </Shell>
    )
  }

  const user = (await db.user.findUnique({ where: { id: linked.user.id } })) ?? linked.user
  const paid = hasPaidPlan(user)
  const wixPlan = wixPlanNow(info)
  const planName = paid ? PLAN_NAMES[user.plan as keyof typeof PLAN_NAMES] ?? "Starter" : null
  const site = linked.settings.site?.platform === "wix" ? linked.settings.site : null
  const posts = await db.mockActivity.findMany({ where: { userId: user.id, type: "site_change" }, orderBy: { createdAt: "desc" }, take: 10 }).catch(() => [])
  const last = posts.find((p) => {
    const m = (p.metadata ?? {}) as { op?: string; undone?: boolean }
    return !m.undone && (m.op === "post" || m.op === "page" || m.op === "update")
  })
  const lastUrl = last ? ((last.metadata ?? {}) as { url?: string }).url : null
  const features = user.plan === "growth" ? GROWTH_FEATURES : user.plan === "pro" || user.plan === "fullservice" ? PRO_FEATURES : STARTER_FEATURES
  const name = user.businessName?.trim() || info?.site?.siteDisplayName?.trim() || site?.label || "Your business"
  const upgrade = wixUpgradeUrl(instanceId)

  return (
    <Shell>
      <p className="mb-1 text-sm text-neutral-500">{site ? "Connected" : "Linked, not publishing yet"}</p>
      <h1 className="mb-2 text-2xl font-semibold">{name}</h1>
      {site?.label && <p className="text-neutral-600">{site.label}</p>}

      {note && (
        <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[15px] leading-relaxed text-neutral-800">
          <p>{note}</p>
          <p className="mt-2"><WixRefresh /></p>
        </div>
      )}

      {wixBlogMissing(info) && (
        <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[15px] leading-relaxed text-neutral-800">
          <p>Agent Winnie publishes to the Wix Blog, and this site doesn’t have it yet. Add Wix Blog from the Wix App Market, then I can publish your posts here.</p>
          <p className="mt-2"><WixRefresh /></p>
        </div>
      )}

      <p className="mt-5 flex flex-wrap items-center gap-3">
        <a className={btn} href={`${APP}/dashboard`} target="_blank" rel="noopener noreferrer">Open Agent Winnie</a>
        {owner && <a className={btn2} href={upgrade} target="_blank" rel="noopener noreferrer">{paid ? "Change plan" : "See plans"}</a>}
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <p className="mb-1 text-[13px] text-neutral-500">Your plan</p>
          {!owner ? (
            <p className="text-[15px] text-neutral-700">Only the site owner sees the plan. Ask them to open Agent Winnie here.</p>
          ) : paid ? (
            <>
              <p className="text-xl font-semibold">{planName}</p>
              <p className="mt-1 text-[14px] text-neutral-600">
                {wixPlan
                  ? `Paid through Wix${wixPlan.interval === "year" ? ", billed yearly" : wixPlan.interval === "month" ? ", billed monthly" : ""}. Invoices and changes are in Wix.`
                  : "Your plan is active."}
              </p>
            </>
          ) : (
            <>
              <p className="text-xl font-semibold">Pick a plan to start</p>
              <p className="mt-1 text-[14px] text-neutral-600">I start working the day a plan is on. “See plans” opens Wix’s plan page, where you pick and pay for it.</p>
              <p className="mt-3"><WixRefresh auto label="I’ve picked a plan. Check again" /></p>
            </>
          )}
        </div>
        <div className={card}>
          <p className="mb-1 text-[13px] text-neutral-500">Last post I published here</p>
          {last ? (
            <>
              <p className="text-[15px] font-medium">{last.title}</p>
              <p className="mt-1 text-[14px] text-neutral-600">
                {day(last.createdAt)}
                {lastUrl && /^https:\/\//.test(lastUrl) && (
                  <>{" · "}<a className="underline" href={lastUrl} target="_blank" rel="noopener noreferrer">See it</a></>
                )}
              </p>
            </>
          ) : (
            <p className="text-[15px] text-neutral-700">
              {paid ? "Nothing published yet. Your first posts are being written. You’ll find them in Agent Winnie, waiting for your OK." : "Nothing published yet. I write your first posts once a plan is on."}
            </p>
          )}
        </div>
      </div>

      <div className={`${card} mt-4`}>
        <p className="mb-3 text-[15px] font-semibold">{paid ? `What your ${planName} plan includes` : "What I do once a plan is on"}</p>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-neutral-700">
          {(paid ? features.slice(0, 8) : WHAT_I_DO).map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p className="mt-4 text-[14px] text-neutral-500">Drafts, approvals, reports and settings are in Agent Winnie. It opens in a new tab.</p>
      </div>
    </Shell>
  )
}

// Sample connected state for the listing screenshot (development only, see `preview` above).
function Preview() {
  const features = STARTER_FEATURES.slice(0, 8)
  return (
    <Shell>
      <p className="mb-1 text-sm text-neutral-500">Connected</p>
      <h1 className="mb-2 text-2xl font-semibold">Example Dental</h1>
      <p className="text-neutral-600">exampledental.wixsite.com/example</p>
      <p className="mt-5 flex flex-wrap items-center gap-3">
        <span className={btn}>Open Agent Winnie</span>
        <span className={btn2}>Change plan</span>
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className={card}>
          <p className="mb-1 text-[13px] text-neutral-500">Your plan</p>
          <p className="text-xl font-semibold">Starter</p>
          <p className="mt-1 text-[14px] text-neutral-600">Paid through Wix, billed monthly. Invoices and changes are in Wix.</p>
        </div>
        <div className={card}>
          <p className="mb-1 text-[13px] text-neutral-500">Last post I published here</p>
          <p className="text-[15px] font-medium">What to expect at your first visit</p>
          <p className="mt-1 text-[14px] text-neutral-600">Example data</p>
        </div>
      </div>
      <div className={`${card} mt-4`}>
        <p className="mb-3 text-[15px] font-semibold">What your Starter plan includes</p>
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-neutral-700">
          {features.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <p className="mt-4 text-[14px] text-neutral-500">Drafts, approvals, reports and settings are in Agent Winnie. It opens in a new tab.</p>
      </div>
    </Shell>
  )
}

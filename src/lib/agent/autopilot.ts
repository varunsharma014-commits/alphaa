// "What I do without asking": the owner approves once, here, instead of item by item.
// Blog and Google listing posts use the existing autoPublishPosts flag (Pro and up).
// Review replies are honoured by the overnight review-drafts cron. Social, email and ads are
// saved now and take effect as each one goes live on the account (social, review replies and
// email: Pro and up since 2026-11-26; ads: Growth). Starter writes social, Google posts and review replies for approval; none of these publish on their own below Pro.
import { agent, type Chip, type Message } from "@/lib/agent/types"
import { getAgentSettings, type Autopilot } from "@/lib/agent/settings"
import { hasGrowth, hasPro } from "@/lib/billing"
import type { User } from "@prisma/client"

const op = (body: Record<string, string>, label: string, on: boolean): Chip => ({
  label: on ? `✓ ${label}` : label,
  action: { type: "agent-op", endpoint: "autopilot", body },
  primary: on,
})

export const PRO_RE = /pro|full|growth/i

export async function autopilotMessages(user: User): Promise<Message[]> {
  const s = await getAgentSettings(user.id)
  const a: Autopilot = s.autopilot ?? {}
  const pro = PRO_RE.test(user.plan)
  const growth = hasGrowth(user)
  const social = hasPro(user)
  const posts = !!s.autoPublishPosts
  const reviews = a.reviews ?? "ask"
  const out: Message[] = []

  out.push(agent([
    { kind: "text", text: "Get your time back.", big: true },
    { kind: "text", text: "Tell me once what I can handle on my own and I’ll keep your marketing moving. You see everything I do here, and every website change has Undo." },
  ], "ap-intro"))

  // One switch for all of it, behind a warning the owner accepts (components/agent/AutoApproveModal).
  // "auto_open" never reaches the server: the page opens the warning instead.
  const autoOn = !!s.autoApprove
  out.push(agent([
    { kind: "text", text: "Autopilot" },
    { kind: "text", text: autoOn
      ? `On since ${new Date(s.autoApprove!.acceptedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}. I publish what your plan allows without asking, and show every post in “What I’ve done”. I’ll still ask before anything that spends money.`
      : "Let me publish posts and review replies without asking. You check what went out once a week instead of approving each one. I’ll still ask before anything that spends money." },
    { kind: "chips", items: autoOn
      ? [{ label: "Turn Autopilot off", action: { type: "agent-op", endpoint: "autopilot", body: { op: "auto_off" } } }]
      : [{ label: "Turn Autopilot on", primary: true, action: { type: "agent-op", endpoint: "autopilot", body: { op: "auto_open" } } }] },
  ], "ap-auto"))

  out.push(agent([
    { kind: "text", text: "Blog posts and Google posts" },
    { kind: "text", text: pro ? "With Autopilot on, I only publish posts that have every fact filled in. Anything I’m unsure of still waits for you." : "Autopilot comes with the Pro plan. Until then I write them and you approve each one with a tap." },
    { kind: "chips", items: pro
      ? [op({ op: "set", key: "posts", value: "ask" }, "Ask me first", !posts), op({ op: "set", key: "posts", value: "auto" }, "Publish without asking", posts)]
      : [{ label: "See the Pro plan", action: { type: "link", href: "/dashboard/upgrade?plan=pro" } }] },
  ], "ap-posts"))

  if (social) out.push(agent([
    { kind: "text", text: "Replies to your Google reviews" },
    { kind: "text", text: reviews === "positive" ? "I post replies to 4 and 5 star reviews myself. Replies to 1 to 3 star reviews wait for you." : "I write a reply to every new review overnight." },
    { kind: "chips", items: [
      op({ op: "set", key: "reviews", value: "ask" }, "Ask me each time", reviews === "ask"),
      op({ op: "set", key: "reviews", value: "positive" }, "Post replies to 4 and 5 stars", reviews === "positive"),
      op({ op: "set", key: "reviews", value: "all" }, "Post every reply", reviews === "all"),
    ] },
  ], "ap-reviews"))

  // Social, review replies and email are Pro and up (2026-11-26); ads are Growth.
  if (!social) {
    out.push(agent([
      { kind: "text", text: "Social posts, review replies and email campaigns" },
      { kind: "text", text: "These come with the Pro plan: I post your social media and Google posts, reply to your reviews and write emails for your past customers. Google and Meta ads come with Growth, in early access." },
      { kind: "chips", items: [{ label: "See the Pro plan", action: { type: "link", href: "/dashboard/upgrade?plan=pro" }, primary: true }] },
    ], "ap-growth"))
    return out
  }

  out.push(agent([
    { kind: "text", text: "Social posts" },
    { kind: "text", text: "Set it once now. It starts the moment each social account is connected." },
    { kind: "chips", items: [op({ op: "set", key: "social", value: "ask" }, "Ask me first", (a.social ?? "ask") === "ask"), op({ op: "set", key: "social", value: "auto" }, "Post without asking", a.social === "auto")] },
  ], "ap-social"))

  out.push(agent([
    { kind: "text", text: "This month’s email to your past customers. I place it in your email platform as a draft, and you press send there." },
    { kind: "chips", items: [op({ op: "set", key: "email", value: "ask" }, "Ask me first", (a.email ?? "ask") === "ask"), op({ op: "set", key: "email", value: "auto" }, "Put it there without asking", a.email === "auto")] },
  ], "ap-email"))

  if (!growth) {
    out.push(agent([
      { kind: "text", text: "Google and Meta ads" },
      { kind: "text", text: "Ads come with the Growth plan, in early access: I build and tune your Google and Meta ads inside the budget you set." },
      { kind: "chips", items: [{ label: "See the Growth plan", action: { type: "link", href: "/dashboard/upgrade?plan=growth" }, primary: true }] },
    ], "ap-growth"))
    return out
  }

  const budget = a.adBudget
  out.push(agent([
    { kind: "text", text: "Ads" },
    { kind: "text", text: "Set it once now. It kicks in the day ads start on your account." },
    { kind: "text", text: `${budget ? `Monthly ad budget: ${budget.toLocaleString("en-US")} a month, never more.` : "Set your monthly ad budget and I’ll never spend past it."} Google and Meta bill you directly for ad spend. I never mark it up.` },
    { kind: "chips", items: [
      { label: budget ? "Change my budget" : "Set my monthly budget", primary: !budget, action: { type: "agent-op", endpoint: "autopilot", body: { op: "budget" }, form: {
        text: "What’s the most you want to spend on ads each month, across Google and Meta together?",
        fields: [{ name: "amount", label: "Monthly ad budget", type: "text", placeholder: "500", value: budget ? String(budget) : "", required: true }],
        cta: "Save my budget",
        fine: "A number in the currency you pay Google and Meta in. I never go over it.",
      } } },
      op({ op: "set", key: "ads", value: "each" }, "Ask me before each new campaign", (a.ads ?? "each") === "each"),
      op({ op: "set", key: "ads", value: "budget" }, "Run campaigns within my budget", a.ads === "budget"),
    ] },
  ], "ap-growth"))
  return out
}

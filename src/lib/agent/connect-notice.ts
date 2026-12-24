import { agent, type Message } from "@/lib/agent/types"
import { PLATFORM_NAME as NAMES, platformPickerBlocks } from "@/lib/connector/platforms"
import { platformAvailability } from "@/lib/connector/availability"
import type { Availability } from "@/lib/connector/platforms"

const PLATFORM_NAME: Record<string, string> = NAMES

// Result of a website-connect round trip (?connected=… / ?connect_error=… / ?connect=<platform>-unavailable),
// or a request to start one (?connect=pick from Settings → Website connection).
export function connectMessage(q: Record<string, string | string[] | undefined>, available: Availability = platformAvailability()): Message | null {
  const one = (k: string) => (Array.isArray(q[k]) ? q[k]![0] : q[k]) as string | undefined
  const ok = one("connected"), err = one("connect_error"), na = one("connect")
  // Something the owner should know about a connection that worked (e.g. which Webflow site I picked). Plain text only.
  const note = (one("connect_note") ?? "").slice(0, 240).trim()
  const noted = note ? [{ kind: "text" as const, text: note }] : []
  // Google, social: the first result arrives a moment later (DashboardAgent polls ?payoff=, lib/agent/payoff.ts).
  if (ok === "google") {
    const gbp = one("gbp") === "found", gsc = one("gsc") === "found", did = (one("payoff") ?? "").split(",")
    const what = did.includes("google") && did.includes("gsc") ? "your Google listing and your searches" : did.includes("gsc") ? "your Google searches" : "your Google listing"
    const missing = did.includes("google") && !gbp ? "I couldn’t match a listing to your business on that Google account." : did.includes("gsc") && !gsc ? "I couldn’t find your site in Search Console on that Google account." : null
    return agent([
      { kind: "text", text: missing ? "Google is connected." : `I’m connected to ${what}. ✓`, big: true },
      missing
        ? { kind: "text", text: `${missing} Pick it yourself and I’ll start right away.` }
        : { kind: "text", text: did.includes("google") ? "I’m reading your reviews and checking your listing now. Give me a moment." : "I’m pulling your searches now. Give me a moment." },
      ...(missing ? [{ kind: "chips" as const, items: [{ label: "Pick it", primary: true, action: { type: "link" as const, href: "/dashboard/settings/integrations" } }] }] : []),
    ], "connect-result")
  }
  if (ok === "email") return agent([{ kind: "text", text: "Your email platform is connected. ✓", big: true }], "connect-result")
  if (ok === "social") return agent([{ kind: "text", text: "Your social account is connected. ✓", big: true }], "connect-result")
  if (ok && one("payoff") === "site") return agent([{ kind: "text", text: `I’m connected to your ${PLATFORM_NAME[ok] ?? ok} site. ✓`, big: true }, { kind: "text", text: "From now on, when you approve a post or page, I publish it there myself, and every change has an Undo. I’m checking your site now." }, ...noted], "connect-result")
  if (ok) return agent([{ kind: "text", text: `I’m connected to your ${PLATFORM_NAME[ok] ?? ok} site. ✓`, big: true }, { kind: "text", text: "From now on, when you approve a post or page, I publish it there myself, and every change has an Undo." }, ...noted], "connect-result")
  if (err) {
    console.warn("[connect] failed:", err.slice(0, 300))
    const google = /google/i.test(err)
    return agent([{ kind: "text", text: google ? "Google didn’t connect. Nothing changed on your account. Try again, and tick every box Google shows." : "That didn’t connect. Nothing changed on your website. Try again, or I can email your web person the steps." }, { kind: "chips", items: [{ label: "Try again", action: google ? { type: "thread", topic: "setup" } : { type: "wp-connect" }, primary: true }] }], "connect-result")
  }
  if (na === "pick") return agent(platformPickerBlocks(available, "Which website builder is your site on? Pick it and I’ll connect it."), "connect-result")
  if (na === "wordpress") return agent([{ kind: "text", text: "Let’s connect your WordPress site." }, { kind: "chips", items: [{ label: "Show me how", action: { type: "wp-connect", direct: true }, primary: true }] }], "connect-result")
  if (na?.endsWith("-unavailable")) return agent([{ kind: "text", text: `Connecting ${PLATFORM_NAME[na.replace("-unavailable", "")] ?? "that platform"} is coming soon. Until then I’ll email your web person exactly what to change.` }], "connect-result")
  return null
}


// What changed in Agent Winnie, in customer words: THE one list the win-back emails ("what changed since
// you left", lib/retention/winback.ts) read. Add a line here when something a customer would
// notice ships. Rules: only things that are live for customers today, one plain sentence each,
// first person, no numbers that are not true for everyone, no dashes.
//
// `for`: "all" = every plan, "pro" = Pro and Growth only (a former Starter customer is told it
// comes with Pro).

export type ProductChange = { date: string; text: string; for: "all" | "pro" }

export const PRODUCT_CHANGES: ProductChange[] = [
  { date: "2026-11-17", text: "I learn how your business sounds from your own website and write in that voice.", for: "all" },
  { date: "2026-11-26", text: "A new home screen: what each of the four AIs says about you, what goes out next, and what I did.", for: "all" },
  { date: "2026-11-28", text: "I show which pages each AI cites and how often it names you next to your competitors, week by week.", for: "all" },
  { date: "2026-11-28", text: "I spot pages that are losing clicks on Google and rewrite them, and I find and fix broken links.", for: "all" },
  { date: "2026-11-28", text: "A topic plan: main guides and supporting articles built from the questions your customers really ask.", for: "all" },
  { date: "2026-11-28", text: "Keywords with real Google search numbers, and a monthly look at who links to your site.", for: "all" },
  { date: "2026-11-28", text: "Brand rules: words I must never use and lines I must always include, enforced in everything I write.", for: "all" },
  { date: "2026-11-28", text: "A content calendar where you see and move every post by day.", for: "pro" },
  { date: "2026-11-28", text: "Trending in your niche: rising searches, videos and forum threads each week, ready to turn into a post.", for: "pro" },
  { date: "2026-11-28", text: "Teams: invite people to write, review or publish, each with their own role.", for: "pro" },
  { date: "2026-11-28", text: "Customer emails written for you and placed as a draft in your own email platform.", for: "pro" },
  { date: "2026-11-30", text: "You can pause your plan for a month or two instead of cancelling, and I keep everything.", for: "all" },
]

/** Changes shipped after `sinceMs`, newest first, at most `max`. A former Starter customer also sees Pro items, labelled. */
export function changesSince(sinceMs: number, plan: string | null | undefined, max = 5, list: ProductChange[] = PRODUCT_CHANGES): string[] {
  const pro = /pro|full|growth/i.test(plan ?? "")
  return list
    .filter((c) => Date.parse(`${c.date}T00:00:00Z`) > sinceMs)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, max)
    .map((c) => (c.for === "pro" && !pro ? `${c.text.replace(/\.$/, "")} (on Pro).` : c.text))
}

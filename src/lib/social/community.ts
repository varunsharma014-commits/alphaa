// Community tasks: groups and forums where the owner's customers ask questions. The owner does
// the joining and the answering (HUMAN): Winnie lists where to look, ready-made search links, the
// rules for helping without pitching, and drafts an answer only when the owner brings a question.
// Pure, no network. Tests: scripts/test-social-gaps.ts
export type CommunityTask = { id: string; where: string; what: string; search: { label: string; url: string } | null; rule: string; minutes: number }
export type CommunityFacts = { business: string; type?: string | null; city?: string | null; state?: string | null }

const enc = encodeURIComponent
const g = (q: string) => `https://www.google.com/search?q=${enc(q)}`

export const COMMUNITY_RULES = [
  "Answer the question first. Mention the business only if someone asks, or in your profile.",
  "Read the group's rules before you post. Many ban links and ads.",
  "Say who you are once: \"I run X\". Never pretend to be a customer.",
  "No copy-pasted answers, and no more than 3 answers a day in one group.",
]

export function communityTasks(f: CommunityFacts): CommunityTask[] {
  const niche = (f.type ?? "").replace(/[_-]+/g, " ").trim() || f.business
  const place = [f.city, f.state].filter(Boolean).join(" ")
  const tasks: CommunityTask[] = [
    { id: "fb-local", where: "Facebook groups", what: `Join 2 local groups for ${place || "your area"}: community, neighbours, or moms and dads groups. Answer questions people ask about ${niche}.`, search: { label: "Find local groups", url: g(`site:facebook.com/groups ${place} community`) }, rule: COMMUNITY_RULES[1], minutes: 15 },
    { id: "fb-niche", where: "Facebook groups", what: `Join 1 group where people ask about ${niche}, in your area or online.`, search: { label: "Find niche groups", url: g(`site:facebook.com/groups ${niche} ${place}`.trim()) }, rule: COMMUNITY_RULES[0], minutes: 10 },
    { id: "reddit", where: "Reddit", what: `Find 1 city or topic community (a subreddit) and answer 2 real questions about ${niche} this week.`, search: { label: "Find threads", url: g(`site:reddit.com ${niche} ${place} recommendation`.trim()) }, rule: COMMUNITY_RULES[2], minutes: 15 },
    { id: "nextdoor", where: "Nextdoor", what: `If you serve homes nearby, claim your business page and answer 1 neighbour's request for a ${niche}.`, search: null, rule: COMMUNITY_RULES[2], minutes: 10 },
    { id: "forum", where: "Forums and Q&A sites", what: `Search for questions about ${niche} that are less than a month old and answer 2 of them fully.`, search: { label: "Find open questions", url: g(`${niche} ${place} forum OR "looking for" OR "can anyone recommend"`.trim()) }, rule: COMMUNITY_RULES[0], minutes: 20 },
    { id: "linkedin", where: "LinkedIn groups", what: `Join 1 group your customers or referral partners are in, and comment on 3 posts with something useful.`, search: { label: "Find groups", url: g(`site:linkedin.com/groups ${niche} ${place}`.trim()) }, rule: COMMUNITY_RULES[3], minutes: 10 },
  ]
  return tasks
}

/** This week's short list: 3 tasks, rotated by ISO week so it does not repeat. */
export function weeklyCommunity(f: CommunityFacts, now = new Date()): CommunityTask[] {
  const all = communityTasks(f)
  const week = Math.floor(now.getTime() / (7 * 86_400_000))
  return [0, 1, 2].map((k) => all[(week * 3 + k) % all.length])
}

export function communityLine(t: CommunityTask[]): string | null {
  if (!t.length) return null
  const mins = t.reduce((a, x) => a + x.minutes, 0)
  return `Community: ${t.length} things for you this week, about ${mins} minutes. ${t.map((x) => x.where).join(", ")}. I can't join groups for you, but I've done the searching.`
}

/** A helpful answer shell for a question the owner pasted: no pitch, and a to-do for the facts only they know. */
export function answerShell(question: string, f: CommunityFacts): { draft: string; todo: string[] } {
  const q = question.trim().replace(/\s+/g, " ").slice(0, 300)
  return { draft: `Hi, I run ${f.business}${f.city ? ` in ${f.city}` : ""}, so I see this a lot. [Your direct answer to: "${q}"]\n\n[One thing you wish people knew.] Happy to answer more questions here.`, todo: ["write the real answer in your own words", "check the group's rules on mentioning your business", "post it yourself"] }
}

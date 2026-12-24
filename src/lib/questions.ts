// Weekly question tracking. One question a week says little; real visibility
// is "named in 23 of 40 answers" across the questions customers actually ask.
// Also checks what the AIs say *about* the business against known facts, so
// wrong hours, phone numbers or "permanently closed" get caught.
import { rankByBuyerValue, seedMissingIntents } from "@/lib/prompt-intents"
import { db } from "@/lib/db"
import { safeFetch } from "@/lib/safe-fetch"
import { claudeFor } from "@/lib/claude"
import { scanAllEngines, type EngineResult } from "@/lib/ai-engines"
import { extractMentionedBusinesses, normalizeName } from "@/lib/scan-insights"
import { PLATFORM_NAME, rankNames, type CitedSource, type Stance } from "@/lib/ai-sources"
import { answerStances, checkAiOverviews, type OverviewScan } from "@/lib/ai-citations"
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/settings"
import { getLocationInfo } from "@/lib/gmb"

const anthropic = claudeFor("ai-questions")

type Engine = EngineResult["engine"]
/**
 * One engine's answer to one question. Since 2026-11-28 also: the pages it cited (`sources`), how it
 * talks about the brand when it names it (`stance`), the brand's place among the businesses it
 * named (`rank`, 1 = first) and each rival's (`ranks`). Older rows only have appeared/status/named.
 */
export type EngineAnswer = {
  appeared: boolean
  status: EngineResult["status"]
  named: string[]
  sources?: CitedSource[]
  stance?: Stance
  rank?: number | null
  ranks?: { name: string; rank: number }[]
}
export type QuestionResult = { q: string; engines: Partial<Record<Engine, EngineAnswer>>; domains?: Record<string, string> }
export type FactIssue = { engine: Engine; claim: string; truth: string; severity: "high" | "medium" }
export type QuestionScan = {
  at: string
  questions: QuestionResult[]
  named: number // answers that named the business
  answers: number // answers that came back
  rivals: { name: string; count: number }[]
  facts: { checked: boolean; issues: FactIssue[]; question: string | null }
  /** Google AI Overviews for the top questions (2026-11-28; absent when off or not checkable). */
  overviews?: OverviewScan
}

import { promiseFor } from "@/lib/plan-limits"

const SONNET = "claude-sonnet-4-6"
const HAIKU = "claude-haiku-4-5"
const text = (r: { content: { type: string; text?: string }[] }) => r.content.find((c) => c.type === "text")?.text?.trim() ?? ""

/** Business name, or one derived from the website ("growthturbine.com" → "Growthturbine") when none is saved. */
export function nameOf(user: { businessName: string | null; websiteUrl: string | null }): string | null {
  if (user.businessName?.trim()) return user.businessName.trim()
  const host = user.websiteUrl?.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/.]/)[0]
  return host ? host.charAt(0).toUpperCase() + host.slice(1) : null
}

export const questionLimit = (plan: string) => promiseFor(plan).questions // lib/plan-limits.ts

/** The questions we track: the owner's own list, else written once from the business profile. */
export async function trackedQuestions(userId: string): Promise<string[]> {
  const s = await getAgentSettings(userId)
  if (s.questions?.length) return s.questions
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return []
  const n = questionLimit(user.plan)
  const cities = [user.city, ...(s.locations ?? []).map((l) => l.city)].filter((c, i, a): c is string => !!c && a.indexOf(c) === i)
  // Ground the questions in what the site actually says, not just a category label.
  const site = user.websiteUrl ? (user.websiteUrl.startsWith("http") ? user.websiteUrl : `https://${user.websiteUrl}`) : null
  const page = site ? await safeFetch(site, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36" }, signal: AbortSignal.timeout(8000) }).then((r) => r.text()).catch(() => "") : ""
  const siteText = page
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 3500)
  try {
    const res = await anthropic.messages.create({
      model: SONNET,
      max_tokens: 1200,
      messages: [{
        role: "user",
        content: `Write exactly ${n} questions that real potential customers of this business would type into ChatGPT or Perplexity when looking for what it sells — questions where this business deserves to be one of the answers.

Business name: ${nameOf(user) ?? "unknown"}
Category: ${user.businessType ?? "unknown"}
${cities.length ? `Serves: ${cities.join(" / ")}` : "Location: not a local business (or unknown)"}
Website: ${site ?? "unknown"}
What the website says (excerpt):
${siteText || "(couldn't load)"}

Rules: work out what the business actually sells from the website text, and write the questions its buyers ask — "best …", specific services, problems they want solved, comparisons, price questions.${cities.length ? " Include the city in the local ones." : ""} Never include the business's own name. Each is a natural question a person would type, ending with "?".
Return ONLY a JSON array of strings, nothing else.`,
      }],
    })
    const raw = text(res).replace(/```json\n?|```/g, "").trim()
    let parsed: unknown = []
    try { parsed = JSON.parse(raw.slice(raw.indexOf("["), raw.lastIndexOf("]") + 1)) } catch {}
    const biz = (nameOf(user) ?? "").toLowerCase()
    const qs = (Array.isArray(parsed) ? parsed : [])
      .filter((q): q is string => typeof q === "string")
      .map((q) => q.trim())
      // Only real questions; nothing that mentions the business or talks about the task.
      .filter((q) => q.length > 12 && q.length < 200 && q.endsWith("?") && !/^(i('|’)ll|let me|based on|here are)/i.test(q) && (!biz || !q.toLowerCase().includes(biz)))
      .slice(0, n)
    // Buyer-value cover (lib/prompt-intents.ts): a panel of only "best X" questions misses price and
    // local ones. Add what's missing from the profile, replacing the last (lowest-value) questions.
    const seeds = seedMissingIntents(user, qs, { name: nameOf(user) })
    if (seeds.length && qs.length >= Math.min(5, n)) {
      const keep = rankByBuyerValue(qs, { name: nameOf(user), city: user.city }).slice(0, Math.max(0, n - seeds.length))
      qs.length = 0
      qs.push(...keep, ...seeds)
    }
    if (qs.length >= Math.min(5, n)) await saveAgentSettings(userId, { questions: qs })
    return qs
  } catch (err) {
    console.error("[questions] generate", err instanceof Error ? err.message : err)
    return []
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]) }
  }))
  return out
}

/** Ask every tracked question to all four AIs, then fact-check what they say about the business. */
export async function runQuestionScan(userId: string): Promise<QuestionScan | null> {
  const user = await db.user.findUnique({ where: { id: userId }, include: { integration: true } })
  const biz = user ? nameOf(user) : null
  if (!user || !biz) return null
  const qs = await trackedQuestions(userId)
  if (!qs.length) return null
  // Room for every question × 4 AIs in this plan's quota? Otherwise skip the whole scan (a half
  // scan would read as "not named" for the questions that were never asked).
  const { checkQuota } = await import("@/lib/quotas")
  const room = await checkQuota(user, "engine_check", { n: qs.length * 4, record: false })
  if (!room.allowed) {
    console.warn("[questions] engine-check quota reached, skipping scan", userId, room.period, room.used, room.limit)
    return null
  }
  const type = user.businessType ?? "business"
  const city = user.city ?? ""

  const questions = await mapLimit(qs, 2, async (q): Promise<QuestionResult> => {
    const scan = await scanAllEngines(biz, type, city, user.websiteUrl ?? "", q).catch(() => null)
    if (!scan) return { q, engines: {} }
    const [ment, stances] = await Promise.all([
      extractMentionedBusinesses(scan.results, biz, user.websiteUrl ?? "").catch(() => ({ mentioned: {} as Record<string, string[]>, domains: {} as Record<string, string> })),
      answerStances(scan.results, biz).catch(() => ({} as Awaited<ReturnType<typeof answerStances>>)),
    ])
    const engines: QuestionResult["engines"] = {}
    const domains: Record<string, string> = {}
    for (const r of scan.results) {
      if (r.status === "not_configured") continue
      const named = (ment.mentioned[r.engine] ?? []).slice(0, 6)
      const { ranks, ownRank } = r.response ? rankNames(r.response, (ment.mentioned[r.engine] ?? []).filter((n) => !PLATFORM_NAME.test(n.trim())), r.appeared ? biz : null) : { ranks: [], ownRank: null }
      engines[r.engine] = {
        appeared: r.appeared, status: r.status, named,
        // Kept small: this row is read on most dashboard loads.
        ...(r.sources?.length ? { sources: r.sources.slice(0, 6).map((x) => ({ url: x.url.slice(0, 300), title: x.title ? x.title.slice(0, 120) : null, cited: x.cited })) } : {}),
        ...(stances[r.engine] ? { stance: stances[r.engine] } : {}),
        ...(r.appeared ? { rank: ownRank } : {}),
        ...(ranks.length ? { ranks: ranks.slice(0, 8) } : {}),
      }
      for (const n of named) { const d = ment.domains?.[normalizeName(n)]; if (d) domains[n] = d }
    }
    return { q, engines, ...(Object.keys(domains).length ? { domains } : {}) }
  })

  // AI assistants and platforms aren't competitors, even when an answer names them.
  for (const q of questions) for (const e of Object.values(q.engines)) if (e) {
    e.named = e.named.filter((n) => !PLATFORM_NAME.test(n.trim()))
    if (e.ranks) e.ranks = e.ranks.filter((r) => !PLATFORM_NAME.test(r.name.trim()))
  }
  let named = 0, answers = 0
  const rivalCount = new Map<string, number>()
  for (const q of questions) {
    for (const e of Object.values(q.engines)) {
      if (!e || e.status === "error") continue
      answers++
      if (e.appeared) named++
      for (const n of e.named) if (n.toLowerCase() !== biz.toLowerCase()) rivalCount.set(n, (rivalCount.get(n) ?? 0) + 1)
    }
  }
  const rivals = [...rivalCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count }))

  const facts = await factCheck({ ...user, businessName: biz }).catch((err) => {
    console.error("[questions] factCheck", err instanceof Error ? err.message : err)
    return { checked: false, issues: [], question: null }
  })

  // Google AI Overviews for the top questions (same search quota as every SERP call; skipped when out).
  const overviews = await checkAiOverviews(user, biz, qs).catch((err) => {
    console.error("[questions] overviews", err instanceof Error ? err.message : err)
    return null
  })

  const result: QuestionScan = { at: new Date().toISOString(), questions, named, answers, rivals, facts, ...(overviews ? { overviews } : {}) }
  await db.mockActivity.create({
    data: { userId, type: "question_scan", title: `Asked the four AIs ${qs.length} customer questions. They named you in ${named} of ${answers} answers`, metadata: result as unknown as object },
  })
  return result
}

type FactUser = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>> & { integration?: { accessToken: string; refreshToken: string | null; expiresAt: Date | null; gmbAccountId: string | null; gmbLocationId: string | null } | null }

/** Ask each AI about the business directly and compare the answer to the facts we know. */
async function factCheck(user: FactUser): Promise<QuestionScan["facts"]> {
  const loc = user.integration ? await getLocationInfo(user.integration).catch(() => null) : null
  const known = [
    `Name: ${user.businessName}`,
    loc?.address || user.city ? `Address: ${loc?.address || [user.city, user.state].filter(Boolean).join(", ")}` : "",
    loc?.phone ? `Phone: ${loc.phone}` : "",
    user.websiteUrl ? `Website: ${user.websiteUrl}` : "",
    loc?.categories?.length ? `Category: ${loc.categories.join(", ")}` : user.businessType ? `Category: ${user.businessType}` : "",
    "Status: open and operating",
  ].filter(Boolean).join("\n")
  const question = `What can you tell me about ${user.businessName}${user.city ? ` in ${user.city}` : ""}? What's their phone number, address and opening hours, and are they still open?`
  const scan = await scanAllEngines(user.businessName!, user.businessType ?? "business", user.city ?? "", user.websiteUrl ?? "", question)
  const answered = scan.results.filter((r) => r.response.trim() && r.status !== "error" && r.status !== "not_configured")
  if (!answered.length) return { checked: false, issues: [], question }
  const res = await anthropic.messages.create({
    model: HAIKU,
    max_tokens: 800,
    messages: [{
      role: "user",
      content: `Known facts about a business (from its owner and Google Business Profile):
${known}

Below are answers from AI assistants about it. List only claims that CONTRADICT the known facts (wrong phone, wrong address/city, says closed or moved, wrong category, wrong website). Ignore claims the facts don't cover (e.g. hours if unknown) and ignore "I don't know" answers. Output JSON only: {"issues":[{"engine":"chatgpt|claude|gemini|perplexity","claim":"what the AI said, short","truth":"the correct fact","severity":"high|medium"}]} — high = closed/moved/wrong phone.

${answered.map((r) => `### ${r.engine}\n${r.response.slice(0, 1800)}`).join("\n\n")}`,
    }],
  })
  const raw = text(res).replace(/```json\n?|```/g, "").trim()
  let issues: FactIssue[] = []
  try {
    const parsed = JSON.parse(raw) as { issues?: FactIssue[] }
    issues = (parsed.issues ?? []).filter((i) => i && i.claim && i.truth && ["chatgpt", "claude", "gemini", "perplexity"].includes(i.engine)).slice(0, 8)
  } catch {}
  return { checked: true, issues, question }
}

export async function latestQuestionScan(userId: string): Promise<{ scan: QuestionScan; at: Date } | null> {
  const row = await db.mockActivity.findFirst({ where: { userId, type: "question_scan" }, orderBy: { createdAt: "desc" } })
  return row?.metadata ? { scan: row.metadata as unknown as QuestionScan, at: row.createdAt } : null
}

/**
 * THE primary AI number ("AI answers that name you: 14 of 40", lib/ai-measure.ts): every answer in
 * the newest weekly question check, when it is under 14 days old. The Briefing tile, AI search,
 * "Where AI gets its answers" and the chat all read this one function, so they always agree.
 */
export async function aiAnswersNow(userId: string): Promise<{ named: number; asked: number; at: string } | null> {
  const qs = await latestQuestionScan(userId).catch(() => null)
  if (!qs || Date.now() - qs.at.getTime() >= 14 * 86_400_000 || !(qs.scan.answers > 0)) return null
  return { named: qs.scan.named, asked: qs.scan.answers, at: qs.at.toISOString() }
}

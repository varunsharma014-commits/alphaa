// What the week planner and the ideas get from the learning: dated facts (holidays, busy
// seasons, the owner's own key dates), what real customers praise in reviews, and the topics
// the owner said are not relevant. One call, memoised a minute (the planner and the ideas ask
// back to back). Never throws: with nothing learned it returns nothing.
import { db } from "@/lib/db"
import { countryFor } from "@/lib/dataforseo-parse"
import { getFactStore } from "./facts"
import { latestThemes } from "./reviews"
import { themeFacts } from "./reviews-rules"
import { upcomingSeasons } from "./seasons"
import { plannerLearning } from "./store"

export type PlannerExtras = { facts: { key: string; text: string }[]; /** Lines for the prompt: what the keys mean + what to avoid. */ prompt: string; skip: (title: string) => boolean }
const NONE: PlannerExtras = { facts: [], prompt: "", skip: () => false }
const memo = new Map<string, { at: number; p: Promise<PlannerExtras> }>()

export function plannerExtras(userId: string): Promise<PlannerExtras> {
  const hit = memo.get(userId)
  if (hit && Date.now() - hit.at < 60_000) return hit.p
  if (memo.size > 500) memo.clear()
  const p = build(userId).catch(() => NONE)
  memo.set(userId, { at: Date.now(), p })
  return p
}

async function build(userId: string): Promise<PlannerExtras> {
  const [user, store, themes, learned] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { businessType: true, city: true, state: true, websiteUrl: true } }),
    getFactStore(userId).catch(() => null),
    latestThemes(userId).catch(() => null),
    plannerLearning(userId),
  ])
  const seasons = user ? upcomingSeasons({ country: countryFor(user), businessType: user.businessType, ownerDates: store?.dates ?? [], max: 5 }) : []
  const praise = themeFacts(themes).slice(0, 3)
  const facts = [...seasons.map((s) => ({ key: s.key, text: s.text })), ...praise]
  const prompt = [
    seasons.length ? "Facts keyed season:… are real dates and busy seasons coming up for this business. Plan at most one piece around the most relevant one (two to three weeks ahead is right on time), and state its date exactly as given." : "",
    praise.length ? "Facts keyed review:theme:… are what real customers praise in their Google reviews. A piece may build on one and may quote the customer's words exactly as given, never reworded." : "",
    learned.avoidText,
  ].filter(Boolean).join("\n")
  return { facts, prompt, skip: learned.skip }
}

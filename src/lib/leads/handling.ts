// How fast and how well a business handles the leads it gets. Pure. Reads lead rows
// (lib/roas/leads.ts). Tests: scripts/test-marketing-checks.ts
export type LeadIn = { id: string; at: string; firstReplyAt?: string | null; stage?: "new" | "contacted" | "qualified" | "won" | "lost" }
export type LeadAlert = { id: string; text: string }

/** Leads still unanswered past `hours`, oldest first. The business that answers in five minutes wins most of the time. */
export function slowLeads(ls: LeadIn[], now = new Date(), hours = 1): LeadAlert[] {
  return ls.filter((l) => !l.firstReplyAt && (now.getTime() - new Date(l.at).getTime()) / 36e5 >= hours && (l.stage ?? "new") === "new")
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((l) => ({ id: l.id, text: `A lead from ${new Date(l.at).toDateString()} has had no reply. Answer today.` }))
}

/** Median minutes to first reply (null with no replies). */
export function medianReplyMinutes(ls: LeadIn[]): number | null {
  const m = ls.filter((l) => l.firstReplyAt).map((l) => (new Date(l.firstReplyAt!).getTime() - new Date(l.at).getTime()) / 6e4).sort((a, b) => a - b)
  return m.length ? Math.round(m[Math.floor(m.length / 2)]) : null
}

/** Three questions a lead form or first reply should ask, by kind of business. They qualify without a quiz. */
export function qualifyingQuestions(businessType: string): string[] {
  const t = businessType.toLowerCase()
  if (/plumb|electric|hvac|roof|clean|paint|landscap|contract|repair|renov/.test(t)) return ["What do you need done?", "Where is the job (postal code)?", "When do you need it by?"]
  if (/dent|clinic|doctor|therap|chiro|vet|salon|spa|physio/.test(t)) return ["What would you like to book?", "Are you new or have you been before?", "What days and times suit you?"]
  if (/law|account|consult|agency|advis|realt|insur/.test(t)) return ["What do you need help with?", "How soon do you need it?", "What is the best way to reach you?"]
  return ["What are you looking for?", "When do you need it?", "What is the best way to reach you?"]
}

export const STAGES = ["new", "contacted", "qualified", "won", "lost"] as const

/** Plain close rate by stage counts. */
export function closeRate(ls: LeadIn[]): { leads: number; won: number; rate: number | null } {
  const won = ls.filter((l) => l.stage === "won").length
  return { leads: ls.length, won, rate: ls.length >= 10 ? Math.round((won / ls.length) * 100) : null }
}

// What a customer email is built from (owner, 2026-12-01: the first issue read "Thanks for choosing
// Growth Turbine. We wanted to check in…", filler with no reason to open). Rule: every email needs
// at least one real REASON TO OPEN: the owner's own note, a page or post that was really published,
// a date from the calendar that is coming up, or something customers really praise in reviews.
// Services and the business description make an email specific, but are not a reason by themselves.
// Not enough = no email is written: I ask the owner ONE question instead (never filler).
// Pure and client-safe. Reads: lib/email-campaigns/facts.ts. Tests: scripts/test-email-copy.ts
export type AngleKind = "note" | "page" | "post" | "season" | "review" | "services"
export type Angle = { kind: AngleKind; text: string }

/** The kinds that give a customer a reason to open the email. */
export const HOOK_KINDS: AngleKind[] = ["note", "page", "post", "season", "review"]
export const hooksOf = (angles: Angle[]) => angles.filter((a) => HOOK_KINDS.includes(a.kind) && a.text.trim().length > 0)
/** Is there enough real material to write an email worth opening? */
export const enoughFacts = (angles: Angle[]) => hooksOf(angles).length > 0

/** The one question I ask instead of writing filler. */
export const OWNER_QUESTION = "What’s one thing your customers should hear from you this month? A new service, a seasonal tip or a change to your hours all work. One line is enough."
export const QUESTION_TITLE = "One question, then I write this month’s email"
export const QUESTION_WHY = "I only write from real facts about your business, so every email gives your customers a reason to open it."

/** Thrown by the writer when there is nothing real to build on (callers show OWNER_QUESTION). */
export class NeedsOwnerNote extends Error {
  question = OWNER_QUESTION
  constructor(public why: "no_facts" | "rejected" = "no_facts") {
    super("email needs the owner's note")
    this.name = "NeedsOwnerNote"
  }
}
export const isNeedsOwnerNote = (e: unknown): e is NeedsOwnerNote => e instanceof NeedsOwnerNote || (!!e && typeof e === "object" && (e as { name?: string }).name === "NeedsOwnerNote")

/** Filler openers an email must never use: they give no reason to open and say nothing true about the business. */
const FILLER = /\b(wanted to check in|just checking in|checking in to|touch(ing)? base|thanks? (you )?for choosing|thank you for being (a|our) (valued |loyal )?customer|we(’|')?re here whenever you need|hope (this|you(’|')?re) (email |message )?(finds you|doing) well|a quick hello|just (a quick note|wanted to say)|it(’|')?s been a while)\b/i
export const fillerIn = (text: string): string | null => FILLER.exec(text)?.[0] ?? null

/** The FACTS lines for the prompt: each angle labelled by what it is. */
const LABEL: Record<AngleKind, string> = {
  note: "THE OWNER'S NOTE FOR THIS EMAIL",
  page: "THE PAGE THIS EMAIL IS ABOUT (its own words, already checked)",
  post: "RECENTLY PUBLISHED ON THEIR WEBSITE",
  season: "COMING UP ON THE CALENDAR",
  review: "WHAT CUSTOMERS PRAISE IN THEIR GOOGLE REVIEWS",
  services: "WHAT THE BUSINESS OFFERS",
}
export const angleLines = (angles: Angle[]) => angles.filter((a) => a.text.trim()).map((a) => `${LABEL[a.kind]}: ${a.text.trim()}`)

/** Which reason leads when the owner gave no note: a linked page, then a date, then a new post, then review praise. */
export function leadAngle(angles: Angle[]): Angle | null {
  const order: AngleKind[] = ["note", "page", "season", "post", "review"]
  for (const k of order) { const a = hooksOf(angles).find((x) => x.kind === k); if (a) return a }
  return null
}

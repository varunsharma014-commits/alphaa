// The weekly run's reputation lines, first person, from data already stored. Pure. Tests: scripts/test-reputation.ts
import type { DuplicateFlag } from "@/lib/checks/nap"
import { usable, type Testimonial } from "./testimonials-rules"

export function reputationNotes(i: { duplicates: Pick<DuplicateFlag, "text">[]; mentions: number; quotes: Testimonial[] }): string[] {
  const out: string[] = []
  if (i.duplicates[0]) out.push(`On the listing sites: ${i.duplicates[0].text}`)
  if (i.mentions > 0) out.push(`${i.mentions} ${i.mentions === 1 ? "page names" : "pages name"} you without linking to your site. I wrote a polite link request for each; you send it. Ask me for them in chat.`)
  const waiting = i.quotes.filter((q) => q.consent !== "granted" && !q.withdrawn).length
  if (waiting) out.push(`${waiting} saved customer ${waiting === 1 ? "quote is" : "quotes are"} waiting for the customer’s OK, so I can’t use ${waiting === 1 ? "it" : "them"} yet.`)
  else if (!usable(i.quotes).length) out.push("I have no customer quotes saved with the customer’s OK, so I use none in your posts or ads. Send me one you’ve been given and I’ll keep it.")
  return out
}

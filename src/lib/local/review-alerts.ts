// A new low review needs the owner within a day. Pure. Reads review rows (lib/learning/reviews-rules.ts
// already writes the reply). Tests: scripts/test-marketing-checks.ts
export type ReviewIn = { id: string; stars: number; text?: string | null; at: string; replied?: boolean; source?: string }
export type ReviewAlert = { id: string; kind: "new_low" | "unanswered"; text: string }

export function reviewAlerts(rs: ReviewIn[], now = new Date()): ReviewAlert[] {
  const out: ReviewAlert[] = []
  for (const r of rs) {
    const ageH = (now.getTime() - new Date(r.at).getTime()) / 36e5
    if (r.stars <= 3 && !r.replied && ageH <= 24 * 7) out.push({ id: r.id, kind: "new_low", text: `A new ${r.stars} star review${r.source ? ` on ${r.source}` : ""} is waiting. Replying within a day shows every future reader you listen. I wrote a reply for you to approve.` })
    else if (!r.replied && ageH > 72 && ageH <= 24 * 30) out.push({ id: r.id, kind: "unanswered", text: `A ${r.stars} star review is still unanswered after ${Math.floor(ageH / 24)} days.` })
  }
  return out
}

/** Which reviews to ask next: only customers who finished a job and haven't been asked in 90 days. The same neutral ask goes to everyone. */
export function askable(customers: { id: string; doneAt: string | null; askedAt?: string | null; hasReview?: boolean }[], now = new Date()): string[] {
  return customers.filter((c) => c.doneAt && !c.hasReview && now.getTime() - new Date(c.doneAt).getTime() >= 2 * 864e5 && now.getTime() - new Date(c.doneAt).getTime() <= 14 * 864e5 && (!c.askedAt || now.getTime() - new Date(c.askedAt).getTime() > 90 * 864e5)).map((c) => c.id)
}

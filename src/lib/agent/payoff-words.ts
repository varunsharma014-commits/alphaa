// Words for a connection's first result that depend on nothing but the facts passed in
// (pure: no database; scripts/test-setup-order.ts). lib/agent/payoff.ts gathers the facts.

export type PayoffWords = { title: string; lines: string[]; act?: { label: string; href?: string; topic?: string } }
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The email platform's result in words (pure; scripts/test-setup-order.ts). */
export function emailPayoff(o: { name: string; provider: string | null; list: { name: string; count: number | null } | null; drafts: number }): PayoffWords {
  const sheet = `/dashboard/email?tab=flow${o.provider ? `&connect=pick&p=${o.provider}` : ""}#sender`
  if (!o.list) {
    return {
      title: `I’m connected to ${o.name}.`,
      lines: [o.drafts
        ? `This month’s email is written. Pick the list it goes to and I can put it in ${o.name} as a draft. You press send there, never me.`
        : `Pick the list my emails go to. Then I write this month’s email and put it in ${o.name} as a draft. You press send there, never me.`],
      act: { label: "Pick the list", href: sheet },
    }
  }
  const to = `“${o.list.name}”${o.list.count != null ? ` (${plural(o.list.count, "person", "people")})` : ""}`
  if (!o.drafts) {
    return {
      title: `${o.name} is ready, with ${to} picked.`,
      lines: [`I’m writing this month’s email. When it’s done you can put it in ${o.name} as a draft with one tap. You press send there, never me.`],
      act: { label: "See this month’s email", href: "/dashboard/email?tab=flow#issue" },
    }
  }
  return {
    title: `This month’s email is ready for ${o.name}.`,
    lines: [`It goes to ${to} as a draft. You read it first, and you press send in ${o.name}, never me.`],
    act: { label: "Put this month’s email in as a draft", href: "/dashboard/email?tab=flow&handoff=1#issue" },
  }
}

// Plain-text kits for the owner to send themselves: press release, partner pitch, referral
// ask, webinar plan, crisis reply, testimonial request. Built only from facts the owner gave; a
// missing fact becomes a to-do (never an invented one). Winnie sends nothing. Tests: scripts/test-marketing-checks.ts
export type KitFacts = { business: string; owner?: string | null; city?: string | null; what?: string | null; website?: string | null; phone?: string | null; /** The news itself, in the owner's words. */ news?: string | null; date?: string | null }
export type Kit = { title: string; body: string; /** What the owner still has to give or do before it can go. */ todo: string[] }
const need = (f: KitFacts, keys: (keyof KitFacts)[]) => keys.filter((k) => !f[k]?.toString().trim()).map((k) => ({ news: "the news in one sentence", what: "what the business does in one sentence", city: "the city", owner: "the owner's name", date: "the date", website: "the website", phone: "a phone number" }[k as string] ?? String(k)))

export function pressRelease(f: KitFacts): Kit {
  const todo = need(f, ["news", "date", "city", "owner", "what"])
  const body = [
    `${(f.news ?? "[the news]").trim().replace(/\.$/, "")}`,
    ``, `${f.city ?? "[city]"}, ${f.date ?? "[date]"}: ${f.business} ${f.what ? `${f.what.replace(/\.$/, "")}.` : "[what it does]."} ${f.news ? f.news.replace(/\.$/, "") + "." : ""}`.trim(),
    ``, `"${"[a one-sentence quote in the owner's own words]"}" said ${f.owner ?? "[owner]"}, ${f.business}.`,
    ``, `About ${f.business}: ${f.what ?? "[one sentence]"}${f.city ? `, in ${f.city}` : ""}.`,
    `Contact: ${[f.owner, f.phone, f.website].filter(Boolean).join(", ") || "[name, phone, website]"}`,
  ].join("\n")
  return { title: "News release", body, todo: [...todo, "a one-sentence quote in your own words", "send it to local reporters yourself"] }
}

export function partnerPitch(f: KitFacts, partner: string): Kit {
  const todo = need(f, ["what", "city"])
  return { title: `Note to ${partner}`, todo: [...todo, "check the partner's name and what they do", "send it yourself"], body: [
    `Hi ${partner},`, ``, `I run ${f.business}${f.city ? ` in ${f.city}` : ""}. ${f.what ?? "[what you do, one sentence]"}.`, ``,
    `Your customers and mine often need each other. I'd like to find one simple way to help both of us: a shared offer, a referral either way, or an event together. Could we talk for 15 minutes?`, ``, `${f.owner ?? "[owner]"}${f.phone ? `, ${f.phone}` : ""}`,
  ].join("\n") }
}

export function referralAsk(f: KitFacts): Kit {
  return { title: "Ask a happy customer to refer", todo: ["add your thank-you in the line marked, if any (never a payment for a review)", "send it yourself, one customer at a time"], body: [
    `Hi [first name],`, ``, `Thank you for choosing ${f.business}. It meant a lot.`, ``, `If you know someone who needs ${f.what ?? "what we do"}, I'd be glad to look after them the way I looked after you. Just forward this note or give them my number${f.phone ? `: ${f.phone}` : ""}.`, ``, `${f.owner ?? "[owner]"}`,
  ].join("\n") }
}

export function webinarPlan(f: KitFacts, topic: string): Kit {
  return { title: `Event plan: ${topic}`, todo: ["pick the date and tool", "decide if you record it (needs everyone's consent)", "send the invites yourself"], body: [
    `Topic: ${topic}`, `Who it is for: your customers and people who asked you about ${topic.toLowerCase()}`, `Length: 30 minutes, 20 of teaching and 10 of questions`, ``,
    `Run of show`, `1. Welcome and what they'll learn (2 min)`, `2. The three most common mistakes, from your own jobs (8 min)`, `3. A real example you can show (10 min)`, `4. Questions (10 min)`, ``,
    `Invite (for you to post or send)`, `${f.business} is holding a short session on ${topic.toLowerCase()}. Free, 30 minutes. Reply to reserve a place.`, ``,
    `After: send the people who came a thank-you and one next step. Send the people who didn't a short summary.`,
  ].join("\n") }
}

export function testimonialAsk(f: KitFacts): Kit {
  return { title: "Ask to use their words", todo: ["get a yes in writing before you use their words or name", "send it yourself"], body: [
    `Hi [first name],`, ``, `You said some kind things about ${f.business}. Could I use your words on our website, and with your first name? Reply "yes" and I'll share it exactly as you wrote it. If you'd rather not, no problem at all.`, ``, `${f.owner ?? "[owner]"}`,
  ].join("\n") }
}

/** A calm public reply to a serious complaint. Never names the person, never argues, never admits fault in law. */
export function crisisReply(f: KitFacts): Kit {
  return { title: "Public reply to a serious complaint", todo: ["check the facts with the person involved first", "talk to a lawyer or your insurer if there was injury, damage, or a threat to sue", "post it yourself, once, and don't reply to follow-ups in public"], body: [
    `We're sorry this was not the experience we want anyone to have. We take it seriously and we are looking into it now.`, `Please contact ${f.owner ?? "us"}${f.phone ? ` on ${f.phone}` : " directly"} so we can talk and put it right.`,
  ].join("\n") }
}

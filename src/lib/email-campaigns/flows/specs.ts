// The automated email flows I write for a customer's own email platform (pure data + rules).
// Each flow = a trigger in THEIR platform, a few emails with delays and one goal each, and an exit
// rule. I write the copy; the owner (or their platform's flow builder) wires the trigger. I never
// send, and I hold no customer list. Reads: ./write.ts. Tests: scripts/test-email-flows.ts
export type FlowId = "welcome" | "nurture" | "post_purchase" | "cart" | "browse" | "winback" | "reengage" | "survey" | "appointment"
export type FlowEmail = {
  key: string
  /** Days after the trigger (or after the previous email when `afterPrev`). */
  delayDays: number
  /** What this one email does for the reader, in the writer's brief. */
  job: string
  /** The one click it asks for. "reply" = answer this email. */
  ask: "visit" | "book" | "buy" | "review" | "reply" | "survey" | "none"
  /** May carry a PS with a real, dated reason. */
  ps?: boolean
}
export type FlowSpec = {
  id: FlowId
  name: string
  /** For the owner: the trigger to set in their platform. */
  trigger: string
  /** Stop sending when this happens. */
  exit: string
  /** Who it fits: stores sell products, services book jobs. */
  fits: ("store" | "service" | "any")
  /** Needs an owner-provided fact before I can write it (never invented). */
  needs?: string[]
  emails: FlowEmail[]
}

export const FLOWS: Record<FlowId, FlowSpec> = {
  welcome: {
    id: "welcome", name: "Welcome", trigger: "Someone joins your list or signs up on your site", exit: "They buy or book", fits: "any",
    emails: [
      { key: "w1", delayDays: 0, job: "Say hello as the owner, say what they can expect and how often, and give the one thing most new people want first.", ask: "visit" },
      { key: "w2", delayDays: 2, job: "Tell the story of why the business exists, in two true sentences, and what makes it different from the facts.", ask: "visit" },
      { key: "w3", delayDays: 4, job: "Show proof from the facts: what customers praise in reviews, said as a theme, never a quote or a count.", ask: "visit" },
      { key: "w4", delayDays: 7, job: "Make the first easy step: book, call or buy. Answer the most common hesitation from the facts.", ask: "book", ps: true },
    ],
  },
  nurture: {
    id: "nurture", name: "Lead nurture", trigger: "A new lead who has not booked or bought", exit: "They book, buy or reply", fits: "any",
    emails: [
      { key: "n1", delayDays: 0, job: "Answer the question a lead of this kind of business always has first. Teach one useful thing.", ask: "visit" },
      { key: "n2", delayDays: 3, job: "Name the mistake people make before they hire a business like this, and how to avoid it.", ask: "visit" },
      { key: "n3", delayDays: 6, job: "Proof: what customers say, as a theme. Then how the work goes, step by step, from the facts.", ask: "visit" },
      { key: "n4", delayDays: 10, job: "One direct ask: book a call, a visit or a quote. Make it one click or one reply.", ask: "book", ps: true },
    ],
  },
  post_purchase: {
    id: "post_purchase", name: "After a purchase or job", trigger: "A customer buys or a job is marked done", exit: "They leave a review", fits: "any",
    emails: [
      { key: "p1", delayDays: 0, job: "Thank them for the specific thing they bought or had done, and say what happens next.", ask: "none" },
      { key: "p2", delayDays: 3, job: "How to get the most out of it: two or three plain tips from the facts, or how to look after it.", ask: "visit" },
      { key: "p3", delayDays: 10, job: "Ask for a review in one neutral line to everyone, never only the happy ones, and offer nothing in return.", ask: "review" },
    ],
  },
  cart: {
    id: "cart", name: "Abandoned cart", trigger: "Someone adds to the cart and does not check out", exit: "They order", fits: "store", needs: ["shipping and returns terms"],
    emails: [
      { key: "c1", delayDays: 0.04, job: "A light nudge about the thing they left, an hour later. Say it is saved. Add the shipping and returns terms from the facts if you have them.", ask: "buy" },
      { key: "c2", delayDays: 1, job: "Answer the usual doubt about this kind of product from the facts. No pressure, no fake scarcity.", ask: "buy" },
      { key: "c3", delayDays: 3, job: "A last short note. Only mention a discount if the owner gave one in the facts.", ask: "buy", ps: true },
    ],
  },
  browse: {
    id: "browse", name: "Browse abandonment", trigger: "Someone views a product or service page twice and leaves", exit: "They buy or book", fits: "store",
    emails: [
      { key: "b1", delayDays: 0.1, job: "Remind them of what they looked at and help them choose: what it is good for, from the facts.", ask: "visit" },
      { key: "b2", delayDays: 2, job: "Show what customers like about it, as a theme, and link back.", ask: "visit" },
    ],
  },
  winback: {
    id: "winback", name: "Win-back", trigger: "A customer has not bought or booked in 60 to 90 days", exit: "They return or ask to stop", fits: "any",
    emails: [
      { key: "wb1", delayDays: 0, job: "Something real that changed since they were last here: a new service, a date coming up or a new page. Say it plainly.", ask: "visit" },
      { key: "wb2", delayDays: 7, job: "Ask one honest question: what would have made them come back? Make replying easy.", ask: "reply" },
      { key: "wb3", delayDays: 14, job: "A short goodbye that leaves the door open and tells them they can unsubscribe with one click.", ask: "none" },
    ],
  },
  reengage: {
    id: "reengage", name: "Re-engagement", trigger: "A subscriber has not opened for 90 days", exit: "They open or click, or you remove them", fits: "any",
    emails: [
      { key: "r1", delayDays: 0, job: "Ask if they still want to hear from the business, and what they would like more of. One click to stay.", ask: "visit" },
      { key: "r2", delayDays: 7, job: "A last note: tell them you will stop emailing unless they click. Then stop. Cleaning the list protects the emails to everyone else.", ask: "visit" },
    ],
  },
  survey: {
    id: "survey", name: "Customer survey", trigger: "7 to 14 days after a purchase or job", exit: "They answer", fits: "any",
    emails: [
      { key: "s1", delayDays: 0, job: "Ask one question: how likely are you to recommend the business, 0 to 10, and why. One link to the owner's own form.", ask: "survey" },
    ],
  },
  appointment: {
    id: "appointment", name: "Appointment reminders", trigger: "A booking is made", exit: "The appointment happens", fits: "service", needs: ["what to bring or prepare", "cancellation terms"],
    emails: [
      { key: "a1", delayDays: 0, job: "Confirm the booking in words and what to bring or prepare, from the facts only.", ask: "none" },
      { key: "a2", delayDays: -1, job: "A reminder the day before with the address and how to change the time.", ask: "none" },
    ],
  },
}

export const flowList = (kind?: "store" | "service") => Object.values(FLOWS).filter((f) => !kind || f.fits === "any" || f.fits === kind)

/** Which flows to offer first for a business, in the order that earns the most for the least work. */
export function recommendFlows(o: { hasStore: boolean; hasList: boolean; takesBookings: boolean }): FlowId[] {
  const out: FlowId[] = ["welcome"]
  if (o.hasStore) out.push("cart", "post_purchase", "browse")
  else out.push("nurture", "post_purchase")
  if (o.takesBookings) out.push("appointment")
  if (o.hasList) out.push("winback", "reengage")
  out.push("survey")
  return out.filter((x, i, a) => a.indexOf(x) === i)
}

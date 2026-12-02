// The Monday note for a week where nothing went out (owner, 2026-12-01: "Nothing else went out this
// week… I will aim to get content moving again next week" is discouraging). A quiet week is never
// left as a dead end: the note says WHY nothing went out and gives the ONE action that moves it
// (docs/voice-guide.md: momentum, next step). Written in code from real counts, never by a model.
// Pure and client-safe. Server facts: lib/agent/weekly-note-data.ts. Tests: scripts/test-weekly-note.ts
export type QuietFacts = {
  /** Everything that went out this week (posts, replies, emails handed off, ad changes). */
  out: number
  /** An AI check ran this week, and which AIs named the business in it. */
  checked: boolean
  named: string[]
  /** Finished work waiting for the owner's OK. */
  posts: number
  pages: number
  /** Work the owner already approved that a missing connection holds back, and what to connect ("your website"). */
  held: number
  heldThing: string | null
  /** Can I publish to their website / post to an account or the Google listing? */
  site: boolean
  posting: boolean
}

const n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`)

/** True when the week had nothing go out: the note is written here, not by the model. */
export const isQuietWeek = (f: Pick<QuietFacts, "out">) => f.out <= 0

/** The why + the one action. Always a next step, never "nothing happened". */
export function quietAction(f: QuietFacts): string {
  if (f.held > 0 && f.heldThing) {
    return f.held === 1
      ? `1 item is approved and ready to go. Connect ${f.heldThing} and it goes out this week.`
      : `${f.held} items are approved and ready to go. Connect ${f.heldThing} and they go out this week.`
  }
  if (f.pages > 0 && !f.site) {
    return f.pages === 1 ? "Connect your website and I’ll publish the page I’ve written." : `Connect your website and I’ll publish the ${f.pages} pages I’ve written.`
  }
  if (f.posts > 0) {
    const ready = `${n(f.posts, "post is", "posts are")} written and ready for your OK.`
    const it = f.posts === 1 ? "it" : "them"
    if (f.posting) return `${ready} Approve ${it} and ${f.posts === 1 ? "it goes" : "they go"} out this week.`
    return `${ready} Approve ${it}, then we’ll connect your accounts so ${f.posts === 1 ? "it goes" : "they go"} out this week.`
  }
  if (f.pages > 0) {
    return `${n(f.pages, "page is", "pages are")} written and ready for your OK. Approve ${f.pages === 1 ? "it and it goes" : "them and they go"} live this week.`
  }
  return "Your next week of content starts with one tap. Tap “Run my marketing for this week” and I’ll plan and write it for your OK."
}

/** The quiet email's subject after the business name: the same one next step as quietAction, short.
 *  Replaced "a quiet week, nothing needs you" (owner, 2026-12-02): never a dead end in the inbox either. */
export function quietSubjectLine(f: QuietFacts): string {
  if (f.held > 0 && f.heldThing) return `${f.held === 1 ? "1 approved item goes" : `${f.held} approved items go`} out once you connect ${f.heldThing}`
  if (f.pages > 0 && !f.site) return f.pages === 1 ? "your new page is ready to publish" : `${f.pages} new pages are ready to publish`
  if (f.posts > 0) return `${n(f.posts, "post is", "posts are")} ready for your OK`
  if (f.pages > 0) return `${n(f.pages, "page is", "pages are")} ready for your OK`
  return "your next week of content is one tap away"
}

/** The whole note: what I checked (only when I did), then the why and the one action. */
export function quietWeekNote(f: QuietFacts): string {
  const checked = f.checked
    ? f.named.length
      ? `I asked the four AIs about you this week, and ${list(f.named)} named you. `
      : "I asked the four AIs about you this week. "
    : ""
  return `${checked}${quietAction(f)}`
}

/** Older stored notes written before this rule (shown on Monday reports): recognised so the newest one can be replaced. */
export const isDiscouragingNote = (text: string) => /nothing (else )?(went out|was published|changed)|no posts, replies|get content moving|quiet week|(did not|didn['’]t) publish any/i.test(text)

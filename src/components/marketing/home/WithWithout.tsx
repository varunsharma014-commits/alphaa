// "With Agent Winnie / Without Agent Winnie" (homepage, 2026-11-26). Two columns of plain, true contrasts
// (no stats) and one illustration each, in public/art/*.svg: flat line style that inherits the site's own
// colour tokens through <use>. Kept out of the HTML so the page stays light enough for Gemini to read. No stock, web or AI-made images.
// Server component: every word is crawlable.
import "./with-without.css"

const WITHOUT = [
  "Sunday nights writing posts",
  "No idea if ChatGPT knows you exist",
  "Google listing untouched for months",
  "Reviews waiting weeks for a reply",
  "Past customers never hear from you again",
  "Paying for marketing and hoping it works",
]

const WITH = [
  "Posts ready every week, in your voice",
  "A weekly check of what 4 AIs say about you",
  "Fresh Google posts, written for you",
  "Every review answered in your voice",
  "Past customers get a note that brings them back",
  "A plain-English briefing of what’s working",
]

export function WithWithout() {
  return (
    <div className="ww">
      <section className="ww-col ww-col--without" aria-labelledby="ww-without">
        <div className="ww-art"><BuriedFounder /></div>
        <h3 id="ww-without" className="ww-title"><span className="ww-dot" aria-hidden="true" />Without Agent Winnie</h3>
        <ul className="ww-list">
          {WITHOUT.map((t) => <li key={t}><span className="ww-ic ww-ic--x" aria-hidden="true" />{t}</li>)}
        </ul>
      </section>
      <section className="ww-col ww-col--with" aria-labelledby="ww-with">
        <div className="ww-art"><RelaxedOwner /></div>
        <h3 id="ww-with" className="ww-title"><span className="ww-dot" aria-hidden="true" />With Agent Winnie</h3>
        <ul className="ww-list">
          {WITH.map((t) => <li key={t}><span className="ww-ic ww-ic--ok" aria-hidden="true" />{t}</li>)}
        </ul>
      </section>
    </div>
  )
}

/** A founder at a desk behind a laptop full of tabs, hands on head, papers piling up, badges everywhere. */
function BuriedFounder() {
  return (
    <svg viewBox="0 0 320 220" role="img" aria-labelledby="ww-a1" className="ww-svg">
      <title id="ww-a1">Illustration: a stressed business owner at a desk, hands on their head, behind a laptop full of open tabs, with stacks of paper, coffee cups and notification badges piling up late at night.</title>
      <use href="/art/without.svg#a" />
    </svg>
  )
}

/** The same owner, leaning back with a coffee, laptop closed, a "done" card floating by. */
function RelaxedOwner() {
  return (
    <svg viewBox="0 0 320 220" role="img" aria-labelledby="ww-a2" className="ww-svg">
      <title id="ww-a2">Illustration: a relaxed, smiling business owner leaning back in a chair with hands behind their head, laptop closed, a coffee and a plant nearby, while a card shows this week’s marketing is done.</title>
      <use href="/art/with.svg#a" />
    </svg>
  )
}

// Off-site entity to-dos for the owner (AEO tree "Entity & off-site"). These need the owner's own
// accounts or identity, so Winnie cannot do them; it lists them in plain words, once, with what to
// have ready. Pure: pick by business type and what is already known. Facts-only, no promises.
export type EntityTodo = { id: string; title: string; why: string; how: string; when: (b: BizFacts) => boolean }
export type BizFacts = { local: boolean; hasGbp: boolean; hasReviews: boolean; hasCompanyRecord?: boolean; b2b?: boolean; notable?: boolean }

const TODOS: EntityTodo[] = [
  { id: "gbp", title: "Claim your Google Business Profile", why: "AI answers about local businesses lean on it for your address, hours and reviews.", how: "Search your business name on Google Maps, choose “Own this business” and verify by the code Google sends.", when: (b) => b.local && !b.hasGbp },
  { id: "bing_places", title: "Claim your Bing Places listing", why: "ChatGPT’s search draws on Bing, so a correct Bing listing feeds it.", how: "Sign in at Bing Places and import from Google Business Profile, then verify.", when: (b) => b.local },
  { id: "review_sites", title: "Claim your profile on the review sites in your field", why: "AI assistants quote review sites when they name a business.", how: "Search your name on the sites your customers use, claim each profile and match your name, address and phone to your website.", when: (b) => b.hasReviews || b.local },
  { id: "crunchbase", title: "Claim your Crunchbase profile", why: "Assistants use it to confirm a company is real and what it does.", how: "Search your company, click “Claim”, and keep the one-line description the same as on your website.", when: (b) => !!b.b2b },
  { id: "wikidata", title: "Check whether you qualify for a Wikidata entry", why: "It is where assistants look up who a business is, but it only accepts businesses with independent coverage.", how: "Read Wikidata’s notability page. If you qualify, add yourself with at least two independent sources. If not, skip it.", when: (b) => !!b.notable },
  { id: "press", title: "Get one independent mention", why: "A local paper, trade site or podcast that names you gives assistants a source other than your own site.", how: "Pick one outlet your customers read and send them a short, factual note about something new at your business.", when: () => true },
  { id: "same_name", title: "Use the same name, address and phone everywhere", why: "Mismatches make assistants unsure it is one business.", how: "Compare your website, Google profile and social bios. I flag the differences once I can see them.", when: () => true },
]

/** The to-dos that fit this business, in order, at most `max`. Already-done ids are left out. */
export function entityTodos(b: BizFacts, done: string[] = [], max = 5): Omit<EntityTodo, "when">[] {
  return TODOS.filter((t) => !done.includes(t.id) && t.when(b)).slice(0, max).map(({ when: _w, ...t }) => t)
}

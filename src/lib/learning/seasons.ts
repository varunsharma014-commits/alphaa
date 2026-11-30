// Seasonality: a holiday + busy-season calendar for the US and Canada, fed to the week planner
// and the ideas as DATED FACTS ("Small Business Saturday is Saturday, November 28, 2026") two to
// three weeks ahead, so a seasonal piece is planned before the date, not after. Static data and
// date maths only (pure, no AI, no network). The owner's own key dates (Settings → What I know
// about your business) join the same list.
import type { KeyDate } from "./facts-rules"

export type SeasonCountry = "us" | "ca"
type Rule =
  | { on: [month: number, day: number] }
  /** The nth weekday of a month (n = -1: the last one). weekday 0 = Sunday. */
  | { nth: [n: number, weekday: number, month: number] }
  /** Days after another moment in this list (Black Friday = US Thanksgiving + 1). */
  | { after: [id: string, days: number] }
  /** The Monday before a date (Victoria Day = the Monday before May 25). */
  | { mondayBefore: [month: number, day: number] }
  | { easter: number }

type Moment = {
  id: string
  name: string
  countries: SeasonCountry[]
  rule: Rule
  /** public = a public holiday (many businesses close or change hours); retail = a shopping moment; other = a date people plan around. */
  kind: "public" | "retail" | "other"
  /** Which businesses it matters to. Unset = every business. */
  fits?: RegExp
}

const BOTH: SeasonCountry[] = ["us", "ca"]
const GIFT = /florist|flower|gift|jewel|bakery|cake|chocolate|restaurant|cafe|bistro|spa|salon|boutique|retail|shop|store|ecommerce|e-commerce|photograph/i
const SHOP = /retail|shop|store|boutique|ecommerce|e-commerce|online|gift|jewel|furniture|appliance|electronics|clothing|apparel|bakery|salon|spa|gym|fitness|restaurant|cafe/i

/** Public holidays and retail moments. Dates are computed per year, never typed in. */
export const MOMENTS: Moment[] = [
  { id: "new-year", name: "New Year's Day", countries: BOTH, rule: { on: [1, 1] }, kind: "public" },
  { id: "mlk", name: "Martin Luther King Jr. Day", countries: ["us"], rule: { nth: [3, 1, 1] }, kind: "public" },
  { id: "super-bowl", name: "Super Bowl Sunday", countries: ["us"], rule: { nth: [2, 0, 2] }, kind: "other", fits: /restaurant|pizza|bar|pub|catering|grocery|brewery|wings|deli|liquor/i },
  { id: "valentines", name: "Valentine's Day", countries: BOTH, rule: { on: [2, 14] }, kind: "retail", fits: GIFT },
  { id: "family-day", name: "Family Day (most provinces)", countries: ["ca"], rule: { nth: [3, 1, 2] }, kind: "public" },
  { id: "presidents", name: "Presidents' Day", countries: ["us"], rule: { nth: [3, 1, 2] }, kind: "public" },
  { id: "dst-start", name: "Daylight saving time starts (clocks go forward)", countries: BOTH, rule: { nth: [2, 0, 3] }, kind: "other", fits: /hvac|heating|electric|fire|alarm|security|sleep|mattress/i },
  { id: "st-patricks", name: "St. Patrick's Day", countries: BOTH, rule: { on: [3, 17] }, kind: "other", fits: /restaurant|bar|pub|brewery|bakery|catering/i },
  { id: "good-friday", name: "Good Friday", countries: ["ca"], rule: { easter: -2 }, kind: "public" },
  { id: "easter", name: "Easter Sunday", countries: BOTH, rule: { easter: 0 }, kind: "other", fits: /restaurant|bakery|chocolate|florist|flower|gift|church|catering|grocery|candy/i },
  { id: "tax-us", name: "the US federal tax filing deadline", countries: ["us"], rule: { on: [4, 15] }, kind: "other", fits: /account|tax|bookkeep|cpa|financial|payroll/i },
  { id: "tax-ca", name: "the Canadian personal tax filing deadline", countries: ["ca"], rule: { on: [4, 30] }, kind: "other", fits: /account|tax|bookkeep|cpa|financial|payroll/i },
  { id: "earth-day", name: "Earth Day", countries: BOTH, rule: { on: [4, 22] }, kind: "other", fits: /solar|landscap|garden|recycl|clean|energy|nursery|eco|organic/i },
  { id: "mothers-day", name: "Mother's Day", countries: BOTH, rule: { nth: [2, 0, 5] }, kind: "retail", fits: GIFT },
  { id: "victoria-day", name: "Victoria Day", countries: ["ca"], rule: { mondayBefore: [5, 25] }, kind: "public" },
  { id: "memorial-day", name: "Memorial Day", countries: ["us"], rule: { nth: [-1, 1, 5] }, kind: "public" },
  { id: "fathers-day", name: "Father's Day", countries: BOTH, rule: { nth: [3, 0, 6] }, kind: "retail", fits: GIFT },
  { id: "juneteenth", name: "Juneteenth", countries: ["us"], rule: { on: [6, 19] }, kind: "public" },
  { id: "canada-day", name: "Canada Day", countries: ["ca"], rule: { on: [7, 1] }, kind: "public" },
  { id: "july-4", name: "Independence Day", countries: ["us"], rule: { on: [7, 4] }, kind: "public" },
  { id: "civic-holiday", name: "the August civic holiday (most provinces)", countries: ["ca"], rule: { nth: [1, 1, 8] }, kind: "public" },
  { id: "labor-day", name: "Labor Day", countries: ["us"], rule: { nth: [1, 1, 9] }, kind: "public" },
  { id: "labour-day", name: "Labour Day", countries: ["ca"], rule: { nth: [1, 1, 9] }, kind: "public" },
  { id: "truth-reconciliation", name: "the National Day for Truth and Reconciliation", countries: ["ca"], rule: { on: [9, 30] }, kind: "public" },
  { id: "thanksgiving-ca", name: "Thanksgiving", countries: ["ca"], rule: { nth: [2, 1, 10] }, kind: "public" },
  { id: "columbus", name: "Columbus Day / Indigenous Peoples' Day", countries: ["us"], rule: { nth: [2, 1, 10] }, kind: "public" },
  { id: "halloween", name: "Halloween", countries: BOTH, rule: { on: [10, 31] }, kind: "other", fits: /dent|candy|costume|party|bakery|restaurant|bar|retail|shop|store|photograph|event|pumpkin|farm/i },
  { id: "dst-end", name: "Daylight saving time ends (clocks go back)", countries: BOTH, rule: { nth: [1, 0, 11] }, kind: "other", fits: /hvac|heating|electric|fire|alarm|security|sleep|mattress/i },
  { id: "veterans-day", name: "Veterans Day", countries: ["us"], rule: { on: [11, 11] }, kind: "public" },
  { id: "remembrance-day", name: "Remembrance Day", countries: ["ca"], rule: { on: [11, 11] }, kind: "public" },
  { id: "thanksgiving-us", name: "Thanksgiving", countries: ["us"], rule: { nth: [4, 4, 11] }, kind: "public" },
  { id: "black-friday", name: "Black Friday", countries: BOTH, rule: { after: ["thanksgiving-us", 1] }, kind: "retail", fits: SHOP },
  { id: "small-business-saturday", name: "Small Business Saturday", countries: BOTH, rule: { after: ["thanksgiving-us", 2] }, kind: "retail" },
  { id: "cyber-monday", name: "Cyber Monday", countries: BOTH, rule: { after: ["thanksgiving-us", 4] }, kind: "retail", fits: SHOP },
  { id: "giving-tuesday", name: "Giving Tuesday", countries: BOTH, rule: { after: ["thanksgiving-us", 5] }, kind: "other", fits: /nonprofit|non-profit|charity|foundation|church|community/i },
  { id: "christmas", name: "Christmas Day", countries: BOTH, rule: { on: [12, 25] }, kind: "public" },
  { id: "boxing-day", name: "Boxing Day", countries: ["ca"], rule: { on: [12, 26] }, kind: "retail" },
  { id: "new-years-eve", name: "New Year's Eve", countries: BOTH, rule: { on: [12, 31] }, kind: "other", fits: /restaurant|bar|pub|event|catering|venue|hotel|salon|limo|taxi/i },
]

type Season = {
  id: string
  /** Business types it applies to (matched on the profile's business type). */
  fits: RegExp
  name: string
  /** Typical start and end (month, day). A window that ends before it starts wraps over New Year. */
  from: [number, number]
  to: [number, number]
  countries?: SeasonCountry[]
  /** What customers do in it, as a general pattern (never a number or a promise). */
  note: string
}

/** Busy seasons by business type. General patterns, worded as "usually" on purpose. */
export const SEASONS: Season[] = [
  { id: "hvac-cooling", fits: /hvac|air condition|cooling|heating|furnace|heat pump/i, name: "air conditioning season", from: [5, 15], to: [8, 31], note: "People book AC tune-ups and repairs before and during the first hot weeks." },
  { id: "hvac-heating", fits: /hvac|air condition|cooling|heating|furnace|heat pump/i, name: "heating season", from: [9, 15], to: [12, 15], note: "People book furnace checks before the first cold nights." },
  { id: "tax-us", fits: /account|tax|bookkeep|cpa/i, name: "tax season", from: [1, 20], to: [4, 15], countries: ["us"], note: "People look for help with their return before the April filing deadline." },
  { id: "tax-ca", fits: /account|tax|bookkeep|cpa/i, name: "tax season", from: [2, 15], to: [4, 30], countries: ["ca"], note: "People look for help with their return before the April 30 filing deadline." },
  { id: "back-to-school", fits: /tutor|school|daycare|child|pediatric|paediatric|dent|orthodont|optom|eye|uniform|stationery|kids|music lesson|dance|martial|learning/i, name: "back to school", from: [8, 10], to: [9, 10], note: "Families book checkups, lessons and supplies before school starts." },
  { id: "wedding", fits: /wedding|bridal|florist|flower|photograph|videograph|venue|catering|cake|bakery|dj|event plan|limo|jewel|tuxedo|makeup|salon/i, name: "wedding season", from: [5, 1], to: [10, 15], note: "Weddings are most common in these months, and couples usually book well ahead." },
  { id: "engagement", fits: /wedding|bridal|jewel|photograph|venue|event plan/i, name: "engagement season", from: [11, 25], to: [2, 14], note: "Many proposals happen between late November and Valentine's Day, and planning starts right after." },
  { id: "lawn-spring", fits: /landscap|lawn|garden|tree|nursery|yard|irrigation|sprinkler/i, name: "spring cleanup season", from: [3, 20], to: [5, 31], note: "People book cleanups, seeding and planting as the ground thaws." },
  { id: "lawn-fall", fits: /landscap|lawn|garden|tree|yard|irrigation|sprinkler|gutter/i, name: "fall cleanup season", from: [9, 20], to: [11, 20], note: "People book leaf cleanup, aeration and winter prep." },
  { id: "snow", fits: /snow|plow|plough|landscap|property maint/i, name: "snow season", from: [11, 15], to: [3, 15], note: "People sign snow clearing contracts before the first snowfall." },
  { id: "roof-spring", fits: /roof|gutter|siding|exterior/i, name: "spring roof inspection season", from: [4, 1], to: [6, 15], note: "People check for winter damage once the snow and ice are gone." },
  { id: "roof-fall", fits: /roof|gutter|siding|exterior/i, name: "pre-winter roof season", from: [9, 1], to: [11, 10], note: "People fix roofs and gutters before winter weather." },
  { id: "pest", fits: /pest|exterminat|termite|mosquito|wildlife/i, name: "pest season", from: [4, 15], to: [9, 15], note: "Ants, wasps and mosquitoes are most active in the warm months." },
  { id: "pest-rodent", fits: /pest|exterminat|wildlife/i, name: "rodent season", from: [10, 1], to: [12, 31], note: "Mice and rats move indoors as it gets cold." },
  { id: "plumb-winter", fits: /plumb|drain|water heater/i, name: "frozen pipe season", from: [12, 1], to: [2, 28], note: "Frozen and burst pipes are most common in the coldest weeks." },
  { id: "dental-benefits", fits: /dent|orthodont|optom|eye care|physio|chiro|massage/i, name: "year-end benefits season", from: [11, 1], to: [12, 31], note: "Many insurance plans reset on January 1, so people use what's left of their benefits." },
  { id: "gym-new-year", fits: /gym|fitness|yoga|pilates|personal train|nutrition|weight loss|crossfit|martial/i, name: "New Year's resolution season", from: [12, 26], to: [2, 10], note: "People start fitness and health goals in January." },
  { id: "real-estate-spring", fits: /real estate|realtor|realty|mortgage|home stag|home inspect|moving|mover/i, name: "the spring housing market", from: [3, 1], to: [6, 30], note: "Listings and sales usually pick up in spring." },
  { id: "moving", fits: /moving|mover|storage|junk removal/i, name: "peak moving season", from: [5, 15], to: [9, 15], note: "Moves are most common between late spring and early fall." },
  { id: "holiday-shopping", fits: SHOP, name: "the holiday shopping season", from: [11, 1], to: [12, 24], note: "People buy gifts and book holiday services in these weeks." },
  { id: "pool-open", fits: /pool|hot tub|spa install/i, name: "pool opening season", from: [4, 15], to: [6, 15], note: "People open and service pools before summer." },
  { id: "pool-close", fits: /pool|hot tub/i, name: "pool closing season", from: [9, 1], to: [10, 15], note: "People close and winterize pools after Labour Day." },
  { id: "spring-clean", fits: /clean|maid|carpet|window|pressure wash|junk|organiz/i, name: "spring cleaning season", from: [3, 15], to: [5, 15], note: "People book deep cleans as the weather warms up." },
  { id: "auto-winter", fits: /auto|tire|mechanic|car repair|garage|collision|detailing/i, name: "winter tire season", from: [10, 10], to: [12, 5], countries: ["ca"], note: "Drivers switch to winter tires before the first snow." },
  { id: "auto-summer", fits: /auto|tire|mechanic|car repair|garage|detailing|rv/i, name: "road trip season", from: [5, 15], to: [8, 15], note: "Drivers book checks before summer trips." },
  { id: "travel-summer", fits: /travel|hotel|resort|tour|camp|rv|marina|boat|rental/i, name: "summer travel season", from: [5, 20], to: [9, 5], note: "Summer trips are usually booked in spring and early summer." },
  { id: "allergy", fits: /allerg|duct clean|air quality|hvac/i, name: "spring allergy season", from: [3, 15], to: [6, 15], note: "Pollen is highest in spring, and people look for cleaner air at home." },
]

// ── Date maths (UTC, date only) ────────────────────────────────────────────────────────────────

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d))
const DAY = 86_400_000
function nthWeekday(y: number, n: number, weekday: number, month: number): Date {
  if (n > 0) {
    const first = utc(y, month, 1)
    return utc(y, month, 1 + ((weekday - first.getUTCDay() + 7) % 7) + (n - 1) * 7)
  }
  const last = utc(y, month + 1, 0)
  return utc(y, month, last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7))
}
/** Easter Sunday (Gregorian, Anonymous algorithm). */
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return utc(y, month, day)
}
/** The date of a moment in a given year. */
export function momentDate(id: string, year: number): Date | null {
  const m = MOMENTS.find((x) => x.id === id)
  if (!m) return null
  const r = m.rule
  if ("on" in r) return utc(year, r.on[0], r.on[1])
  if ("nth" in r) return nthWeekday(year, r.nth[0], r.nth[1], r.nth[2])
  if ("easter" in r) return new Date(easter(year).getTime() + r.easter * DAY)
  if ("mondayBefore" in r) { const d = utc(year, r.mondayBefore[0], r.mondayBefore[1]); return new Date(d.getTime() - (((d.getUTCDay() + 6) % 7) || 7) * DAY) }
  const base = momentDate(r.after[0], year)
  return base ? new Date(base.getTime() + r.after[1] * DAY) : null
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
export const longDate = (d: Date) => `${WEEKDAY[d.getUTCDay()]}, ${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
const shortDate = (m: number, d: number) => `${MONTH[m - 1]} ${d}`
const startOfDay = (d: Date) => utc(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`)

export type SeasonFact = { key: string; text: string; /** Days until the date (0 for a season already running). */ days: number; kind: "date" | "season" | "owner"; name: string; when: string }
export type SeasonInput = { country: SeasonCountry | string | null; businessType: string | null; now?: Date; ownerDates?: KeyDate[]; /** Plan this many days ahead at most (default 21 = "two to three weeks"). */ lead?: number; max?: number }

const countryOf = (c: SeasonInput["country"]): SeasonCountry | null => (c === "ca" || c === "us" ? c : null)

/**
 * What's coming up for this business, soonest first: the owner's own dates, public holidays and
 * retail moments in their country within the lead time, and their business type's busy seasons
 * that start within the lead time or started in the last 3 weeks. Countries other than the US and
 * Canada get the owner's dates only (no calendar for them yet).
 */
export function upcomingSeasons(input: SeasonInput): SeasonFact[] {
  const today = startOfDay(input.now ?? new Date())
  const lead = input.lead ?? 21
  const country = countryOf(input.country)
  const type = input.businessType ?? ""
  const out: SeasonFact[] = []
  const until = (d: Date) => Math.round((d.getTime() - today.getTime()) / DAY)
  const y = today.getUTCFullYear()

  for (const d of input.ownerDates ?? []) {
    for (const yr of d.year ? [d.year] : [y, y + 1]) {
      const date = utc(yr, d.month, d.day)
      const n = until(date)
      if (n >= 0 && n <= lead) out.push({ key: `season:own:${d.id}`, text: `${d.label} is ${longDate(date)} (${inDays(n)}). The owner told me this date matters to the business.`, days: n, kind: "owner", name: d.label, when: longDate(date) })
    }
  }
  if (country) {
    for (const m of MOMENTS) {
      if (!m.countries.includes(country)) continue
      if (m.fits && !m.fits.test(type)) continue
      for (const yr of [y, y + 1]) {
        const date = momentDate(m.id, yr)
        if (!date) continue
        const n = until(date)
        // Too close to plan anything (under 2 days) or too far out.
        if (n < 2 || n > lead) continue
        const what = m.kind === "public" ? " It is a public holiday, so opening hours may change." : m.kind === "retail" ? " It is a shopping day many customers plan around." : ""
        out.push({ key: `season:date:${m.id}`, text: `${m.name} is ${longDate(date)} (${inDays(n)}).${what}`, days: n, kind: "date", name: m.name, when: longDate(date) })
      }
    }
    for (const s of SEASONS) {
      if (!type || !s.fits.test(type)) continue
      if (s.countries && !s.countries.includes(country)) continue
      for (const yr of [y - 1, y, y + 1]) {
        const start = utc(yr, s.from[0], s.from[1])
        const wraps = s.to[0] < s.from[0] || (s.to[0] === s.from[0] && s.to[1] < s.from[1])
        const end = utc(wraps ? yr + 1 : yr, s.to[0], s.to[1])
        const n = until(start)
        if (n > 0 && n <= lead) out.push({ key: `season:busy:${s.id}`, text: `For a business like this, ${s.name} usually starts around ${shortDate(s.from[0], s.from[1])} (${inDays(n)}) and runs to about ${shortDate(s.to[0], s.to[1])}. ${s.note}`, days: n, kind: "season", name: s.name, when: `from about ${shortDate(s.from[0], s.from[1])}` })
        else if (n <= 0 && n >= -21 && until(end) > 7) out.push({ key: `season:busy:${s.id}`, text: `For a business like this, ${s.name} is usually under way now (about ${shortDate(s.from[0], s.from[1])} to ${shortDate(s.to[0], s.to[1])}). ${s.note}`, days: 0, kind: "season", name: s.name, when: `until about ${shortDate(s.to[0], s.to[1])}` })
      }
    }
  }
  const seen = new Set<string>()
  const rank = { owner: 0, date: 1, season: 2 } as const
  return out
    .sort((a, b) => rank[a.kind] - rank[b.kind] || a.days - b.days)
    .filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)))
    .slice(0, input.max ?? 6)
}

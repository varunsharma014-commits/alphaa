// Drawn objects for the text card (lib/social-card.ts), so the picture shows the point instead of
// repeating it. Plain shapes we draw ourselves: no stock, no AI-made pictures, no people, no
// letters, no logos. Pure (no server imports), so tests can load it.

/** What the writer can ask for. Each one is a thing a reader recognises in a second. */
export const CARD_OBJECTS = [
  "blank_screen", "clock", "calendar", "phone_post", "missed_call", "search", "chat", "review", "map_pin", "envelope",
  "checklist", "chart", "storefront", "house", "tools", "cup", "food", "car", "receipt", "camera", "scissors", "plant", "package", "document",
] as const
export type CardObject = (typeof CARD_OBJECTS)[number]
export const isCardObject = (v: unknown): v is CardObject => typeof v === "string" && (CARD_OBJECTS as readonly string[]).includes(v)

/** Words that name the thing. First match wins, so the concrete ones come before the general ones. */
const WORDS: [CardObject, RegExp][] = [
  ["blank_screen", /\b(blank (screen|page)|empty (page|screen)|writer.?s block|nothing to post|what to post|laptop)\b/i],
  ["missed_call", /\b(missed calls?|voicemails?|phone (calls?|rings?|ringing)|call(s|ed|ing)? (back|you|us)|unanswered)\b/i],
  ["review", /\b(reviews?|ratings?|testimonials?|stars?)\b/i],
  ["scissors", /\b(hair|haircuts?|salons?|barbers?|stylists?|trims?)\b/i],
  ["car", /\b(cars?|autos?|vehicles?|tires?|tyres?|brakes?|mechanics?|driv(e|ing)|oil change)\b/i],
  ["cup", /\b(coffees?|caf(e|é)s?|teas?|espresso|lattes?|cups?|mugs?)\b/i],
  ["food", /\b(food|menus?|restaurants?|dinners?|lunch|meals?|kitchen table|recipes?|pizza|baker(y|ies)|cater(ing|er)s?)\b/i],
  ["plant", /\b(gardens?|lawns?|landscap\w+|plants?|flowers?|florists?|trees?)\b/i],
  ["house", /\b(homes?|houses?|roof(s|ing|ers?)?|real estate|mortgages?|kitchens?|bathrooms?|basements?|renovat\w+)\b/i],
  ["tools", /\b(plumb\w+|repairs?|fix(es|ing)?|leaks?|tools?|hvac|furnaces?|electrician\w*|contractors?|handyman|installs?|maintenance)\b/i],
  ["package", /\b(deliver(y|ies|ed)|shipping|orders?|packages?|parcels?|unbox\w*)\b/i],
  ["camera", /\b(photos?|pictures?|cameras?|videos?|reels?)\b/i],
  ["receipt", /\b(pric(e|es|ing)|costs?|quotes?|invoices?|bills?|budgets?|fees?|tax(es)?|refunds?)\b/i],
  ["envelope", /\b(emails?|inbox(es)?|newsletters?|subject lines?)\b/i],
  ["map_pin", /\b(near (me|you)|google maps?|directions|neighbou?rhoods?|locations?|map)\b/i],
  ["search", /\b(google|search(es|ed|ing)?|seo|ranks?|rankings?|keywords?|found online|show up)\b/i],
  ["chat", /\b(chatgpt|ai (answers?|search|assistants?)|dms?|repl(y|ies)|questions?|asks?|asking|answers?|chat)\b/i],
  ["phone_post", /\b(posts?|posting|social|instagram|facebook|linkedin|feeds?|captions?|scroll\w*|schedulers?)\b/i],
  ["checklist", /\b(checklists?|steps?|to.?dos?|mistakes?|signs|tips?|ways|things)\b/i],
  ["calendar", /\b(calendars?|book(ings?|ed)?|appointments?|schedules?|weeks?|months?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|weekends?|holidays?)\b/i],
  ["clock", /\b(\d{1,2} ?(am|pm)|hours?|minutes?|late|midnight|evenings?|time|wait(ing|s)?|deadlines?)\b/i],
  ["chart", /\b(results?|numbers?|reports?|growth|sales|traffic|clicks?)\b/i],
  ["storefront", /\b(shops?|stores?|storefronts?|open(ing)?|local business(es)?|walk.?ins?)\b/i],
  ["document", /\b(contracts?|forms?|blogs?|articles?|guides?|plans?|proposals?|paperwork)\b/i],
]

/** The picture for a post: what the writer picked, or the thing the headline (then the rest) names. */
export const pickObject = (picked: unknown, ...texts: (string | null | undefined)[]): CardObject | null => (isCardObject(picked) ? picked : objectFor(...texts))

/** The object that fits these words, looking at the headline before the rest. Null when nothing clearly fits. */
export function objectFor(...texts: (string | null | undefined)[]): CardObject | null {
  for (const t of texts) {
    if (!t?.trim()) continue
    const hit = WORDS.find(([, re]) => re.test(t))
    if (hit) return hit[0]
  }
  return null
}

export type ArtColors = { paper: string; ink: string; soft: string; accent: string; halo: string; haloOpacity: number }
/** Every object is drawn inside this box. */
export const ART = { w: 600, h: 480 }

const r = (x: number, y: number, w: number, h: number, rx: number, fill: string, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`
const c = (x: number, y: number, rad: number, fill: string, extra = "") => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${extra}/>`
const p = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`
const line = (d: string, stroke: string, w: number) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const star = (x: number, y: number, s: number, fill: string) => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? s * 0.44 : s; return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}` })
  return `<polygon points="${pts.join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="${s * 0.18}" stroke-linejoin="round"/>`
}
const tick = (x: number, y: number, s: number, col: string) => line(`M${x - s} ${y}l${s * 0.7} ${s * 0.7}l${s * 1.3} ${-s * 1.4}`, col, s * 0.42)
/** A clock face; the hands sit at `hour`:00. */
const face = (x: number, y: number, rad: number, hour: number, k: ArtColors) => {
  const a = (hour / 12) * Math.PI * 2 - Math.PI / 2
  const marks = Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2; return c(x + Math.cos(t) * rad * 0.74, y + Math.sin(t) * rad * 0.74, rad * (i % 3 ? 0.022 : 0.042), k.ink) }).join("")
  return c(x, y, rad, k.ink) + c(x, y, rad * 0.88, k.paper) + marks +
    line(`M${x} ${y}V${y - rad * 0.6}`, k.ink, rad * 0.075) + line(`M${x} ${y}l${Math.cos(a) * rad * 0.42} ${Math.sin(a) * rad * 0.42}`, k.accent, rad * 0.1) + c(x, y, rad * 0.075, k.ink)
}
const phone = (k: ArtColors, inside: string) => r(196, 10, 208, 424, 36, k.ink) + r(208, 22, 184, 400, 26, k.paper) + r(270, 32, 60, 14, 7, k.ink) + inside

const DRAW: Record<CardObject, (k: ArtColors) => string> = {
  // A laptop with nothing written on it, late at night: only the cursor.
  blank_screen: (k) => r(96, 92, 380, 262, 22, k.ink) + r(112, 108, 348, 230, 10, k.paper) + r(142, 146, 7, 48, 3, k.accent) +
    p("M44 372H528L508 408Q504 416 494 416H78Q68 416 64 408Z", k.ink) + r(240, 372, 92, 12, 6, k.soft) + face(490, 98, 84, 11, k),
  clock: (k) => face(300, 232, 196, 11, k) + p("M150 60a62 62 0 0 1 88 -34", "none", `stroke="${k.accent}" stroke-width="22" stroke-linecap="round"`) + p("M450 60a62 62 0 0 0 -88 -34", "none", `stroke="${k.accent}" stroke-width="22" stroke-linecap="round"`),
  calendar: (k) => r(110, 62, 380, 360, 30, k.paper) + p("M110 150V92a30 30 0 0 1 30 -30H460a30 30 0 0 1 30 30V150Z", k.accent) + r(186, 30, 24, 72, 12, k.ink) + r(390, 30, 24, 72, 12, k.ink) +
    [0, 1, 2].map((y) => [0, 1, 2, 3].map((x) => (x === 2 && y === 1 ? "" : r(146 + x * 80, 184 + y * 74, 56, 50, 12, k.soft))).join("")).join("") + r(300, 252, 68, 62, 14, k.ink) + tick(332, 284, 15, k.paper),
  phone_post: (k) => phone(k, c(238, 78, 16, k.accent) + r(264, 66, 84, 10, 5, k.ink) + r(264, 84, 54, 8, 4, k.soft) + r(222, 110, 156, 168, 14, k.soft) + p("M222 250l46 -56 34 38 24 -26 52 58v0a14 14 0 0 1 -14 14H236a14 14 0 0 1 -14 -14Z", k.accent) + c(344, 146, 16, k.paper) +
    r(222, 300, 156, 11, 5, k.ink) + r(222, 322, 112, 11, 5, k.soft) + r(222, 344, 134, 11, 5, k.soft)) + r(398, 92, 128, 92, 30, k.accent) + p("M420 178l-14 34 44 -30Z", k.accent) +
    p("M462 162c-34 -22 -30 -46 -14 -48c8 -1 12 5 14 9c2 -4 6 -10 14 -9c16 2 20 26 -14 48Z", k.paper),
  missed_call: (k) => phone(k, c(300, 150, 52, k.soft) + c(300, 136, 18, k.ink) + p("M266 182a34 26 0 0 1 68 0Z", k.ink) + r(248, 226, 104, 12, 6, k.ink) + r(264, 250, 72, 10, 5, k.soft) + c(252, 346, 32, "#e5484d") + c(348, 346, 32, "#2fa36b") +
    line("M240 334l24 24M264 334l-24 24", k.paper, 9) + line("M334 346l10 11 20 -22", k.paper, 9)) + line("M164 100a90 90 0 0 0 0 110M128 74a140 140 0 0 0 0 162M436 100a90 90 0 0 1 0 110M472 74a140 140 0 0 1 0 162", k.accent, 16),
  search: (k) => r(50, 60, 500, 92, 46, k.paper) + c(104, 102, 19, "none", `stroke="${k.ink}" stroke-width="9"`) + line("M118 117l16 16", k.ink, 10) + r(162, 98, 210, 16, 8, k.ink) + c(502, 106, 28, k.accent) + line("M492 106h20M504 96l10 10 -10 10", k.paper, 7) +
    r(50, 178, 500, 110, 24, k.paper) + r(80, 204, 58, 58, 14, k.accent) + tick(108, 234, 14, k.paper) + r(162, 210, 240, 15, 7, k.ink) + r(162, 242, 320, 12, 6, k.soft) +
    r(50, 308, 500, 110, 24, k.paper, 'opacity="0.6"') + r(80, 334, 58, 58, 14, k.soft) + r(162, 340, 190, 15, 7, k.soft) + r(162, 372, 270, 12, 6, k.soft),
  chat: (k) => r(180, 40, 370, 130, 40, k.accent) + p("M492 160l44 44 -8 -74Z", k.accent) + r(222, 80, 280, 15, 7, k.paper) + r(222, 114, 190, 15, 7, k.paper, 'opacity="0.7"') +
    r(50, 212, 420, 200, 40, k.paper) + p("M108 400l-46 46 6 -80Z", k.paper) + r(94, 256, 310, 15, 7, k.ink) + r(94, 292, 330, 15, 7, k.soft) + r(94, 326, 280, 15, 7, k.soft) + r(94, 360, 170, 15, 7, k.soft),
  review: (k) => r(60, 60, 480, 290, 44, k.paper) + p("M150 336v84l92 -84Z", k.paper) + star(300, 146, 66, k.accent) + r(130, 238, 340, 17, 8, k.ink) + r(130, 276, 270, 17, 8, k.soft),
  map_pin: (k) => p("M60 226l160 -56 160 56 160 -56v210l-160 56 -160 -56 -160 56Z", k.paper) + p("M220 170l160 56v210l-160 -56Z", k.soft) + line("M100 356l70 -40 70 34 90 -70", k.accent, 12) +
    p("M400 24c-62 0 -104 46 -104 102c0 76 104 172 104 172s104 -96 104 -172c0 -56 -42 -102 -104 -102Z", k.accent) + c(400, 126, 40, k.paper),
  envelope: (k) => r(70, 84, 460, 320, 34, k.paper) + p("M84 104L300 270 516 104", "none", `stroke="${k.ink}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"`) + line("M92 384l140 -128M508 384l-140 -128", k.soft, 14) + c(520, 90, 48, k.accent) + tick(518, 92, 19, k.paper),
  checklist: (k) => r(120, 26, 360, 412, 34, k.paper) + r(220, 6, 160, 50, 20, k.ink) +
    [0, 1, 2, 3].map((i) => (i < 3 ? r(158, 96 + i * 82, 50, 50, 14, k.accent) + tick(182, 122 + i * 82, 12, k.paper) : r(161, 99 + i * 82, 44, 44, 12, "none", `stroke="${k.soft}" stroke-width="7"`)) + r(232, 112 + i * 82, i % 2 ? 150 : 204, 17, 8, i < 3 ? k.ink : k.soft)).join(""),
  chart: (k) => r(60, 40, 480, 370, 34, k.paper) + r(110, 262, 66, 90, 12, k.soft) + r(200, 206, 66, 146, 12, k.soft) + r(290, 234, 66, 118, 12, k.soft) + r(380, 130, 66, 222, 12, k.accent) + r(100, 360, 400, 9, 4, k.ink) + r(110, 82, 150, 17, 8, k.ink) + r(110, 114, 96, 13, 6, k.soft),
  storefront: (k) => r(90, 178, 420, 246, 12, k.paper) + r(76, 408, 448, 26, 10, k.ink) + r(132, 236, 200, 128, 12, k.soft) + r(372, 236, 96, 176, 10, k.ink) + c(452, 326, 7, k.accent) +
    [0, 1, 2, 3, 4, 5].map((i) => p(`M${70 + i * 76.7} 60h76.7v104a38.3 38.3 0 0 1 -76.7 0Z`, i % 2 ? k.paper : k.accent)).join("") + r(70, 44, 460, 30, 10, k.ink) + p("M150 336l44 -50 38 34 24 -22 58 66H150Z", k.accent, 'opacity="0.55"'),
  house: (k) => r(130, 196, 340, 226, 10, k.paper) + r(400, 66, 48, 110, 6, k.ink) + p("M76 222L282 48a28 28 0 0 1 36 0L524 222", "none", `stroke="${k.accent}" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"`) + p("M130 214L300 74 470 214Z", k.paper) +
    r(262, 286, 78, 136, 10, k.ink) + c(324, 358, 6, k.accent) + r(166, 244, 68, 68, 10, k.soft) + r(368, 244, 68, 68, 10, k.soft) + r(90, 416, 420, 18, 8, k.ink),
  tools: (k) => `<g transform="rotate(-42 300 230)">${r(270, 130, 60, 300, 26, k.accent)}${p("M300 -6a84 84 0 0 0 -84 84c0 40 26 70 58 80h52c32 -10 58 -40 58 -80a84 84 0 0 0 -50 -76v72l-34 22 -34 -22v-72a84 84 0 0 1 34 -8Z", k.accent)}${c(300, 392, 12, k.paper)}</g>` +
    `<g transform="rotate(42 300 230)">${r(262, 226, 76, 196, 30, k.ink)}${r(284, 242, 9, 150, 4, k.paper, 'opacity="0.35"')}${r(307, 242, 9, 150, 4, k.paper, 'opacity="0.35"')}${r(286, 60, 28, 170, 4, k.paper)}${p("M280 30h40l-6 40h-28Z", k.paper)}</g>`,
  cup: (k) => p("M150 170H430V320a100 100 0 0 1 -100 100H250a100 100 0 0 1 -100 -100Z", k.paper) + p("M430 204h28a58 58 0 0 1 0 116h-32", "none", `stroke="${k.paper}" stroke-width="28"`) + r(150, 170, 280, 34, 6, k.accent) + r(100, 422, 380, 22, 11, k.accent) +
    line("M220 128c-22 -30 22 -46 0 -80M290 128c-22 -30 22 -46 0 -80M360 128c-22 -30 22 -46 0 -80", k.accent, 14),
  food: (k) => c(300, 236, 172, k.paper) + c(300, 236, 122, k.soft) + c(270, 214, 50, k.accent) + c(344, 250, 40, k.ink, 'opacity="0.85"') + p("M242 300c30 -26 74 -22 92 8c-30 24 -72 20 -92 -8Z", k.accent, 'opacity="0.6"') +
    line("M66 60v96M94 60v96M38 60v96M38 156a28 28 0 0 0 56 0M66 184v210", k.accent, 14) + p("M526 56c-34 30 -40 110 -30 176h30Z", k.accent) + line("M526 60V394", k.accent, 14),
  car: (k) => p("M130 214l44 -96a46 46 0 0 1 42 -26H372a46 46 0 0 1 38 20l64 102Z", k.accent) + p("M186 206l28 -62a22 22 0 0 1 20 -12h48v74ZM304 132h60a22 22 0 0 1 18 10l44 64H304Z", k.paper) + p("M60 236a36 36 0 0 1 36 -36H484a62 62 0 0 1 62 62v52a22 22 0 0 1 -22 22H82a22 22 0 0 1 -22 -22Z", k.accent) +
    c(168, 336, 58, k.ink) + c(168, 336, 24, k.paper) + c(432, 336, 58, k.ink) + c(432, 336, 24, k.paper) + r(508, 238, 38, 28, 12, k.paper) + r(256, 230, 40, 11, 5, k.ink) + r(40, 396, 520, 12, 6, k.ink),
  receipt: (k) => p("M160 20H440V430l-35 -28 -35 28 -35 -28 -35 28 -35 -28 -35 28 -35 -28 -35 28Z", k.paper) + r(200, 66, 130, 19, 9, k.ink) + [0, 1, 2].map((i) => r(200, 124 + i * 46, 110 + (i % 2) * 24, 14, 7, k.soft) + r(356, 124 + i * 46, 44, 14, 7, k.ink)).join("") + r(200, 266, 200, 6, 3, k.soft) + r(200, 296, 88, 24, 10, k.ink) + r(316, 290, 84, 36, 12, k.accent),
  camera: (k) => p("M210 92l24 -40a24 24 0 0 1 20 -12h92a24 24 0 0 1 20 12l24 40Z", k.ink) + r(60, 88, 480, 322, 48, k.paper) + r(60, 150, 480, 36, 0, k.accent) + c(300, 254, 116, k.ink) + c(300, 254, 82, k.soft) + c(300, 254, 46, k.accent) + c(272, 226, 16, k.paper) + r(458, 112, 50, 22, 10, k.ink),
  scissors: (k) => `<g transform="rotate(38 300 230)">${r(278, -10, 44, 350, 22, k.paper)}</g><g transform="rotate(-38 300 230)">${r(278, -10, 44, 350, 22, k.soft)}</g>` + c(300, 230, 15, k.ink) +
    c(196, 362, 60, "none", `stroke="${k.accent}" stroke-width="32"`) + c(404, 362, 60, "none", `stroke="${k.accent}" stroke-width="32"`),
  plant: (k) => line("M300 300V120", k.ink, 14) + p("M300 220c-20 -96 -100 -130 -176 -118c4 84 82 140 176 118Z", k.accent) + p("M300 180c10 -100 92 -150 178 -146c4 96 -80 166 -178 146Z", k.accent, 'opacity="0.78"') + r(178, 286, 244, 44, 12, k.ink) + p("M196 330H404L382 426a18 18 0 0 1 -18 14H236a18 18 0 0 1 -18 -14Z", k.paper),
  package: (k) => p("M300 40L500 130 300 220 100 130Z", k.soft) + p("M100 130L300 220V440L100 344Z", k.paper) + p("M500 130L300 220V440L500 344Z", k.accent) + p("M182 93l200 90v84l44 -20v-84L226 73Z", k.ink) + r(132, 300, 74, 13, 6, k.soft, 'transform="rotate(25 132 300)"'),
  document: (k) => p("M140 20H370L470 120V410a26 26 0 0 1 -26 26H166a26 26 0 0 1 -26 -26V46a26 26 0 0 1 26 -26Z", k.paper) + p("M370 20L470 120H396a26 26 0 0 1 -26 -26Z", k.soft) + r(184, 84, 130, 22, 10, k.ink) + r(184, 160, 240, 90, 14, k.accent) + r(184, 280, 240, 15, 7, k.soft) + r(184, 314, 240, 15, 7, k.soft) + r(184, 348, 150, 15, 7, k.soft),
}

/** The object as SVG, fitted inside x, y, w, h (keeps its shape, centred), on a soft round backdrop. */
export function artSvg(o: CardObject, k: ArtColors, box: { x: number; y: number; w: number; h: number }): string {
  const s = Math.min(box.w / ART.w, box.h / ART.h)
  const x = box.x + (box.w - ART.w * s) / 2, y = box.y + (box.h - ART.h * s) / 2
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(4)})">` +
    `<ellipse cx="300" cy="236" rx="296" ry="236" fill="${k.halo}" opacity="${k.haloOpacity}"/>${DRAW[o](k)}</g>`
}

// Landing-page checks on the page HTML Winnie already fetches (lib/site-check.ts): is the next
// step easy to find, easy to do and easy to trust. Pure on the html string. Tests:
// scripts/test-marketing-checks.ts
export type PageIssue = { level: "fix" | "tip"; code: string; text: string }
const strip = (h: string) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
const text = (h: string) => strip(h).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim()
const CTA_RE = /\b(book|call|get (a |your )?(quote|started|estimate)|contact|schedule|request|buy|shop|order|sign up|start|free (quote|estimate|consult))/i

export function checkPage(html: string, o: { mobileCall?: boolean } = {}): PageIssue[] {
  const out: PageIssue[] = []
  const add = (level: PageIssue["level"], code: string, t: string) => out.push({ level, code, text: t })
  const h = html || ""
  const h1s = h.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) ?? []
  if (h1s.length === 0) add("fix", "no_h1", "The page has no main headline (H1). Say what you do and who for.")
  else if (h1s.length > 1) add("tip", "many_h1", "More than one main headline. Keep one.")
  else if (text(h1s[0] ?? "").split(" ").length > 14) add("tip", "h1_long", "The main headline is long. Shorter lands faster.")
  // The first screen is roughly the first 3500 characters of the body markup.
  const body = h.replace(/^[\s\S]*?<body\b[^>]*>/i, "")
  const top = body.slice(0, 3500)
  const ctas = [...top.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => text(m[2]))
  if (!ctas.some((c) => CTA_RE.test(c))) add("fix", "no_cta_top", "No clear button in the first screen. Put the one next step where people land.")
  const tel = /href=["']tel:/i.test(h)
  if (!tel) add("tip", "no_tel", "No tap-to-call phone link. On a phone, most local buyers call.")
  const forms = h.match(/<form\b[\s\S]*?<\/form>/gi) ?? []
  for (const f of forms) {
    const fields = (f.match(/<(input|select|textarea)\b[^>]*>/gi) ?? []).filter((x) => !/type=["']?(hidden|submit|button|checkbox)/i.test(x))
    if (fields.length > 5) add("fix", "form_long", `A form with ${fields.length} fields. 3 to 4 fields get more answers.`)
    const unlabeled = fields.filter((x) => { const id = /id=["']([^"']+)/i.exec(x)?.[1]; return !/aria-label|placeholder/i.test(x) && !(id && new RegExp(`for=["']${id}["']`, "i").test(f)) }).length
    if (unlabeled) add("tip", "form_labels", "A form field has no label. People using a screen reader can't fill it.")
    if (!/<button\b|type=["']submit/i.test(f)) add("fix", "form_no_submit", "A form has no send button.")
  }
  const imgs = h.match(/<img\b[^>]*>/gi) ?? []
  if (imgs.filter((i) => !/\balt=["'][^"']+["']/i.test(i)).length) add("tip", "img_alt", "Some images have no description text (alt). It helps search and screen readers.")
  const lc = text(h).toLowerCase()
  if (!/(review|testimonial|rated|customers say|stars|years in business|since \d{4}|licensed|insured|guarantee|certified)/.test(lc)) add("tip", "no_trust", "No proof on the page: add a real review, a licence or how long you've been in business.")
  if (!/<meta[^>]+name=["']viewport/i.test(h)) add("fix", "no_viewport", "The page isn't set up for phones (no viewport tag).")
  if (!/<title>[^<]{5,}/i.test(h)) add("fix", "no_title", "The page has no title.")
  if (!/<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}/i.test(h)) add("tip", "no_meta", "No search description. Write one sentence of what you do and where.")
  if (/<a\b[^>]*href=["']#["']/i.test(h)) add("tip", "dead_link", "A link goes nowhere (#).")
  // Share and phone basics (doc 08 §8): what shows when the page is shared, the page language, and no accidental hide from search.
  const og = (k: string) => new RegExp(`<meta[^>]+property=["']og:${k}["'][^>]+content=["'][^"']{3,}|<meta[^>]+content=["'][^"']{3,}["'][^>]+property=["']og:${k}["']`, "i").test(h)
  const missingShare = ["title", "description", "image"].filter((k) => !og(k))
  if (missingShare.length) add("tip", "no_share_tags", `When someone shares this page, it has no ${missingShare.join(", ")} set. A share title, summary and picture get more clicks.`)
  if (!/<html\b[^>]*\blang=["'][a-z]{2}/i.test(h)) add("tip", "no_lang", "The page doesn't say what language it is in. Set it so search and screen readers get it right.")
  if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(h)) add("fix", "noindex", "This page tells search engines to skip it (noindex). If that isn't on purpose, people can't find you on Google.")
  if (o.mobileCall && !tel) add("fix", "no_tel_service", "A service business with no tap-to-call link loses calls.")
  return out
}

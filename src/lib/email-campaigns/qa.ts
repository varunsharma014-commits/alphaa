// Pre-send QA for a customer email (pure, no I/O). I never send it: it goes to the owner's own
// platform as a draft, so this is the last check before the owner taps send there.
// Covers: subject length (about 45), spam words, link shorteners, link domains that aren't the
// owner's, alt text on images, text-to-image ratio, a real unsubscribe path, dark-mode safe markup,
// the sender identity rules (from name, reply-to, free-mail from address) and the PS rule.
// Unit-tested in scripts/test-email-qa.ts.

export type QaIssue = { level: "fix" | "tip"; code: string; text: string }
export type QaInput = {
  subject: string
  preview?: string
  /** The body as plain paragraphs. */
  paragraphs: string[]
  /** The rendered HTML, when there is one (alt text, images, dark mode checks). */
  html?: string
  /** Every link in the email. */
  links?: string[]
  /** The owner's own site domains (www is ignored). Links to anything else get a heads-up. */
  ownDomains?: string[]
  /** Platform adds its own unsubscribe footer, or ours has one. */
  hasUnsubscribe?: boolean
  hasAddress?: boolean
  ps?: string | null
}

const SHORTENERS = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|buff\.ly|rebrand\.ly|cutt\.ly|shorturl\.at|tiny\.cc)$/i
/** Words and shapes that filters and readers punish. Small on purpose: only the ones that matter. */
const SPAMMY = /\b(free money|100% free|act now|risk[- ]free|winner|congratulations|cash bonus|no obligation|urgent|click here|buy now|order now|limited time|guaranteed|earn \$|make money|double your|once in a lifetime|this isn'?t spam|dear friend)\b/i

const hostOf = (u: string): string | null => {
  try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase() } catch { return null }
}

export function checkEmail(i: QaInput): QaIssue[] {
  const out: QaIssue[] = []
  const add = (level: QaIssue["level"], code: string, text: string) => out.push({ level, code, text })
  const subj = i.subject.trim()
  if (!subj) add("fix", "subject_empty", "The email has no subject line.")
  else if (subj.length > 60) add("fix", "subject_long", `The subject is ${subj.length} characters and gets cut off on phones. Aim for about 45.`)
  else if (subj.length > 52) add("tip", "subject_long", `The subject is ${subj.length} characters. About 45 reads fully on a phone.`)
  const caps = subj.match(/\b[A-Z]{3,}\b/g) ?? []
  if (caps.length >= 2 || caps.some((w) => w.length >= 6)) add("fix", "subject_caps", "The subject shouts in capitals. Filters notice it.")
  if (/!{2,}|\?{2,}/.test(subj)) add("fix", "subject_punct", "Repeated ! or ? in the subject looks like spam.")
  const text = [subj, i.preview ?? "", ...i.paragraphs].join(" ")
  const spam = SPAMMY.exec(text)
  if (spam) add("fix", "spam_words", `“${spam[0]}” is a spam-filter word. Say it a plainer way.`)
  if (i.preview !== undefined && !i.preview.trim()) add("tip", "preview_empty", "Add a preview line. It is the second line people read in the inbox.")
  if (i.preview && i.preview.trim().toLowerCase() === subj.toLowerCase()) add("tip", "preview_same", "The preview repeats the subject. Use it to add something.")
  const words = i.paragraphs.join(" ").split(/\s+/).filter(Boolean).length
  if (words > 250) add("tip", "long", `The email is ${words} words. One idea in under 200 reads best.`)

  const links = (i.links ?? []).filter(Boolean)
  const own = new Set((i.ownDomains ?? []).map((d) => d.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase()))
  for (const l of links) {
    const h = hostOf(l)
    if (!h) { add("fix", "link_broken", `A link isn't a full web address: ${l.slice(0, 60)}`); continue }
    if (SHORTENERS.test(h)) add("fix", "link_shortener", `${h} is a link shortener. Filters distrust it. Use the full address.`)
    else if (own.size && !Array.from(own).some((d) => h === d || h.endsWith(`.${d}`)) && !/^(unsubscribe|manage|list-manage|click)\./.test(h)) add("tip", "link_other_domain", `One link goes to ${h}, not your own site. Fine if you meant it.`)
    if (/^http:\/\//i.test(l)) add("fix", "link_http", `${h} is linked without https. Browsers warn on it.`)
  }
  const wordLinks = (i.paragraphs.join(" ").match(/https?:\/\/\S+/g) ?? []).length
  if (links.length > 5 || wordLinks > 5) add("tip", "many_links", "More than 5 links. One clear ask converts better.")
  if (i.hasUnsubscribe === false) add("fix", "unsubscribe", "No way to unsubscribe. The law requires one in every marketing email.")
  if (i.hasAddress === false) add("fix", "address", "No business mailing address in the footer. CAN-SPAM and CASL require it.")

  if (i.html) {
    const imgs = i.html.match(/<img\b[^>]*>/gi) ?? []
    const noAlt = imgs.filter((t) => !/\balt\s*=\s*"[^"]+"/i.test(t))
    if (noAlt.length) add("fix", "alt_text", `${noAlt.length} ${noAlt.length === 1 ? "image has" : "images have"} no alt text. When images are blocked the reader sees a blank.`)
    const textLen = i.html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length
    if (imgs.length && textLen < 80 * imgs.length) add("fix", "text_image_ratio", "Mostly pictures, little text. That ratio goes to spam. Add real text, 60/40 text to image at least.")
    if (imgs.length && imgs.every((t) => /\.(png|jpg|jpeg|gif)/i.test(t)) && /<img\b[^>]*>\s*<\/(a|td|div)>\s*$/i.test(i.html.trim()) && textLen < 40) add("fix", "all_image", "The whole email is one image. Put the words in live text.")
    // Dark mode: a hard white background with dark text breaks when a reader's app inverts colours.
    if (/background(-color)?\s*:\s*#?(fff|ffffff|white)\b/i.test(i.html) && !/prefers-color-scheme|color-scheme/i.test(i.html)) add("tip", "dark_mode", "A hard white background and no dark-mode rule. In dark mode apps it can look washed out. Keep logos transparent.")
    if (/<img\b[^>]*width\s*=\s*"?(\d{4,})/i.test(i.html)) add("tip", "img_wide", "An image is wider than a phone screen.")
    if (/<script\b|<form\b|<iframe\b/i.test(i.html)) add("fix", "unsafe_markup", "Scripts, forms and frames are stripped by inboxes. Use a button link instead.")
  }
  if (i.ps !== undefined && i.ps !== null && i.ps.trim()) {
    if (/\d{4}|today|this (week|month)|by (mon|tues|wednes|thurs|fri|satur|sun)day/i.test(i.ps) === false) add("tip", "ps_dated", "A PS works best with a real date or news: it is the second most read line.")
    if (i.ps.trim().split(/\s+/).length > 35) add("tip", "ps_long", "Keep the PS to a line or two.")
  }
  return out
}

/* ---------- sender identity ---------- */

const FREE_MAIL = /(^|\.)(gmail\.com|yahoo\.[a-z.]+|outlook\.com|hotmail\.[a-z.]+|aol\.com|icloud\.com|live\.com|msn\.com|proton\.me|protonmail\.com)$/i
const ROLE = /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|donotreply|noreply)@/i

export type SenderInput = { fromName: string; fromEmail: string; replyTo?: string | null; businessName?: string | null; ownDomains?: string[]; bulk?: boolean }

/** Sender rules (Gmail and Yahoo since 2024, plus plain good practice). The owner fixes these in their email platform. */
export function checkSender(s: SenderInput): QaIssue[] {
  const out: QaIssue[] = []
  const add = (level: QaIssue["level"], code: string, text: string) => out.push({ level, code, text })
  const dom = s.fromEmail.split("@")[1]?.toLowerCase() ?? ""
  if (!dom) { add("fix", "from_invalid", "The from address isn't a full email address."); return out }
  if (FREE_MAIL.test(dom)) add("fix", "from_freemail", `Sending from a ${dom} address gets bulk mail rejected by Gmail and Yahoo. Use an address on your own domain.`)
  if (ROLE.test(s.fromEmail)) add("fix", "from_noreply", "A no-reply address blocks answers, and answers help your inbox placement. Use a real inbox.")
  const own = (s.ownDomains ?? []).map((d) => d.replace(/^www\./, "").toLowerCase())
  if (own.length && !FREE_MAIL.test(dom) && !own.some((d) => dom === d || dom.endsWith(`.${d}`))) add("tip", "from_other_domain", `The from address is on ${dom}, not your own site's domain. Mail that doesn't match your site is harder to trust.`)
  if (!s.fromName.trim()) add("fix", "from_name_empty", "The from name is empty.")
  else {
    if (s.businessName && s.fromName.trim().toLowerCase() === s.fromEmail.toLowerCase()) add("tip", "from_name_email", "The from name is an email address. Use your name or the business name.")
    if (/^(info|admin|support|marketing|newsletter|team)$/i.test(s.fromName.trim())) add("tip", "from_name_generic", "A person or the business name opens better than a role. Try “Sam at Business” or the business name, and keep it the same every time.")
  }
  if (s.replyTo && s.replyTo.toLowerCase() !== s.fromEmail.toLowerCase()) {
    const rd = s.replyTo.split("@")[1]?.toLowerCase() ?? ""
    if (FREE_MAIL.test(rd) && !FREE_MAIL.test(dom)) add("tip", "reply_freemail", "Replies go to a free-mail address while mail comes from your domain. It's fine, but check that someone reads it.")
  }
  if (s.bulk) add("tip", "bulk_rules", "Over 5,000 emails a day to Gmail needs SPF, DKIM, DMARC, one-click unsubscribe and a spam-complaint rate under 0.3%. Your platform sets most of it. I check the DNS part.")
  return out
}

export const fixes = (l: QaIssue[]) => l.filter((x) => x.level === "fix")

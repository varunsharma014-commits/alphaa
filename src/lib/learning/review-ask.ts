// Review requests, the way Agent Winnie does them since 2026-11-30 (owner decision: "we never send
// customer email"). I WRITE the request; the business sends it: as a draft in their own email
// platform (lib/email-integrations), copied into their own mail, as a text from their own phone,
// or on a printed card with a QR code at the counter. Agent Winnie stores no customer names, numbers
// or addresses for this. Everyone gets the same neutral ask (Google's review policy forbids
// asking only happy customers, and offering anything in return).
// Pure: text + QR only. The route: app/api/workspace/review-ask.
import qrcode from "qrcode-generator"

export type AskInput = { businessName: string | null; ownerName?: string | null; link: string }
export type ReviewAsk = {
  link: string
  subject: string
  preview: string
  /** The email body as paragraphs (the button under them opens the review link). */
  paragraphs: string[]
  button: string
  /** Plain-text email, for Copy. */
  emailText: string
  /** One text message, 160 characters or less when the link allows it. */
  sms: string
  /** The line on the printed card. */
  cardLine: string
}

const ASK = "If you have a minute, would you leave us a quick review on Google? Mentioning what we did for you helps other people nearby find us."

/** A Google review link is the only kind this is for (g.page/r/…, search.google.com/local/writereview, maps links). */
export function validReviewLink(url: string | null | undefined): string | null {
  const t = (url ?? "").trim()
  try {
    const u = new URL(t)
    if (u.protocol !== "https:") return null
    return /(^|\.)google\.[a-z.]+$|(^|\.)g\.page$|(^|\.)goo\.gl$|(^|\.)g\.co$/i.test(u.hostname) ? u.toString() : null
  } catch {
    return null
  }
}

export function buildAsk(i: AskInput): ReviewAsk {
  const biz = i.businessName?.trim() || null
  const sign = i.ownerName?.trim() || biz
  const thanks = `Thanks for choosing ${biz ?? "us"}.`
  const paragraphs = [thanks, ASK]
  const emailText = ["Hi there,", "", thanks, "", ASK, "", `Leave a review: ${i.link}`, "", sign ? `Thank you,\n${sign}` : "Thank you."].join("\n")
  // A text is one segment at 160 characters: say less when the long version doesn't fit.
  const long = `${thanks} Would you leave us a quick Google review? It really helps. ${i.link}`
  const short = `Thanks from ${biz ?? "us"}. Would you leave us a quick Google review? ${i.link}`
  const sms = long.length <= 160 ? long : short.length <= 160 ? short : `Would you leave us a quick Google review? ${i.link}`
  return { link: i.link, subject: "How did we do?", preview: "It takes about a minute and it helps a lot.", paragraphs, button: "Leave a review", emailText, sms, cardLine: "Scan to leave us a review on Google" }
}

/** The review link as a QR code (SVG, error correction M). Null when the link is too long to encode. */
export function qrSvg(link: string, cell = 8): string | null {
  try {
    const q = qrcode(0, "M")
    q.addData(link)
    q.make()
    const n = q.getModuleCount()
    const quiet = 4
    const size = (n + quiet * 2) * cell
    let d = ""
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${(c + quiet) * cell} ${(r + quiet) * cell}h${cell}v${cell}h-${cell}z`
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR code for your Google review link"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`
  } catch {
    return null
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** A printable card (one page, opens the print dialog): the business name, the ask, the QR code and the link. */
export function printCardHtml(i: AskInput): string | null {
  const svg = qrSvg(i.link, 10)
  if (!svg) return null
  const biz = i.businessName?.trim()
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Review card${biz ? `: ${esc(biz)}` : ""}</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  *{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif;color:#111;background:#f4f4f5}
  .card{width:105mm;min-height:148mm;margin:12mm auto;padding:12mm 9mm;background:#fff;border:1px solid #d4d4d8;border-radius:6mm;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6mm}
  h1{font-size:20pt;line-height:1.15;margin:0}p{margin:0;font-size:12pt;color:#3f3f46}
  .qr svg{width:62mm;height:62mm;display:block}.link{font-size:8.5pt;color:#52525b;word-break:break-all}
  .bar{text-align:center;margin:8mm 0 0}.bar button{font:inherit;font-size:14px;padding:10px 18px;border-radius:999px;border:0;background:#0a66ff;color:#fff;cursor:pointer}
  @media print{body{background:#fff}.card{margin:0 auto;border-color:#a1a1aa}.bar{display:none}@page{size:A6;margin:0}}
</style></head><body>
<div class="bar"><button onclick="window.print()">Print this card</button></div>
<div class="card">
  ${biz ? `<p>${esc(biz)}</p>` : ""}
  <h1>How did we do?</h1>
  <p>Scan to leave us a review on Google. It takes about a minute.</p>
  <div class="qr">${svg}</div>
  <div class="link">${esc(i.link)}</div>
</div>
</body></html>`
}

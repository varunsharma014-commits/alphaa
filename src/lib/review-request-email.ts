import { esc, shell } from "@/lib/connector/mail-html"

// The review request an owner sends to one of their own customers (api/agent/review-request sends
// it, never automatically; the gallery renders it from here). It is written as the business, so it
// says "we" and "us": that is the business speaking, not Alphaa.
export const REVIEW_ASK = "If you have a minute, would you mind leaving us a quick review on Google? Mentioning the specific service we provided really helps other people nearby find us."

export function reviewRequestEmail(o: { first: string; business?: string | null; owner?: string | null; city?: string | null; link: string; address: string; unsubscribeUrl: string }): { subject: string; fromName: string; html: string; text: string; sms: string } {
  const bizKnown = o.business?.trim() || null
  const biz = bizKnown || "us"
  const owner = o.owner?.trim() || null
  const signOff = owner || bizKnown
  const city = o.city?.trim() || null
  const inner = `<p style="margin:0 0 16px">Hi ${esc(o.first)},</p>
<p style="margin:0 0 16px">Thanks for choosing ${bizKnown ? `<b>${esc(bizKnown)}</b>` : "us"}.</p>
<p style="margin:0 0 16px">${esc(REVIEW_ASK)}</p>
<p style="margin:24px 0"><a href="${esc(o.link)}" style="display:inline-block;background:#000000;color:#fff;text-decoration:none;border-radius:980px;padding:12px 24px;font-size:16px">Leave a review</a></p>
<p style="margin:0">${signOff ? `Thank you,<br>${esc(signOff)}` : "Thank you."}</p>`
  return {
    subject: "How did we do?",
    // Sender is the business itself; with no business name, the owner.
    fromName: bizKnown || owner || "Alphaa",
    html: shell(inner, `You’re getting this one-time note because you were a customer of ${bizKnown ? esc(bizKnown) : "this business"}${city ? ` in ${esc(city)}` : ""}. Reply to reach them directly. Sent with Alphaa, ${esc(o.address)}. <a href="${esc(o.unsubscribeUrl)}" style="color:#6e6e73">Unsubscribe</a>`),
    text: `Hi ${o.first},\n\nThanks for choosing ${biz}.\n\n${REVIEW_ASK}\n\nLeave a review: ${o.link}\n\n${signOff ? `Thank you,\n${signOff}` : "Thank you."}\n\nSent with Alphaa, ${o.address}.\nUnsubscribe: ${o.unsubscribeUrl}`,
    sms: `Hi ${o.first}, thanks for choosing ${biz}. ${REVIEW_ASK} ${o.link}`,
  }
}

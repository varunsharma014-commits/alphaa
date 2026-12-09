import { db } from "@/lib/db"
import { ADMIN_EMAILS, FOUNDER_EMAILS } from "@/lib/billing"
import { resend } from "@/lib/resend"
import { fromAs } from "@/lib/email-sender"
import { noteInternal } from "@/lib/email-gate"
import { cleanBusiness, cleanWaitlistEmail } from "@/lib/growth-waitlist-rules"

export { cleanBusiness, cleanWaitlistEmail, waitlistRoom } from "@/lib/growth-waitlist-rules"

// The Growth early-access list (Growth = Pro + ads; nobody is charged until ads open,
// lib/growth.ts). One row per address: MockActivity `growth_waitlist`, on the person's own
// account when they are signed in, else on the founder account (same "house" pattern as
// usage_house). Each new address also emails the founders once (ADMIN_EMAILS, the same plain-text
// alert as the usage and DataForSEO alerts). No marketing email is sent from
// here: joining is a request to be told when Growth opens, answered by a person.

const TYPE = "growth_waitlist"
let house: string | null | undefined
async function houseOwner(): Promise<string | null> {
  if (house !== undefined) return house
  const u = await db.user.findFirst({ where: { email: FOUNDER_EMAILS[0] }, select: { id: true } }).catch(() => null)
  house = u?.id ?? null
  return house
}

/** Add an address to the list. `added` = false when it was already there. */
export async function joinGrowthWaitlist(o: { email: string; userId?: string | null; source: string; annual?: boolean; business?: string | null }): Promise<{ ok: boolean; added: boolean }> {
  const email = cleanWaitlistEmail(o.email)
  if (!email) return { ok: false, added: false }
  const seen = await db.mockActivity.findFirst({ where: { type: TYPE, metadata: { path: ["email"], equals: email } }, select: { id: true } })
  if (seen) return { ok: true, added: false }
  const business = cleanBusiness(o.business)
  const owner = o.userId ?? (await houseOwner())
  if (!owner) {
    console.error("[growth-waitlist] no account to store the request on")
    return { ok: false, added: false }
  }
  await db.mockActivity.create({
    data: { userId: owner, type: TYPE, title: "Joined Growth early access", metadata: { email, ...(business ? { business } : {}), source: o.source, annual: o.annual === true, account: !!o.userId, at: new Date().toISOString() } },
  })
  if (process.env.RESEND_API_KEY) {
    try {
      await resend.emails.send({
        from: fromAs("Agent Winnie"),
        to: ADMIN_EMAILS,
        replyTo: email,
        subject: `Growth early access: ${business || email}`,
        text: `${email} asked to join Growth early access${business ? ` (${business})` : ""}.\nFrom: ${o.source}${o.annual ? ", yearly billing" : ""}${o.userId ? `\nAccount: ${o.userId}` : "\nNo account yet."}\n\nNobody is charged until ads open. Reply to this email to answer them.`,
      })
      await noteInternal(ADMIN_EMAILS, `Growth early access: ${business || email}`) // a notice to us, once per new address
    } catch (e) {
      console.error("[growth-waitlist] team notice failed", e instanceof Error ? e.message : e)
    }
  }
  return { ok: true, added: true }
}

export async function onGrowthWaitlist(email: string): Promise<boolean> {
  const e = cleanWaitlistEmail(email)
  if (!e) return false
  return !!(await db.mockActivity.findFirst({ where: { type: TYPE, metadata: { path: ["email"], equals: e } }, select: { id: true } }).catch(() => null))
}

import { db } from "@/lib/db"
import { logActivity } from "@/lib/activity"
import { sendWelcomeEmail } from "@/lib/email"
import { welcomeDue } from "@/lib/plan-activation-rules"
import type { WelcomePlan } from "@/emails/WelcomeEmail"

// The welcome email: sent when a plan turns on (Stripe checkout, Shopify billing, a comped
// account finishing setup), never at account creation. Once per account, deduped through the
// activity ledger (emailKey "welcome"); it names the plan and only what that plan includes.

const EMAIL_KEY = "welcome"

export function welcomePlanOf(plan: string, via: "stripe" | "shopify" | "wix" | "comped"): WelcomePlan {
  if (via === "comped") return "comped"
  if (/growth/i.test(plan)) return "growth"
  if (/pro|full/i.test(plan)) return "pro"
  return "starter"
}

export async function sendPlanWelcome(userId: string, o: { plan: string; via: "stripe" | "shopify" | "wix" | "comped" }): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) return false
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, fullName: true, businessName: true, createdAt: true } })
  if (!user?.email?.includes("@")) return false
  const prior = await db.mockActivity.findFirst({ where: { userId, type: "email_sent", metadata: { path: ["emailKey"], equals: EMAIL_KEY } }, select: { id: true } })
  if (!welcomeDue({ alreadySent: !!prior, via: o.via, createdAt: user.createdAt })) return false

  // Log first so the webhook and the return from checkout can never both send; roll back on failure.
  await logActivity(userId, "email_sent", "I sent your welcome email", undefined, { emailKey: EMAIL_KEY, via: o.via, plan: o.plan })
  try {
    await sendWelcomeEmail(user.email, {
      firstName: user.fullName?.trim().split(/\s+/)[0] || null,
      businessName: user.businessName?.trim() || null,
      plan: welcomePlanOf(o.plan, o.via),
    })
    return true
  } catch (e) {
    await db.mockActivity.deleteMany({ where: { userId, type: "email_sent", metadata: { path: ["emailKey"], equals: EMAIL_KEY } } }).catch(() => {})
    throw e
  }
}

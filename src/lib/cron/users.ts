import { db } from "@/lib/db"
import { compedEmailWhere } from "@/lib/billing"

/** Paying or trialing customers (plus anyone in their first 14 days) — who the agent works for. */
export async function activeUsers() {
  return db.user.findMany({
    where: {
      onboardingCompleted: true,
      OR: [
        { subscriptionStatus: { in: ["active", "trialing", "past_due"] }, stripeSubscriptionId: { not: null } }, // past_due: Stripe is still retrying the card
        ...compedEmailWhere(),
        { createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) } },
      ],
    },
    select: { id: true, plan: true, websiteUrl: true },
  })
}

/**
 * Accounts on the free plan (lib/plan-limits.ts): set up, plan "free", no subscription. They get only
 * the free work: the weekly check (cron/visibility-scan) and one blog post a month (cron/content).
 * Every other cron keeps using activeUsers(), so a free account is never worked on by them.
 */
export async function freeUsers() {
  return db.user.findMany({
    where: { onboardingCompleted: true, plan: "free", stripeSubscriptionId: null },
    select: { id: true, plan: true, websiteUrl: true },
  })
}

export const authorized = (req: Request) => !!process.env.CRON_SECRET && req.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`

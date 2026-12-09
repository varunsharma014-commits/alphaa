// One place for the offer lines shown next to every price (legal audit, Nov 2026).
// The guarantee (owner decision 2026-11-30, kept this short on purpose): named in fewer than 1 in 10
// of the answers I track over the first 90 days of a paid plan (active at day 90) = next month
// free. The precise definition lives in the Terms (Section 5) and in code: lib/guarantee.ts +
// lib/proof/rules.ts guaranteeRule. Until 2026-11-30 the rule was "no AI names you at all".
export const GUARANTEE_LINE = "If AI names you in fewer than 1 in 10 answers after 90 days, your next month is free."
export const RENEWAL_LINE = "Renews automatically each billing period until you cancel. Cancel online in a minute."
/** The honest expectation (owner, 2026-11-30: "it takes time, better to commit to 3 months"). Shown on the signup plan card, pricing and the first-run screen. No numbers, no promise of a date. */
export const PATIENCE_LINE = "AI answers and search change slowly. Give me 3 months to show you what I can do."
/** 30-day money-back on the first payment (owner decision 2026-12-04; was a 7-day refund). */
export const REFUND_LINE = "Not happy in your first 30 days? Email hi@agentwinnie.ai and you get your first payment back in full."

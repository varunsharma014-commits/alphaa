// Customer numbers from the OWNER's own figures: cost to win a customer (CAC), what a customer is
// worth over time (LTV) and how long to earn the cost back (payback). Pure maths, no AI, no
// network. A missing input is never guessed: the result lists what I need ("I need X") and that
// number stays null. My estimate of customer value (lib/customer-value.ts) is NOT an input here.
// Tests: scripts/test-customer-economics.ts
import { paybackMonths } from "@/lib/ad-strategy/economics"

export type EconomicsInput = {
  /** Ad spend over the period, in the account currency. Real spend from connected ad accounts, or the owner's own figure. */
  adSpend: number | null
  /** New customers won in the same period (won leads, or the owner's own count). */
  newCustomers: number | null
  /** What one customer pays in total for a one-off sale, or the first year (the owner's number). */
  customerValue: number | null
  /** What one customer pays each month, when the business is recurring (the owner's number). */
  monthlyRevenue: number | null
  /** Gross margin on what a customer pays, in percent. */
  marginPct: number | null
  /** Share of customers who leave each month, in percent. */
  monthlyChurnPct: number | null
}

export type CustomerEconomics = {
  cac: number | null
  /** Gross margin one customer brings over their whole time with the business. */
  ltv: number | null
  ltvBasis: "recurring" | "one_off" | null
  /** LTV divided by CAC (3 or more is the usual healthy line). */
  ltvToCac: number | null
  /** Months of margin to earn back CAC. 0 = the first sale already covers it. */
  paybackMonths: number | null
  /** One-off business: does the first sale's margin cover CAC. */
  firstSaleCovers: boolean | null
  /** What I still need, in plain words, one item per missing number. */
  need: string[]
}

const pos = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0
const r2 = (n: number) => Math.round(n * 100) / 100

export function customerEconomics(i: EconomicsInput): CustomerEconomics {
  const need: string[] = []
  const margin = pos(i.marginPct) && i.marginPct <= 100 ? i.marginPct : null
  const cac = pos(i.adSpend) && pos(i.newCustomers) ? r2(i.adSpend / i.newCustomers) : null
  if (!pos(i.adSpend)) need.push("what you spent on ads (connect your ad accounts, or tell me the figure)")
  if (!pos(i.newCustomers)) need.push("how many new customers you won in that time")
  if (margin === null) need.push("your margin: the share of each sale you keep after what it costs you to deliver")

  let ltv: number | null = null
  let basis: CustomerEconomics["ltvBasis"] = null
  const monthly = pos(i.monthlyRevenue) ? i.monthlyRevenue : null
  const recurring = monthly !== null
  if (monthly !== null && margin !== null && pos(i.monthlyChurnPct) && i.monthlyChurnPct <= 100) {
    // Average months a customer stays = 1 / monthly churn.
    ltv = r2(monthly * (margin / 100) * (100 / i.monthlyChurnPct))
    basis = "recurring"
  } else if (recurring && !pos(i.monthlyChurnPct)) {
    need.push("how many customers leave each month, as a percent")
  } else if (!recurring && pos(i.customerValue) && margin !== null) {
    ltv = r2(i.customerValue * (margin / 100))
    basis = "one_off"
  } else if (!recurring && !pos(i.customerValue)) {
    need.push("what one customer pays you (the total for a one-off sale, or per month if they pay monthly)")
  }

  let payback: number | null = null
  let firstSale: boolean | null = null
  if (cac !== null && margin !== null) {
    if (monthly !== null) payback = paybackMonths(cac, monthly, margin)
    else if (pos(i.customerValue)) {
      firstSale = r2(i.customerValue * (margin / 100)) >= cac
      if (firstSale) payback = 0
    }
  }
  return { cac, ltv, ltvBasis: basis, ltvToCac: cac !== null && ltv !== null ? r2(ltv / cac) : null, paybackMonths: payback, firstSaleCovers: firstSale, need: Array.from(new Set(need)) }
}

const money = (n: number, cur: string) => `${cur === "USD" || cur === "CAD" ? "$" : `${cur} `}${n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2).replace(/\.00$/, "")}`

/** Plain lines for the weekly note and chat: what I can say, then the one thing I need. Never a guess. */
export function economicsLines(e: CustomerEconomics, currency = "USD"): string[] {
  const out: string[] = []
  if (e.cac !== null) out.push(`Each new customer cost you ${money(e.cac, currency)} in ads.`)
  if (e.ltv !== null) out.push(e.ltvBasis === "recurring" ? `A customer is worth about ${money(e.ltv, currency)} in margin over their time with you, from your own numbers.` : `A customer brings ${money(e.ltv, currency)} in margin on the first sale, from your own numbers.`)
  if (e.ltvToCac !== null) out.push(`That is ${e.ltvToCac}x what it costs to win them.`)
  if (e.paybackMonths !== null) out.push(e.paybackMonths === 0 ? "The first sale already pays the ad cost back." : `The ad cost comes back in ${e.paybackMonths} ${e.paybackMonths === 1 ? "month" : "months"}.`)
  else if (e.firstSaleCovers === false) out.push("The first sale does not cover the ad cost on its own, so repeat business has to.")
  if (e.need.length) out.push(`To finish this I need ${e.need[0]}.`)
  return out
}

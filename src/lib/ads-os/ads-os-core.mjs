// ADS-OS v1.0 (16 hard-fail checks on one paid campaign, plus the kill / hold / scale table).
// One source for every brand and for Agent Winnie: growth-ops/ads/core. Copies elsewhere are never edited (ads/sync-core.sh).
// Pure functions: no network. A check with no data to judge is "unchecked", never a pass.
// Rule text: playbook/ads-os.md (sections 1 to 4). Tests: node --test ads/tests/
export const VERSION = "ads-os-core 1.0 (ADS-OS v1.0)"

export const ADS_CODES = {
  ERR_ADS_NO_CONVERSION_TRACKING: "No test event was seen for the optimised event.",
  ERR_ADS_NO_CAPI_DEDUPE: "Browser and server events do not share one event id.",
  ERR_ADS_BUDGET_BELOW_LEARNING: "The weekly budget buys under 50 of the optimised event.",
  ERR_ADS_TOO_MANY_ADS_FOR_BUDGET: "There are more ads than one per $7 of daily budget, or over 5 in one ad set.",
  ERR_ADS_OPTIMISING_RARE_EVENT: "The optimised event happens under 10 times a week.",
  ERR_ADS_NO_MAIN_NUMBER: "No ROAS target or break-even ROAS is recorded.",
  ERR_ADS_NO_LOSS_LIMIT: "No maximum test loss is recorded.",
  ERR_ADS_LANDING_MISMATCH: "The landing page offer or price differs from the ad.",
  ERR_ADS_NO_FOLLOWUP: "No follow-up step is set for leads or abandoned checkouts.",
  ERR_ADS_NOT_PAUSED_ON_BUILD: "The campaign was created live without approval.",
  ERR_ADS_NO_EXCLUSIONS: "Customers, staff and competitors are not all excluded.",
  ERR_ADS_LEARNING_LIMITED_7D: "An ad set has been in Learning Limited for 7 days.",
  ERR_ADS_EDITED_DURING_TEST: "A winning ad was edited inside the 5 to 7 day hold.",
  ERR_ADS_SPEND_NO_RESULT: "Spend passed the kill line with no purchase.",
  ERR_ADS_NO_UTM: "The final URL has no ad name tag (UTM).",
  ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED: "A special category or verification is not confirmed where required.",
}
export const ALL_ADS_CODES = Object.keys(ADS_CODES)
export const SEVERITY = {
  "blocks launch": ["ERR_ADS_NO_CONVERSION_TRACKING", "ERR_ADS_BUDGET_BELOW_LEARNING", "ERR_ADS_TOO_MANY_ADS_FOR_BUDGET", "ERR_ADS_OPTIMISING_RARE_EVENT", "ERR_ADS_NO_MAIN_NUMBER", "ERR_ADS_NO_LOSS_LIMIT", "ERR_ADS_LANDING_MISMATCH", "ERR_ADS_NOT_PAUSED_ON_BUILD", "ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED"],
  warning: ["ERR_ADS_NO_CAPI_DEDUPE", "ERR_ADS_NO_FOLLOWUP", "ERR_ADS_NO_EXCLUSIONS", "ERR_ADS_LEARNING_LIMITED_7D", "ERR_ADS_EDITED_DURING_TEST", "ERR_ADS_SPEND_NO_RESULT", "ERR_ADS_NO_UTM"],
}
export const severityOf = (code) => (SEVERITY["blocks launch"].includes(code) ? "blocks launch" : "warning")

// Every number in the rulebook. ALL are starting values: tune on data (ADS-OS section 3 and 1).
export const THRESHOLDS = {
  _note: "Starting values from ADS-OS v1.0. Tune on data.",
  learning_events_per_week: 50,        // section 1 item 5
  dollars_per_ad_per_day: 7,           // section 2
  max_ads_per_ad_set: 5,               // section 2
  rare_event_per_week: 10,             // section 4
  // OPEN QUESTION 3 (ads-os.md section 7): ads.md rule 60 "$20 a day for 3 concepts" stays in force until the owner rules.
  ads_md_min_ads: { from_daily_budget: 20, ads: 3 },
  learning_limited_days: 7,
  hold_days: [5, 7],
  kill_spend_multiple: 3, hold_spend_multiple: 1.5,
  cpm_kill_multiple: 2, cpm_hold_multiple: 1.5, cpm_min_impressions: 1000,
  ctr_kill_pct: 0.6, ctr_scale_pct: 1, ctr_min_impressions: 1500,
  cpl_kill_multiple: 2,
  cpc_kill_multiple: 2,
  roas_kill_below: 1, roas_kill_after_days: 14, roas_scale_at: 2, roas_scale_days: 7,
  scale_step_pct: 20, scale_every_days: "3 to 4", never_multiply_budget_by: 2,
}

const known = (v) => v !== undefined && v !== null && !(typeof v === "number" && Number.isNaN(v))
const num = (v) => (known(v) && Number.isFinite(+v) ? +v : null)
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9$.%]+/g, " ").trim()

function report(codes, found, unchecked, skip = []) {
  const results = codes.map((code) => {
    if (skip.includes(code)) return { code, pass: true, detail: [], skipped: true, severity: severityOf(code) }
    if (unchecked[code]) return { code, pass: true, detail: [], unchecked: true, severity: severityOf(code) }
    return { code, pass: !found[code]?.length, detail: found[code] || [], severity: severityOf(code) }
  })
  const judged = results.filter((r) => !r.skipped && !r.unchecked)
  const failedR = judged.filter((r) => !r.pass)
  return {
    version: VERSION, kind: "ads", pass: failedR.length === 0, passed: judged.filter((r) => r.pass).length, total: judged.length, results,
    unchecked: Object.entries(unchecked).filter(([c]) => !skip.includes(c)).map(([code, text]) => ({ code, text })),
    blocked: failedR.some((r) => r.severity === "blocks launch"),
    blocking: failedR.filter((r) => r.severity === "blocks launch").map((r) => r.code),
    warnings: failedR.filter((r) => r.severity === "warning").map((r) => r.code),
  }
}

/**
 * campaign (plain data; leave a field out when it is not known):
 *  platform "meta"|"google"|"linkedin", optimised_event, daily_budget (USD), ads_total, ads_per_ad_set, ad_sets,
 *  weekly_events (recent weekly count of the optimised event), cost_per_event (USD per optimised event),
 *  tracking_test_event_seen, capi_dedupe (Meta), roas_target, break_even_roas, loss_limit (USD),
 *  ad_offer, ad_price, landing_offer, landing_price, followup_set, created_paused, approved,
 *  exclusions { customers, staff, competitors }, learning_limited_days (Meta), edited_during_test,
 *  spend, purchases, target_cost_per_customer, final_url or utm_on_final_url,
 *  restricted_category { required, confirmed }
 * For the owner-set numbers (roas_target, break_even_roas, loss_limit) undefined = not looked up (unchecked) and null/0 = looked up, none recorded (fails).
 * config: { strict_one_ad_per_7?: boolean }   ctx: { skip?: string[] }
 */
export function gateCampaign(c = {}, config = {}, ctx = {}) {
  const f = {}, un = {}; const add = (code, d) => (f[code] ||= []).push(d)
  const T = THRESHOLDS, meta = c.platform === "meta"

  // 1 tracking
  if (!known(c.tracking_test_event_seen)) un.ERR_ADS_NO_CONVERSION_TRACKING = "Needs to know whether a test event was seen for the optimised event."
  else if (!c.tracking_test_event_seen) add("ERR_ADS_NO_CONVERSION_TRACKING", `no test event seen for ${c.optimised_event || "the optimised event"}`)
  // 2 CAPI dedupe
  if (!meta) un.ERR_ADS_NO_CAPI_DEDUPE = "Applies to Meta (pixel plus Conversions API)."
  else if (!known(c.capi_dedupe)) un.ERR_ADS_NO_CAPI_DEDUPE = "Needs to know whether browser and server events share one event id."
  else if (!c.capi_dedupe) add("ERR_ADS_NO_CAPI_DEDUPE", "browser and server events have no shared event id")
  // 3 learning budget
  const daily = num(c.daily_budget), cpe = num(c.cost_per_event)
  if (daily === null || cpe === null || cpe <= 0) un.ERR_ADS_BUDGET_BELOW_LEARNING = "Needs the daily budget and the cost of one optimised event."
  else { const n = (daily * 7) / cpe; if (n < T.learning_events_per_week) add("ERR_ADS_BUDGET_BELOW_LEARNING", `$${daily} a day buys about ${Math.floor(n)} ${c.optimised_event || "events"} a week (need ${T.learning_events_per_week})`) }
  // 4 too many ads
  const total = num(c.ads_total), perSet = num(c.ads_per_ad_set), sets = num(c.ad_sets)
  const totalForBudget = total ?? (sets === 1 ? perSet : null)
  if (daily === null || (totalForBudget === null && perSet === null)) un.ERR_ADS_TOO_MANY_ADS_FOR_BUDGET = "Needs the daily budget and the number of ads."
  else {
    let ceiling = Math.max(1, Math.floor(daily / T.dollars_per_ad_per_day))
    if (!config.strict_one_ad_per_7 && daily >= T.ads_md_min_ads.from_daily_budget) ceiling = Math.max(ceiling, T.ads_md_min_ads.ads) // ads.md rule 60 stays in force (open question 3)
    if (perSet !== null && perSet > T.max_ads_per_ad_set) add("ERR_ADS_TOO_MANY_ADS_FOR_BUDGET", `${perSet} ads in one ad set (most ${T.max_ads_per_ad_set})`)
    if (totalForBudget !== null && totalForBudget > ceiling) add("ERR_ADS_TOO_MANY_ADS_FOR_BUDGET", `${totalForBudget} ads on $${daily} a day (room for ${ceiling})`)
    if (totalForBudget === null && !f.ERR_ADS_TOO_MANY_ADS_FOR_BUDGET) un.ERR_ADS_TOO_MANY_ADS_FOR_BUDGET = "Needs the total number of ads to check the budget ceiling."
  }
  // 5 rare event
  const wk = num(c.weekly_events)
  if (wk === null) un.ERR_ADS_OPTIMISING_RARE_EVENT = "Needs how many times the optimised event happens a week."
  else if (wk < T.rare_event_per_week) add("ERR_ADS_OPTIMISING_RARE_EVENT", `${c.optimised_event || "the optimised event"} happens about ${wk} a week (need ${T.rare_event_per_week})`)
  // 6 main number
  if (c.roas_target === undefined && c.break_even_roas === undefined) un.ERR_ADS_NO_MAIN_NUMBER = "Needs the ROAS target and the break-even ROAS the owner wrote down."
  else if (!(num(c.roas_target) > 0) && !(num(c.break_even_roas) > 0)) add("ERR_ADS_NO_MAIN_NUMBER", `ROAS target ${c.roas_target ?? "missing"}, break-even ${c.break_even_roas ?? "missing"}`)
  // 7 loss limit
  if (c.loss_limit === undefined) un.ERR_ADS_NO_LOSS_LIMIT = "Needs the most the owner will lose on the test."
  else if (!(num(c.loss_limit) > 0)) add("ERR_ADS_NO_LOSS_LIMIT", "no maximum test loss recorded")
  // 8 landing mismatch
  const pairs = [["offer", c.ad_offer, c.landing_offer], ["price", c.ad_price, c.landing_price]].filter(([, a, b]) => known(a) && known(b))
  if (!pairs.length) un.ERR_ADS_LANDING_MISMATCH = "Needs the offer or price in the ad and on the landing page."
  else for (const [what, a, b] of pairs) if (norm(a) !== norm(b)) add("ERR_ADS_LANDING_MISMATCH", `${what}: ad says "${a}", page says "${b}"`)
  // 9 follow-up
  if (!known(c.followup_set)) un.ERR_ADS_NO_FOLLOWUP = "Needs to know whether a follow-up step is set."
  else if (!c.followup_set) add("ERR_ADS_NO_FOLLOWUP", "nothing is set to reply to leads or abandoned checkouts")
  // 10 paused on build
  if (!known(c.created_paused)) un.ERR_ADS_NOT_PAUSED_ON_BUILD = "Needs to know whether the campaign was built paused."
  else if (!c.created_paused && c.approved !== true) add("ERR_ADS_NOT_PAUSED_ON_BUILD", "built live and not approved by a person")
  // 11 exclusions
  const ex = c.exclusions
  if (!ex || ["customers", "staff", "competitors"].every((k) => !known(ex[k]))) un.ERR_ADS_NO_EXCLUSIONS = "Needs to know whether customers, staff and competitors are excluded."
  else {
    const miss = ["customers", "staff", "competitors"].filter((k) => ex[k] === false); if (miss.length) add("ERR_ADS_NO_EXCLUSIONS", `not excluded: ${miss.join(", ")}`)
    else { const open = ["customers", "staff", "competitors"].filter((k) => !known(ex[k])); if (open.length) un.ERR_ADS_NO_EXCLUSIONS = `Needs to know if these are excluded: ${open.join(", ")}.` }
  }
  // 12 learning limited
  const ll = num(c.learning_limited_days)
  if (!meta) un.ERR_ADS_LEARNING_LIMITED_7D = "Applies to Meta ad sets."
  else if (ll === null) un.ERR_ADS_LEARNING_LIMITED_7D = "Needs how long the ad set has been Learning Limited (only once it runs)."
  else if (ll >= T.learning_limited_days) add("ERR_ADS_LEARNING_LIMITED_7D", `Learning Limited for ${ll} days`)
  // 13 edited during test
  if (!known(c.edited_during_test)) un.ERR_ADS_EDITED_DURING_TEST = "Needs to know whether a winning ad was edited inside the hold (only once it runs)."
  else if (c.edited_during_test) add("ERR_ADS_EDITED_DURING_TEST", "a winning ad was edited inside the 5 to 7 day hold; copy it instead")
  // 14 spend with no result
  const spend = num(c.spend), tcpc = num(c.target_cost_per_customer), purchases = num(c.purchases)
  if (spend === null || tcpc === null || purchases === null) un.ERR_ADS_SPEND_NO_RESULT = "Needs spend, purchases and the target cost per paying customer (only once it runs)."
  else if (purchases === 0 && spend >= T.kill_spend_multiple * tcpc) add("ERR_ADS_SPEND_NO_RESULT", `$${spend} spent, no purchase (kill line $${T.kill_spend_multiple * tcpc})`)
  // 15 UTM
  const urlKnown = typeof c.final_url === "string" && c.final_url.length > 0
  if (!urlKnown && !known(c.utm_on_final_url)) un.ERR_ADS_NO_UTM = "Needs the final URL."
  else if (!(urlKnown ? /[?&]utm_(source|campaign|content)=/i.test(c.final_url) : c.utm_on_final_url)) add("ERR_ADS_NO_UTM", "the final URL has no ad name tag")
  // 16 restricted category
  const rc = c.restricted_category
  if (!rc || !known(rc.required)) un.ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED = "Needs to know whether a special category or verification applies."
  else if (rc.required && rc.confirmed !== true) add("ERR_ADS_RESTRICTED_CATEGORY_UNCHECKED", "a special category or verification applies and is not confirmed")

  return report(ALL_ADS_CODES, f, un, ctx.skip || [])
}

/**
 * Section 3: kill / hold / scale. Recommends only; a person approves every pause or budget change (ADS-OS section 2).
 * metrics: spend, purchases, impressions, cpm, account_avg_cpm, link_ctr_pct, cost_per_lead, leads_buy, cost_per_customer, roas, days_running, roas_days_at_or_above_scale, total_loss
 * targets: cost_per_customer, cost_per_lead, loss_limit
 */
export function decide(m = {}, t = {}) {
  const T = THRESHOLDS, signals = [], skipped = []
  const sig = (signal, verdict, detail) => signals.push({ signal, verdict, detail })
  const spend = num(m.spend), purchases = num(m.purchases), tcpc = num(t.cost_per_customer ?? m.target_cost_per_customer)
  if (spend !== null && purchases !== null && tcpc !== null && purchases === 0) {
    if (spend >= T.kill_spend_multiple * tcpc) sig("spend_no_result", "kill", `$${spend} spent with no purchase (kill at $${T.kill_spend_multiple * tcpc})`)
    else sig("spend_no_result", "hold", spend < T.hold_spend_multiple * tcpc ? "under 1.5x target" : "between 1.5x and 3x target")
  } else skipped.push("spend_no_result")
  const cpm = num(m.cpm), avg = num(m.account_avg_cpm), imp = num(m.impressions)
  if (cpm !== null && avg !== null && imp !== null && imp >= T.cpm_min_impressions) sig("cpm", cpm > T.cpm_kill_multiple * avg ? "kill" : "hold", `CPM $${cpm} against account average $${avg}`)
  else skipped.push("cpm")
  const ctr = num(m.link_ctr_pct)
  if (ctr !== null && imp !== null && imp >= T.ctr_min_impressions) {
    const hasResults = (purchases ?? 0) > 0 || (num(m.roas) ?? 0) >= 1
    sig("link_click_rate", ctr < T.ctr_kill_pct ? "kill" : ctr > T.ctr_scale_pct && hasResults ? "scale" : "hold", `${ctr}% over ${imp} impressions`)
  } else skipped.push("link_click_rate")
  const cpl = num(m.cost_per_lead), tcpl = num(t.cost_per_lead)
  if (cpl !== null && tcpl !== null && known(m.leads_buy)) sig("cost_per_lead", cpl > T.cpl_kill_multiple * tcpl && !m.leads_buy ? "kill" : cpl < tcpl && m.leads_buy ? "scale" : "hold", `$${cpl} a lead against target $${tcpl}`)
  else skipped.push("cost_per_lead")
  const cpc = num(m.cost_per_customer)
  if (cpc !== null && tcpc !== null) sig("cost_per_customer", cpc > T.cpc_kill_multiple * tcpc ? "kill" : cpc < tcpc ? "scale" : "hold", `$${cpc} a paying customer against target $${tcpc}`)
  else skipped.push("cost_per_customer")
  const roas = num(m.roas), days = num(m.days_running)
  if (roas !== null && days !== null) {
    if (roas < T.roas_kill_below && days >= T.roas_kill_after_days) sig("roas", "kill", `ROAS ${roas} after ${days} days`)
    else if (roas >= T.roas_scale_at && (num(m.roas_days_at_or_above_scale) ?? 0) >= T.roas_scale_days) sig("roas", "scale", `ROAS ${roas} for ${m.roas_days_at_or_above_scale} days`)
    else sig("roas", "hold", `ROAS ${roas} after ${days} days`)
  } else skipped.push("roas")
  const stopCampaign = num(m.total_loss) !== null && num(t.loss_limit) !== null && m.total_loss >= t.loss_limit
  const kill = signals.some((s) => s.verdict === "kill")
  const primaryScale = signals.some((s) => s.verdict === "scale" && ["roas", "cost_per_customer", "cost_per_lead"].includes(s.signal))
  const action = stopCampaign ? "stop_campaign" : kill ? "kill" : primaryScale ? "scale" : "hold"
  return {
    version: VERSION, action, signals, unchecked: skipped, enough_data: signals.length > 0, needs_approval: true,
    ...(action === "scale" ? { scale_step_pct: T.scale_step_pct, scale_every_days: T.scale_every_days, note: "Add about 20% every 3 to 4 days. Never double a budget." } : {}),
    ...(stopCampaign ? { note: "The test loss limit is reached. Stop the whole campaign once the owner says yes." } : {}),
  }
}

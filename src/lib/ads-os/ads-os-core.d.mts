export declare const VERSION: string
export declare const ADS_CODES: Record<string, string>
export declare const ALL_ADS_CODES: string[]
export declare const SEVERITY: Record<"blocks launch" | "warning", string[]>
export declare const THRESHOLDS: Record<string, any>
export declare function severityOf(code: string): "blocks launch" | "warning"
export type AdsCheckResult = { code: string; pass: boolean; detail: string[]; unchecked?: boolean; skipped?: boolean; severity: "blocks launch" | "warning" }
export type AdsReport = { version: string; kind: "ads"; pass: boolean; passed: number; total: number; results: AdsCheckResult[]; unchecked: { code: string; text: string }[]; blocked: boolean; blocking: string[]; warnings: string[] }
export type CampaignInput = {
  platform?: "meta" | "google" | "linkedin"; optimised_event?: string; daily_budget?: number | null; ads_total?: number | null; ads_per_ad_set?: number | null; ad_sets?: number | null
  weekly_events?: number | null; cost_per_event?: number | null; tracking_test_event_seen?: boolean | null; capi_dedupe?: boolean | null
  roas_target?: number | null; break_even_roas?: number | null; loss_limit?: number | null
  ad_offer?: string | null; ad_price?: string | number | null; landing_offer?: string | null; landing_price?: string | number | null
  followup_set?: boolean | null; created_paused?: boolean | null; approved?: boolean | null
  exclusions?: { customers?: boolean | null; staff?: boolean | null; competitors?: boolean | null } | null
  learning_limited_days?: number | null; edited_during_test?: boolean | null
  spend?: number | null; purchases?: number | null; target_cost_per_customer?: number | null
  final_url?: string | null; utm_on_final_url?: boolean | null
  restricted_category?: { required?: boolean | null; confirmed?: boolean | null } | null
}
export type Metrics = { spend?: number | null; purchases?: number | null; impressions?: number | null; cpm?: number | null; account_avg_cpm?: number | null; link_ctr_pct?: number | null; cost_per_lead?: number | null; leads_buy?: boolean | null; cost_per_customer?: number | null; roas?: number | null; days_running?: number | null; roas_days_at_or_above_scale?: number | null; total_loss?: number | null; target_cost_per_customer?: number | null }
export type Targets = { cost_per_customer?: number | null; cost_per_lead?: number | null; loss_limit?: number | null }
export type Decision = { version: string; action: "kill" | "hold" | "scale" | "stop_campaign"; signals: { signal: string; verdict: "kill" | "hold" | "scale"; detail: string }[]; unchecked: string[]; enough_data: boolean; needs_approval: true; scale_step_pct?: number; scale_every_days?: string; note?: string }
export declare function gateCampaign(campaign: CampaignInput, config?: { strict_one_ad_per_7?: boolean }, ctx?: { skip?: string[] }): AdsReport
export declare function decide(metrics: Metrics, targets?: Targets): Decision

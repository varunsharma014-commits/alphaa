// ONE Graph API version for everything under lib/social (posting, stats, Instagram research, the
// login dialog and the disconnect / data-deletion calls).
// Checked 2026-12-02 on developers.facebook.com/docs/graph-api/changelog/versions: listed versions
// are v21.0 (ends 2027-01-21) … v24.0 (ends 2028-02-18), v25.0 (ends 2028-07-29), v26.0 (newest).
// "v27.0" is NOT on that page. v24.0 carries every field used here (`views`, `post_media_view`,
// `post_total_media_view_unique`). META_GRAPH_VERSION overrides it without a deploy.
const env = (process.env.META_GRAPH_VERSION ?? "").trim()
const VERSION_RE = /^v\d{1,3}\.\d$/
export const META_GRAPH_VERSION = VERSION_RE.test(env) ? env : "v24.0"
export const META_GRAPH = `https://graph.facebook.com/${META_GRAPH_VERSION}`
export const META_DIALOG = `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`

// The Marketing API (ads, insights, lead forms, the Conversions API, the Ad Library) has its own,
// much shorter version life: Marketing v24.0 already ended (November 2026), so ads can't share the
// v24.0 above. Checked 2026-12-02: v26.0 (released 2026-07-29, no end date yet) is on BOTH Meta
// lists, the Graph versions page and the Marketing API changelog. v27.0 (2026-11-04) is on the
// Marketing changelog only, so it is not the default; nothing the ads code sends is newer than
// v23 (instagram_user_id, advantage_audience, ODAX objectives). Move this up at least once a
// year: Meta ends a Marketing version about 12 months after release.
// META_ADS_GRAPH_VERSION overrides it without a deploy.
const adsEnv = (process.env.META_ADS_GRAPH_VERSION ?? "").trim()
export const META_ADS_GRAPH_VERSION = VERSION_RE.test(adsEnv) ? adsEnv : "v26.0"
export const META_ADS_GRAPH = `https://graph.facebook.com/${META_ADS_GRAPH_VERSION}`

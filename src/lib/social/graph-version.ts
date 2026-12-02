// ONE Graph API version for everything under lib/social (posting, stats, Instagram research, the
// login dialog and the disconnect / data-deletion calls).
// Checked 2026-12-02 on developers.facebook.com/docs/graph-api/changelog/versions: listed versions
// are v21.0 (ends 2027-01-21) … v24.0 (ends 2028-02-18), v25.0 (ends 2028-07-29), v26.0 (newest).
// "v27.0" is NOT a listed version. v24.0 carries every field used here (`views`, `post_media_view`,
// `post_total_media_view_unique`). META_GRAPH_VERSION overrides it without a deploy.
const env = (process.env.META_GRAPH_VERSION ?? "").trim()
export const META_GRAPH_VERSION = /^v\d{1,3}\.\d$/.test(env) ? env : "v24.0"
export const META_GRAPH = `https://graph.facebook.com/${META_GRAPH_VERSION}`
export const META_DIALOG = `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`

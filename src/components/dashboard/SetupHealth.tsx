import Link from "next/link"
import { CheckCircle2, AlertCircle, Circle, Sparkles } from "lucide-react"
import { StatusPill, type PillVariant } from "./StatusPill"
import { DsCard } from "./DsCard"
import { SectionDivider } from "./SectionDivider"

// SetupHealth — answers "is everything connected so Agent Winnie can actually work?"
// in one glance. Presentational only: the dashboard page (a server component)
// does the DB reads and passes plain props down.
//
// When everything important (Google + business profile + search data) is green
// and the sync is fresh, the whole thing collapses to a single slim green line
// so healthy users are never nagged.

export interface SetupHealthProps {
  /** Google account connected (Integration row exists) */
  connected: boolean
  /** Google Business Profile location picked (gmbLocationId set) */
  hasBusinessProfile: boolean
  /** Search data source picked (gscSiteUrl set) */
  hasSearchData: boolean
  /** Visitor analytics picked (gaPropertyId set) — optional tier */
  hasAnalytics: boolean
  /** Last successful Google data sync, if any */
  lastSyncedAt: Date | null
}

const SETTINGS_HREF = "/dashboard/settings/integrations"
const STALE_MS = 48 * 60 * 60 * 1000

type Tone = "good" | "bad" | "warn" | "neutral" | "muted"

const TONE_ICON_COLOR: Record<Tone, string> = {
  good: "var(--ds-ok)",
  bad: "var(--ds-bad)",
  warn: "var(--ds-warn)",
  neutral: "var(--ds-text-soft)",
  muted: "var(--ds-text-faint)",
}

function Row({
  tone,
  title,
  pill,
  pillVariant,
  href,
  last,
}: {
  tone: Tone
  title: React.ReactNode
  pill: string
  pillVariant: PillVariant
  href?: string
  last?: boolean
}) {
  const Icon = tone === "good" ? CheckCircle2 : tone === "bad" || tone === "warn" ? AlertCircle : Circle
  const body = (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "12px 1.5rem",
        borderBottom: last ? "none" : "1px solid var(--ds-border)",
        transition: "background 150ms ease",
      }}
    >
      <Icon size={16} color={TONE_ICON_COLOR[tone]} style={{ flexShrink: 0 }} />
      <span
        style={{
          fontSize: "14px",
          color: tone === "muted" ? "var(--ds-text-soft)" : "var(--ds-text-strong)",
          flex: 1,
          lineHeight: 1.5,
        }}
      >
        {title}
      </span>
      <StatusPill variant={pillVariant}>{pill}</StatusPill>
    </div>
  )
  if (href) {
    return (
      <Link href={href} style={{ display: "block", textDecoration: "none" }}>
        {body}
      </Link>
    )
  }
  return body
}

export function SetupHealth({
  connected,
  hasBusinessProfile,
  hasSearchData,
  hasAnalytics,
  lastSyncedAt,
}: SetupHealthProps) {
  const syncStale =
    connected && lastSyncedAt !== null && Date.now() - lastSyncedAt.getTime() > STALE_MS

  const coreHealthy = connected && hasBusinessProfile && hasSearchData && !syncStale

  // ── Healthy: collapse to a single slim green line ──
  if (coreHealthy) {
    return (
      <div
        style={{
          background: "var(--ds-ok-bg)",
          border: "1px solid var(--ds-ok-border)",
          borderRadius: "14px",
          padding: "11px 18px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "20px",
        }}
      >
        <CheckCircle2 size={15} color="var(--ds-ok)" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: "14px", color: "var(--ds-ok-strong)", fontWeight: 510, flex: 1 }}>
          Everything connected — Agent Winnie is running on autopilot
        </span>
        {connected && lastSyncedAt === null && (
          <span style={{ fontSize: "12px", color: "var(--ds-text-faint)" }}>First sync scheduled</span>
        )}
      </div>
    )
  }

  // ── Something is missing: prominent card with ONE primary CTA ──
  const cta = !connected
    ? { label: "Connect Google →", href: SETTINGS_HREF }
    : !hasBusinessProfile
      ? { label: "Pick your business location →", href: SETTINGS_HREF }
      : !hasSearchData
        ? { label: "Turn on search data →", href: SETTINGS_HREF }
        : { label: "Reconnect Google →", href: SETTINGS_HREF }

  return (
    <>
      <SectionDivider>SETUP — WHAT ALPHAA NEEDS TO WORK FOR YOU</SectionDivider>
      <DsCard accent={!connected ? "var(--ds-bad)" : "var(--ds-warn)"} style={{ padding: 0, marginBottom: "20px" }}>
        {/* Header with the single primary CTA */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            padding: "16px 1.5rem",
            borderBottom: "1px solid var(--ds-border)",
          }}
        >
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: "15px", fontWeight: 590, color: "var(--ds-text)", letterSpacing: "-0.01em" }}>
              {!connected
                ? "Connect Google so Agent Winnie can work for you"
                : "One more step to finish your setup"}
            </p>
            <p style={{ fontSize: "13px", color: "var(--ds-text-mute)", marginTop: "3px", lineHeight: 1.5 }}>
              {!connected
                ? "One click — this lets Agent Winnie post updates and track your results."
                : "Agent Winnie is connected to Google but needs a little more to run fully."}
            </p>
          </div>
          <Link
            href={cta.href}
            style={{
              background: "var(--ds-accent)",
              color: "var(--ds-on-accent)",
              borderRadius: "980px",
              padding: "9px 20px",
              fontSize: "13px",
              fontWeight: 590,
              whiteSpace: "nowrap",
              flexShrink: 0,
              textDecoration: "none",
              transition: "opacity 150ms ease",
            }}
          >
            {cta.label}
          </Link>
        </div>

        {/* Row 1 — Google connection */}
        <Row
          tone={connected ? "good" : "bad"}
          title={connected ? "Google account connected (Analytics & Search)" : "Connect Google so Agent Winnie can post for you"}
          pill={connected ? "Connected" : "Not connected"}
          pillVariant={connected ? "found" : "error"}
          href={connected ? undefined : SETTINGS_HREF}
        />

        {/* Row 2 — Business profile */}
        <Row
          tone={!connected ? "neutral" : hasBusinessProfile ? "good" : "warn"}
          title={
            !connected
              ? "Your business profile — waiting for Google"
              : hasBusinessProfile
                ? "Your business profile is linked"
                : "Pick your business location so Agent Winnie can post updates"
          }
          pill={!connected ? "Waiting" : hasBusinessProfile ? "Ready" : "Pick location"}
          pillVariant={!connected ? "neutral" : hasBusinessProfile ? "found" : "warning"}
          href={connected && !hasBusinessProfile ? SETTINGS_HREF : undefined}
        />

        {/* Row 3 — Search data */}
        <Row
          tone={!connected ? "neutral" : hasSearchData ? "good" : "warn"}
          title={
            !connected
              ? "Search data — waiting for Google"
              : hasSearchData
                ? "Search data is flowing — Agent Winnie can see how people find you"
                : "Pick your website so Agent Winnie can track your searches"
          }
          pill={!connected ? "Waiting" : hasSearchData ? "Ready" : "Pick website"}
          pillVariant={!connected ? "neutral" : hasSearchData ? "found" : "warning"}
          href={connected && !hasSearchData ? SETTINGS_HREF : undefined}
        />

        {/* Row 4 — Analytics (optional tier) */}
        <Row
          tone={!connected ? "neutral" : hasAnalytics ? "good" : "neutral"}
          title={
            !connected
              ? "Visitor tracking — waiting for Google"
              : hasAnalytics
                ? "Visitor tracking is on"
                : "Optional: turn on visitor tracking to see who visits your site"
          }
          pill={!connected ? "Waiting" : hasAnalytics ? "Ready" : "Optional"}
          pillVariant={!connected ? "neutral" : hasAnalytics ? "found" : "neutral"}
          href={connected && !hasAnalytics ? SETTINGS_HREF : undefined}
        />

        {/* Row 5 — Sync freshness (only meaningful once connected) */}
        {connected && (
          <Row
            tone={syncStale ? "warn" : lastSyncedAt ? "good" : "neutral"}
            title={
              syncStale
                ? "Google connection may need attention — Reconnect"
                : lastSyncedAt
                  ? "Your Google data is up to date"
                  : "First sync scheduled — your data appears here soon"
            }
            pill={syncStale ? "Needs attention" : lastSyncedAt ? "Up to date" : "Scheduled"}
            pillVariant={syncStale ? "warning" : lastSyncedAt ? "found" : "neutral"}
            href={syncStale ? SETTINGS_HREF : undefined}
          />
        )}

        {/* Row 6 — Website booster (optional, muted, never red) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "12px 1.5rem",
          }}
        >
          <Sparkles size={16} color="var(--ds-text-faint)" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: "14px", color: "var(--ds-text-soft)", flex: 1, lineHeight: 1.5 }}>
            Optional booster:{" "}
            <Link href="/dashboard/audit" style={{ color: "var(--ds-text-mute)", textDecoration: "underline" }}>
              add the Agent Winnie snippet
            </Link>{" "}
            for automatic website fixes
          </span>
          <StatusPill variant="neutral">Optional</StatusPill>
        </div>
      </DsCard>
    </>
  )
}

// Who may frame the Wix dashboard page: the Wix dashboard and editors (and ourselves).
const WIX_FRAME_ANCESTORS = "frame-ancestors 'self' https://*.wix.com https://*.editorx.com https://*.wixstudio.com"

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Native renderer for social post images (lib/social-card.ts).
  serverExternalPackages: ['@resvg/resvg-js'],
  images: {
    domains: ['img.clerk.com', 'images.clerk.dev'],
  },
  // Friendly links used in emails and copy: the agent's briefing, preferences
  // and connections. The app itself still lives under /dashboard.
  async redirects() {
    return [
      { source: '/briefing', destination: '/dashboard', permanent: false },
      { source: '/briefing/connections', destination: '/dashboard/settings/integrations', permanent: false },
      { source: '/briefing/website', destination: '/dashboard/settings/website', permanent: false },
      { source: '/briefing/billing', destination: '/dashboard/settings/billing', permanent: false },
      { source: '/briefing/preferences', destination: '/dashboard/settings/business', permanent: false },
      { source: '/briefing/account', destination: '/dashboard/settings/account', permanent: false },
      // Rename to Agent Winnie (2026-12-09): old "alphaa" comparison URLs keep their links and rankings.
      { source: '/blog/alphaa-vs-:rest', destination: '/blog/agent-winnie-vs-:rest', permanent: true },
      { source: '/blog/:rest-vs-alphaa', destination: '/blog/:rest-vs-agent-winnie', permanent: true },
      { source: '/compare/alphaa-vs-:rest', destination: '/compare/agent-winnie-vs-:rest', permanent: true },
    ]
  },
  // Practise what we check for: the same basic security headers the agent's
  // security check looks for on customers' sites.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // No other site may frame Alphaa. The one exception is the page Wix shows inside a site
      // owner's Wix dashboard (src/app/wix/dashboard): it holds no session, is proven only by
      // Wix's signed `instance`, and may be framed by Wix alone.
      {
        source: '/((?!wix/dashboard).*)',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
      {
        source: '/wix/dashboard',
        headers: [{ key: 'Content-Security-Policy', value: WIX_FRAME_ANCESTORS }],
      },
    ]
  },
}

export default nextConfig

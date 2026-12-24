// Who may frame the Wix dashboard page: the Wix dashboard and editors (and ourselves).
const WIX_FRAME_ANCESTORS = "frame-ancestors 'self' https://*.wix.com https://*.editorx.com https://*.wixstudio.com"

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Studio (/studio, proxied in src/middleware.ts) needs its trailing slashes; the middleware
  // still 308s every other trailing-slash URL to the bare one, as Next's default did.
  skipTrailingSlashRedirect: true,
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
      // WordPress plugin renamed (2026-12-24): the old download link keeps working.
      { source: '/downloads/alphaa-connector.zip', destination: '/downloads/agent-winnie-connector.zip', permanent: true },
      // Rename to Agent Winnie (2026-12-09): old "alphaa" comparison URLs keep their links and rankings.
      { source: '/blog/alphaa-vs-:rest', destination: '/blog/agent-winnie-vs-:rest', permanent: true },
      { source: '/blog/:rest-vs-alphaa', destination: '/blog/:rest-vs-agent-winnie', permanent: true },
      { source: '/compare/alphaa-vs-:rest', destination: '/compare/agent-winnie-vs-:rest', permanent: true },
      // Domain move (2026-12-11): middleware 301s every alphaa.app page, but it never sees static
      // files (images, xml, txt). These send them too, so Google moves the images and sitemaps.
      // Left on alphaa.app on purpose: robots.txt (Google must read the old host's), /tag.js and
      // /llms/* (installed on customers' sites), /apps/* (Wix assets) and the IndexNow key file.
      ...['/blog-covers/:path*', '/sitemaps/:path*', '/downloads/:path*', '/sitemap.xml', '/llms.txt', '/logo.png', '/favicon.ico', '/icon.png', '/apple-icon.png'].map((source) => ({
        source,
        has: [{ type: 'host', value: '(?:www\\.)?alphaa\\.app' }],
        destination: `https://agentwinnie.ai${source}`,
        permanent: true,
      })),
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

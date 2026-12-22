import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server"
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"
import { safeNext } from "@/lib/auth-redirect"
import { needsCanonicalHost } from "@/lib/oauth-base"

const isPublicRoute = createRouteMatcher([
  "/",
  "/pricing",
  "/how-it-works",
  "/services(.*)",
  "/about",
  "/author(.*)",
  "/compare(.*)",
  "/integrations(.*)",
  "/for(.*)",
  "/blog(.*)",
  "/case-studies(.*)",
  "/scan(.*)",
  "/start(.*)",
  "/preview", // dev-only agent UI preview; 404s in production
  "/w(.*)",
  "/og", // social preview cards
  "/impressum",
  "/uk(.*)", "/de(.*)", "/fr(.*)", "/it(.*)", "/ae(.*)", // local market pages
  "/refer",
  "/login(.*)",
  "/signup(.*)",
  "/terms",
  "/privacy",
  "/accessibility",
  "/unsubscribe",
  "/api/unsubscribe",
  "/api/growth/waitlist", // Growth early-access form on /pricing (rate-limited, stores one row per address)
  "/approve", // briefing-email approvals: a signed one-item token, no login
  "/team/accept", // team invites: the page sends signed-out people to /signup or /login itself
  "/api/agent/approve", // checks the token or the Clerk session itself
  "/llms/(.*)",
  "/tag.js",
  "/api/tag/(.*)",
  "/api/scan(.*)",
  "/api/webhooks/(.*)",
  "/api/webhooks/shopify(.*)", // app/uninstalled + GDPR topics (HMAC-verified); also covered by the line above
  "/api/cron/(.*)",
  "/api/integrations/sync",
  "/api/connect/wp/hello",
  "/api/connect/visit",
  "/api/img/(.*)",
  "/api/asset/(.*)", // brand library videos for Meta to pull: HMAC-signed, short expiry (lib/library/open.ts)
  "/api/connect/shopify/callback",
  "/api/connect/webflow/callback",
  // start/finish check the session themselves and send signed-out owners to our /login or
  // /signup with redirect_url, so an install never detours through the hosted Clerk portal.
  "/api/connect/webflow/start",
  "/api/connect/webflow/finish",
  "/api/connect/shopify/start",
  "/api/connect/shopify/finish",
  "/api/connect/wix/start",
  "/api/connect/wp/start", // the WordPress plugin's "Connect to Agent Winnie" button (checks the session and the site itself)
  "/api/connect/wix/callback",
  // Wix App Market install (lib/connector/wix-attach.ts). The dashboard page is framed inside Wix
  // and trusts only Wix's signed `instance`; link/finish/connect check the session themselves and
  // send signed-out owners to /signup with redirect_url.
  "/wix/dashboard",
  "/wix/connect",
  "/api/connect/wix/link",
  "/api/connect/wix/finish",
])

const isAuthRoute = createRouteMatcher(["/login(.*)", "/signup(.*)"])

const clerk = clerkMiddleware(async (auth, req) => {
  // One canonical host, path and query kept: www.* → bare host, and once CANONICAL_HOST is set
  // (agentwinnie.ai, 2026-12-09 rename) every page GET on the old alphaa.app goes there too.
  // The old host keeps serving /api (webhooks, OAuth callbacks already registered there),
  // /tag.js and /llms (installed on customers' sites) and /wix (framed inside Wix).
  const host = req.headers.get("host") ?? ""
  const bare = host.replace(/^www\./, "")
  const canonical = process.env.CANONICAL_HOST?.trim()
  const moveHost =
    canonical && bare !== canonical && bare === "alphaa.app" && req.method === "GET" &&
    !/^\/(api|tag\.js|llms|wix|_next)(\/|$)/.test(req.nextUrl.pathname)
  // OAuth callbacks stay registered on alphaa.app (lib/oauth-base.ts), and so do the store apps'
  // App URL / Install URL (the /start routes): forward both, query and all, to the canonical host,
  // where the session and state cookies live. 302, not 301: browsers must not cache it.
  if (canonical && bare === "alphaa.app" && req.method === "GET" && needsCanonicalHost(req.nextUrl.pathname)) {
    return NextResponse.redirect(new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${canonical}`), 302)
  }
  if (host.startsWith("www.") || moveHost) {
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${moveHost ? canonical : bare}`)
    return NextResponse.redirect(url, 301)
  }

  // Remember which market page someone came through, so checkout can charge
  // that market's currency (see /api/stripe/checkout).
  const seg = req.nextUrl.pathname.split("/")[1]
  const market = seg === "ae" && req.nextUrl.pathname.startsWith("/ae/ar") ? "ar" : seg
  const marketPage = ["uk", "de", "fr", "it", "ae", "ar"].includes(market)

  // Team gate (lib/auth.ts): every request carries its method + path, set HERE so a client can
  // never choose it. Members whose role can't make this request get no brand in auth().
  const forward = new Headers(req.headers)
  forward.set("x-alphaa-route", `${req.method} ${req.nextUrl.pathname}`)
  const next = () => NextResponse.next({ request: { headers: forward } })

  const { userId } = await auth()

  // Already signed in → bounce away from login/signup to dashboard
  if (userId && isAuthRoute(req)) {
    // Keep where they were going (a Shopify or Webflow install mid-flow): dropping it here sent a
    // fresh sign-up to the generic onboarding instead of finishing the install.
    return NextResponse.redirect(new URL(safeNext(req.nextUrl.searchParams.get("redirect_url"), "/dashboard"), req.url))
  }

  if (!isPublicRoute(req)) {
    await auth.protect()
  }

  if (marketPage) {
    const res = next()
    res.cookies.set("alphaa_market", market, { path: "/", maxAge: 60 * 60 * 24 * 180, sameSite: "lax" })
    return res
  }

  // The market is set by how someone arrives. A fresh visit (typed URL, search, ad, email) to
  // an English page resets it, so a /ae visit months ago doesn't price today's US visit in AED.
  // Clicks inside the site keep it (/ae → /start must still charge AED), and app, auth and
  // API paths never touch it (Stripe/OAuth returns land there from other hosts).
  if (req.cookies.get("alphaa_market") && req.method === "GET" && req.headers.get("sec-fetch-dest") === "document") {
    const p = req.nextUrl.pathname
    const appPath = /^\/(api|dashboard|onboarding|login|signup|approve|unsubscribe|start-trial)(\/|$)/.test(p)
    let internal = false
    try {
      internal = new URL(req.headers.get("referer") ?? "").host.replace(/^www\./, "") === host.replace(/^www\./, "")
    } catch {
      internal = false
    }
    if (!appPath && !internal) {
      const res = next()
      res.cookies.set("alphaa_market", "", { path: "/", maxAge: 0, sameSite: "lax" })
      return res
    }
  }
  return next()
})

// Agent Winnie Studio (custom AI websites) lives at /studio since 2026-12-16. It is its own app
// on Railway (repo alphaa-studio); every /studio path, files included, is passed through to it
// untouched, before Clerk, with x-winnie-proxy so it serves instead of 301ing back here.
const STUDIO_ORIGIN = "https://studio.agentwinnie.ai"
const isStudio = (p: string) => p === "/studio" || p.startsWith("/studio/")

export default function middleware(req: NextRequest, ev: NextFetchEvent) {
  const p = req.nextUrl.pathname
  if (isStudio(p)) {
    const headers = new Headers(req.headers)
    headers.delete("host")
    headers.set("x-winnie-proxy", "1")
    return NextResponse.rewrite(new URL(p + req.nextUrl.search, STUDIO_ORIGIN), { request: { headers } })
  }
  // next.config skipTrailingSlashRedirect is on so Studio keeps its preview folders (/studio/p/x/);
  // every other path still drops a trailing slash, as Next did before.
  if (p.length > 1 && p.endsWith("/")) {
    const url = new URL(req.url) // not nextUrl.clone(): NextURL puts the trailing slash back
    url.pathname = p.replace(/\/+$/, "") || "/"
    return NextResponse.redirect(url, 308)
  }
  return clerk(req, ev)
}

export const config = {
  matcher: [
    "/studio",
    "/studio/:path*",
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml)).*)",
    "/(api|trpc)(.*)",
  ],
}

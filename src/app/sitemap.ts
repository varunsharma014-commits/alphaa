import { MetadataRoute } from "next"
import { getAllPosts } from "@/content/blog"
import { VERTICALS } from "@/content/verticals"
import { CONTENT_REVIEWED } from "@/content/blog/reviewed"
import { COMPARES } from "@/content/compare"
import { INTEGRATIONS, INTEGRATIONS_CHECKED } from "@/content/integrations"
import { HREFLANG, LOCALE_LIST, MARKETS, type LocaleKey } from "@/content/locales"
import { GUIDES } from "@/content/markets/guides"
import { tradeAlternates } from "@/content/markets/equivalents"
import { SERVICES, SERVICES_UPDATED } from "@/content/services"
import { caseStudies } from "@/app/(marketing)/case-studies/data"
import { playbooks } from "@/app/(marketing)/case-studies/playbooks"

const BASE_URL = "https://agentwinnie.ai"

// Real last-edit dates (from git) for pages without their own content date.
// lastModified used to be the build time, which tells Google every page
// changed on every deploy — so it learns to ignore our dates. Bump the date
// here when you actually change one of these pages.
const PAGE_UPDATED: Record<string, string> = {
  "/": "2026-11-26",
  "/start": "2026-11-26",
  "/for": "2026-11-26",
  "/pricing": "2026-11-26",
  "/compare": "2026-11-26", // plan prices on every comparison (competitor details: COMPARE_CHECKED)
  "/about": "2026-11-26",
  "/how-it-works": "2026-11-26",
  "/scan": "2026-10-29",
  "/case-studies": "2026-11-26",
  "/refer": "2026-11-26",
  "/author/varun-sharma": "2026-10-29",
  "/markets": "2026-11-26", // the /uk /de /fr /it /ae /ae/ar pages
}
const updated = (path: string) => new Date(PAGE_UPDATED[path])

export default function sitemap(): MetadataRoute.Sitemap {
  const blogPosts: MetadataRoute.Sitemap = getAllPosts().map((p) => ({
    url: `${BASE_URL}/blog/${p.meta.slug}`,
    lastModified: new Date([p.meta.date, p.meta.updated ?? CONTENT_REVIEWED].sort().pop()!),
    changeFrequency: "monthly",
    priority: 0.7,
    ...(p.meta.image ? { images: [`${BASE_URL}${p.meta.image.src}`] } : {}),
  }))

  const verticalPages: MetadataRoute.Sitemap = VERTICALS.map((v) => ({
    url: `${BASE_URL}/for/${v.slug}`,
    lastModified: updated("/for"),
    changeFrequency: "monthly",
    priority: 0.8,
  }))

  const comparePages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/compare`, lastModified: updated("/compare"), changeFrequency: "monthly", priority: 0.8 },
    ...COMPARES.map((c) => ({
      url: `${BASE_URL}/compare/${c.slug}`,
      lastModified: updated("/compare"),
      changeFrequency: "monthly" as const,
      priority: 0.85,
    })),
  ]

  const integrationPages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/integrations`, lastModified: new Date(INTEGRATIONS_CHECKED), changeFrequency: "monthly", priority: 0.8 },
    ...INTEGRATIONS.map((i) => ({
      url: `${BASE_URL}/integrations/${i.slug}`,
      lastModified: new Date(INTEGRATIONS_CHECKED),
      changeFrequency: "monthly" as const,
      priority: i.status === "live" ? 0.8 : 0.5,
    })),
  ]

  const servicePages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/services`, lastModified: new Date(SERVICES_UPDATED), changeFrequency: "monthly", priority: 0.9 },
    ...SERVICES.map((s) => ({ url: `${BASE_URL}/services/${s.slug}`, lastModified: new Date(SERVICES_UPDATED), changeFrequency: "monthly" as const, priority: 0.9 })),
  ]

  // Agent Winnie Studio (custom AI websites) is a separate app proxied at /studio (src/middleware.ts).
  const studioPages = ["", ...["home-services", "clinics-healthcare", "legal", "accounting-finance", "real-estate", "ecommerce-retail", "manufacturing-logistics", "professional-services"].map((s) => `/industries/${s}`)]
    .map((p) => ({ url: `${BASE_URL}/studio${p}`, lastModified: new Date("2026-12-16"), changeFrequency: "monthly" as const, priority: p ? 0.7 : 0.8 }))

  return [
    ...servicePages,
    ...studioPages,
    ...comparePages,
    ...integrationPages,
    {
      url: BASE_URL,
      lastModified: updated("/"),
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: Object.fromEntries(Object.entries(HREFLANG).map(([k, v]) => [k, `${BASE_URL}${v === "/" ? "" : v}`])) },
    },
    ...LOCALE_LIST.map((l) => ({
      url: `${BASE_URL}${l.path}`,
      lastModified: updated("/markets"),
      changeFrequency: "monthly" as const,
      priority: 0.9,
      alternates: { languages: Object.fromEntries(Object.entries(HREFLANG).map(([k, v]) => [k, `${BASE_URL}${v === "/" ? "" : v}`])) },
    })),
    ...Object.values(MARKETS).flatMap((m) =>
      m.extra.industries.map((i) => {
        const alt = tradeAlternates(m.copy.key, i.slug)
        return {
          url: `${BASE_URL}${m.copy.path}/${i.slug}`,
          lastModified: updated("/markets"),
          changeFrequency: "monthly" as const,
          priority: 0.8,
          ...(alt ? { alternates: { languages: Object.fromEntries(Object.entries(alt).map(([k, v]) => [k, `${BASE_URL}${v}`])) } } : {}),
        }
      }),
    ),
    ...(Object.keys(GUIDES) as LocaleKey[]).flatMap((k) => {
      const g = GUIDES[k]
      const base = `${BASE_URL}${MARKETS[k].copy.path}/${g.base}`
      return [
        { url: base, lastModified: updated("/markets"), changeFrequency: "monthly" as const, priority: 0.6 },
        ...g.guides.map((x) => ({ url: `${base}/${x.slug}`, lastModified: new Date(x.date), changeFrequency: "monthly" as const, priority: 0.7 })),
      ]
    }),
    { url: `${BASE_URL}/impressum`, lastModified: updated("/markets"), changeFrequency: "yearly" as const, priority: 0.2 },
    {
      url: `${BASE_URL}/start`,
      lastModified: updated("/start"),
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${BASE_URL}/blog`,
      // The blog index changes when a post is added or updated.
      lastModified: new Date(blogPosts.map((b) => (b.lastModified as Date).toISOString()).sort().pop()!),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...blogPosts,
    ...verticalPages,
    {
      url: `${BASE_URL}/pricing`,
      lastModified: updated("/pricing"),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: updated("/about"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/author/varun-sharma`,
      lastModified: updated("/author/varun-sharma"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/how-it-works`,
      lastModified: updated("/how-it-works"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/scan`,
      lastModified: updated("/scan"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/case-studies`,
      lastModified: updated("/case-studies"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    // Each example has its own page (illustrative examples, not customer stories).
    ...[...playbooks, ...caseStudies].map((c) => ({
      url: `${BASE_URL}/case-studies/${c.slug}`,
      lastModified: updated("/case-studies"),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    {
      url: `${BASE_URL}/refer`,
      lastModified: updated("/refer"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: new Date("2026-09-28"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/accessibility`,
      lastModified: new Date("2026-11-15"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: new Date("2026-09-28"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]
}

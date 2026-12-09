export const dynamic = "force-dynamic"
import { apiError } from "@/lib/api-error"
import { noteScanForAccount } from "@/lib/plan-intent-store"
import { publicHit } from "@/lib/quotas"
import { computeScore, buildFindings, findingsToIssues, type ReportEngine, type ReportQuestion } from "@/lib/scan-report"
import { NextRequest, NextResponse } from "next/server"
import { safeFetch } from "@/lib/safe-fetch"
import { z } from "zod"
import { db } from "@/lib/db"
import { claudeFor, buildAuditPrompt } from "@/lib/claude"
import { scanAllEngines, type EngineResult } from "@/lib/ai-engines"
import {
  inferBusinessProfile,
  extractMentionedBusinesses,
  estimateMonthlyLoss,
  buildCompetitorList,
  buildCompetitorDetails,
  appendSerpCompetitors,
  fetchKeywordSerp,
  fallbackKeyword,
  inferCountryCode,
  type BusinessProfile,
} from "@/lib/scan-insights"
import { sendScanReadyEmail } from "@/lib/scan-email"
import { checkSites, findCompetitorDomain, type SiteChecks } from "@/lib/site-check"
import type { AiSearchStatus } from "@/types/audit"
import type { EngineEvidence, ScanInsights, ScanSerp, CompetitorDetail, ScanQuestion } from "@/types/scan"
import { parseNurtureConsent } from "@/lib/nurture-consent"

const anthropic = claudeFor("public-scan")

type SiteOg = {
  title: string
  description: string
  image: string | null
  favicon: string
  domain: string
}

// Fetch the site once: OG metadata for the results page + a text excerpt that
// grounds the business-profile inference (so queries match what the site sells).
async function fetchSiteData(websiteUrl: string): Promise<{ og: SiteOg | null; text: string }> {
  if (!websiteUrl) return { og: null, text: "" }
  try {
    const url = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`
    const res = await safeFetch(url, { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", Accept: "text/html,application/xhtml+xml,*/*" } })
    const html = await res.text()
    const { load } = await import("cheerio")
    const $ = load(html)
    const domain = new URL(url).hostname
    const og: SiteOg = {
      title: $('meta[property="og:title"]').attr("content") || $("title").text().trim() || "",
      description: $('meta[property="og:description"]').attr("content") || $('meta[name="description"]').attr("content") || "",
      image: $('meta[property="og:image"]').attr("content") || null,
      favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      domain,
    }
    $("script, style, noscript, svg").remove()
    const text = $("body").text().replace(/\s+/g, " ").trim().slice(0, 1200)
    return { og, text }
  } catch {
    return { og: null, text: "" }
  }
}

export const maxDuration = 120

const schema = z.object({
  businessName: z.string().min(1),
  city: z.string().min(1),
  businessType: z.string().optional().default("business"),
  websiteUrl: z.string().optional().default(""),
  // Optional: the agent conversation on /start runs the scan first and asks
  // for the address afterwards (POST /api/scan/claim attaches it).
  email: z.string().email().optional().default(""),
  // Nurture consent from the form (lib/nurture-consent.ts).
  nurture: z.unknown().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const input = schema.parse(body)
    // Free scans: per visitor IP and across everyone, per day (lib/quotas.ts publicHit).
    const cap = await publicHit("scan", req)
    if (!cap.ok) return NextResponse.json({ error: cap.error, quota: true }, { status: 429 })

    // Create scan lead immediately (so result polling can find it)
    const lead = await db.scanLead.create({
      data: {
        email: input.email, businessName: input.businessName, businessUrl: input.websiteUrl, city: input.city,
        ...(input.email && parseNurtureConsent(input.nurture) ? { ogData: { nurtureConsent: parseNurtureConsent(input.nurture) } as object } : {}),
      },
    })

    // Kick off the scan WITHOUT awaiting it. The POST used to block for the
    // full pipeline (~35s), leaving the visitor staring at a button spinner
    // through the most anxious moment of the funnel. Now the client redirects
    // to /scan/results immediately and its poller + ScanLoader take over.
    // Safe on Railway (persistent Node process, not a serverless freeze);
    // processScan writes a fallback result on any failure so polling always
    // terminates instead of stranding the visitor at the 90s timeout.
    void processScan(lead.id, input).catch(async (err) => {
      console.error("Scan pipeline error:", err instanceof Error ? err.message : err)
      try {
        const fallback = getFallbackAudit(input.businessName, input.city, input.businessType)
        await db.scanLead.update({
          where: { id: lead.id },
          data: {
            visibilityScore: fallback.visibility_score,
            issues: fallback.issues,
            aiSearchStatus: fallback.ai_search_status,
          },
        })
      } catch (updateErr) {
        console.error("Scan fallback write failed:", updateErr)
      }
    })

    // The onboarding chat (signed in, setup not finished): remember this scan so a return visit resumes from it.
    await noteScanForAccount(lead.id)

    return NextResponse.json({ scanId: lead.id, ready: false })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error("Scan error:", msg)
    if (err && typeof err === "object" && "name" in err && err.name === "ZodError") {
      return apiError("bad_request")
    }
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

async function processScan(leadId: string, input: z.infer<typeof schema>) {
  {
    const prompt = buildAuditPrompt(input.businessName, input.city, input.websiteUrl)

    // Engine pipeline: site fetch → business profile (haiku) → engine scan with
    // ONE business-specific customer question. If profile inference fails,
    // scanAllEngines falls back to its generic queries (old behavior).
    // Runs in parallel with the sonnet audit, which usually takes longer.
    const enginePipeline = (async () => {
      const site = await fetchSiteData(input.websiteUrl)
      void setProgress(leadId, "profile")
      let profile: BusinessProfile | null = null
      try {
        profile = await inferBusinessProfile({
          businessName: input.businessName,
          businessType: input.businessType,
          city: input.city,
          websiteUrl: input.websiteUrl,
          siteTitle: site.og?.title,
          siteDescription: site.og?.description,
          siteText: site.text,
        })
      } catch {
        profile = null
      }
      void setProgress(leadId, "engines")
      const scan = await scanAllEngines(
        input.businessName,
        input.businessType,
        input.city,
        input.websiteUrl,
        profile?.query
      )
      // One question is enough when AI already skips the business. When 3+ of
      // the 4 AIs name it, that question was probably too close to its own
      // pitch, so ask the two broader questions real buyers ask as well.
      const named = scan.results.filter((r) => r.status !== "not_configured" && r.appeared).length
      const followUps =
        named > 2 && profile?.followUps.length
          ? await Promise.all(
              profile.followUps.map(async (f) => ({
                ...f,
                scan: await scanAllEngines(input.businessName, input.businessType, input.city, input.websiteUrl, f.query),
              }))
            )
          : []
      return { site, profile, scan, followUps }
    })()

    const [claudeResult, pipelineSettled] = await Promise.allSettled([
      anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        messages: [{ role: "user", content: prompt }],
      }),
      enginePipeline,
    ])

    void setProgress(leadId, "insights")

    // Parse Claude audit result. `auditFallback` is recorded in ogData so the
    // UI can tell a generic placeholder audit from real findings and never
    // present the placeholder issues as facts about this business.
    let auditResult: ReturnType<typeof getFallbackAudit>
    let auditFallback = false
    if (claudeResult.status === "fulfilled") {
      try {
        const raw = claudeResult.value.content[0].type === "text" ? claudeResult.value.content[0].text : ""
        const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()
        auditResult = JSON.parse(cleaned)
      } catch {
        auditResult = getFallbackAudit(input.businessName, input.city, input.businessType)
        auditFallback = true
      }
    } else {
      auditResult = getFallbackAudit(input.businessName, input.city, input.businessType)
      auditFallback = true
    }

    const pipeline = pipelineSettled.status === "fulfilled" ? pipelineSettled.value : null
    const profile = pipeline?.profile ?? null
    const engineResults: EngineResult[] = pipeline?.scan.results ?? []
    const followUps = pipeline?.followUps ?? []
    const site = pipeline?.site ?? { og: null, text: "" }

    // Merge real engine results into aiSearchStatus (overwrite Claude estimates where we have real data)
    const aiSearchStatus: Record<string, AiSearchStatus> = { ...auditResult.ai_search_status }

    for (const result of engineResults) {
      if (result.status === "not_configured") continue
      // Map engine name to aiSearchStatus key
      const key = result.engine === "claude" ? "google_ai" : result.engine
      if (result.status === "appeared") {
        aiSearchStatus[key] = "occasionally"
      } else if (result.status === "not_appearing" || result.status === "error") {
        aiSearchStatus[key] = "not_appearing"
      }
    }
    // Special case: use Claude engine result for google_ai only if chatgpt/gemini covered
    const claudeEngineResult = engineResults.find((r) => r.engine === "claude")
    if (claudeEngineResult && claudeEngineResult.status !== "not_configured") {
      aiSearchStatus["google_ai"] = claudeEngineResult.appeared ? "occasionally" : "not_appearing"
    }

    // Resolve industry + locality: the profile that actually drove the queries
    // wins; the audit's inference is the fallback; a real user-supplied business
    // type is the last resort. The generic default "business" is never used.
    const auditIndustry =
      typeof auditResult.industry === "string" && auditResult.industry.trim().toLowerCase() !== "business"
        ? auditResult.industry.trim()
        : ""
    const typedIndustry =
      input.businessType && input.businessType.trim().toLowerCase() !== "business" ? input.businessType.trim() : ""
    const industry = profile?.industry || auditIndustry || typedIndustry
    const isLocal = profile?.isLocal ?? (typeof auditResult.is_local === "boolean" ? auditResult.is_local : true)

    // The customer-facing Google search phrase (2-4 words). Comes from the
    // same haiku profile that drove the engine queries; derived from industry
    // when the profile failed. Empty only when industry is empty (insights
    // will be null then anyway — no keyword, no SERP run).
    const keyword = profile?.keyword || fallbackKeyword(industry, isLocal, input.city)

    // Post-engine intelligence: mention extraction + loss estimate + Google
    // SERP evidence for the keyword, all in parallel. SERP is the scan's ONE
    // DataForSEO call (20s cap inside fetchKeywordSerp). Everything is best-effort —
    // failures degrade to []/null, never break the scan.
    const followMentions = Promise.all(
      followUps.map((f) =>
        extractMentionedBusinesses(f.scan.results, input.businessName, input.websiteUrl).catch(() => ({ mentioned: {}, domains: {} }))
      )
    )
    const [mentionedSettled, lossSettled, serpSettled] = await Promise.allSettled([
      extractMentionedBusinesses(engineResults, input.businessName, input.websiteUrl),
      industry ? estimateMonthlyLoss(industry, isLocal, input.city, keyword) : Promise.resolve(null),
      keyword ? fetchKeywordSerp(keyword, inferCountryCode(input.city, input.websiteUrl), isLocal ? input.city : null) : Promise.resolve<ScanSerp | null>(null),
    ])
    const extraction =
      mentionedSettled.status === "fulfilled" ? mentionedSettled.value : { mentioned: {}, domains: {} }
    const mentionedByEngine = extraction.mentioned
    const monthlyLoss = lossSettled.status === "fulfilled" ? lossSettled.value : null
    const serp = serpSettled.status === "fulfilled" ? serpSettled.value : null

    // New-contract engine responses: { query, response (<=900), appeared, mentioned }
    const engineResponses: Record<string, EngineEvidence> = {}
    for (const r of engineResults) {
      if (r.status === "not_configured" || !r.response) continue
      engineResponses[r.engine] = {
        query: r.query,
        response: r.response.slice(0, 900),
        appeared: r.appeared,
        mentioned: mentionedByEngine[r.engine] ?? [],
      }
    }

    // v1 competitor names (unchanged shape) + v2 enrichment: each name matched
    // against the SERP for link + Google-rank evidence. Pure code, but guarded
    // anyway — competitor intel must never fail the scan.
    const competitors = buildCompetitorList(mentionedByEngine)
    let competitorDetails: CompetitorDetail[] = []
    try {
      competitorDetails = appendSerpCompetitors(
        buildCompetitorDetails(competitors, mentionedByEngine, serp, input.websiteUrl, extraction.domains),
        serp,
        input.websiteUrl
      )
    } catch {
      competitorDetails = []
    }

    // What AI finds when it reads the site — you vs the two most-named
    // competitors. HTTP only, usually 1–12s, capped so it can never stall the scan.
    let siteChecks: SiteChecks | null = null
    if (input.websiteUrl) {
      try {
        const ranked = [...competitorDetails].filter((c) => c.aiMentions > 0).sort((a, b) => b.aiMentions - a.aiMentions)
        const rivalDomains: string[] = []
        for (const c of ranked) {
          if (rivalDomains.length >= 2) break
          const d = c.domain ?? (await findCompetitorDomain(c.name, input.city))
          if (d && d.replace(/^www\./, "") !== new URL(input.websiteUrl.startsWith("http") ? input.websiteUrl : `https://${input.websiteUrl}`).hostname.replace(/^www\./, "")) rivalDomains.push(d)
        }
        // /start sends "your area" when it couldn't read a city off the site;
        // the profile's customer question usually names it ("…dentist in Louisville, Kentucky?").
        const placeholder = !input.city || /^your area$/i.test(input.city.trim())
        const fromQuery = profile?.query?.match(/\bin ([A-Z][^?,]+?)(?:,|\?|$)/)?.[1]?.trim() ?? ""
        const checkCity = placeholder ? fromQuery : input.city
        siteChecks = await Promise.race([
          checkSites(input.websiteUrl, rivalDomains, isLocal, checkCity),
          new Promise<null>((r) => setTimeout(() => r(null), 32000)),
        ])
      } catch {
        siteChecks = null
      }
    }

    // insights is null only when we couldn't determine a real industry at all —
    // the results page hides the block in that case.
    const insights: ScanInsights | null = industry
      ? {
          industry,
          isLocal,
          competitors,
          keyword,
          serp,
          competitorDetails,
          estimatedMonthlyLoss: monthlyLoss,
          query: profile?.query ?? null,
        }
      : null

    // Every question asked, with each AI's answer (see ScanQuestion).
    const toAnswers = (results: EngineResult[], mentioned: Record<string, string[]>) => {
      const out: Record<string, EngineEvidence> = {}
      for (const r of results) {
        if (r.status === "not_configured" || !r.response) continue
        out[r.engine] = { query: r.query, response: r.response.slice(0, 900), appeared: r.appeared, mentioned: mentioned[r.engine] ?? [] }
      }
      return out
    }
    const followExtractions = await followMentions
    const questions: ScanQuestion[] = followUps.length
      ? [
          { kind: "specific", query: engineResults.find((r) => r.query)?.query ?? profile?.query ?? "", answers: engineResponses },
          ...followUps.map((f, i) => ({ kind: f.kind, query: f.query, answers: toAnswers(f.scan.results, followExtractions[i]?.mentioned ?? {}) })),
        ]
      : []

    // Score and findings from what this scan measured (the four AIs + the site
    // checks), never from a model's guess about the business.
    const ENGINE_LABEL: Record<string, string> = { chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", perplexity: "Perplexity" }
    const reportEngines: ReportEngine[] = engineResults
      .filter((r) => r.status !== "not_configured")
      .map((r) => ({
        name: ENGINE_LABEL[r.engine] ?? r.engine,
        appeared: r.appeared,
        mentioned: mentionedByEngine[r.engine] ?? [],
        answered: !!r.response && r.status !== "error",
      }))
    const extraQuestions: ReportQuestion[] = questions.slice(1).map((q) => ({
      kind: q.kind,
      query: q.query,
      engines: Object.entries(q.answers).map(([k, a]) => ({ name: ENGINE_LABEL[k] ?? k, appeared: a.appeared, mentioned: a.mentioned, answered: a.response.trim().length > 20 })),
    }))
    const realScore = computeScore(reportEngines, siteChecks, extraQuestions)
    const reportIssues = realScore === null ? [] : findingsToIssues(buildFindings(input.businessName, reportEngines, siteChecks, extraQuestions))

    // ogData is ALWAYS an object for new scans and always carries `insights`
    // (possibly null), even when the OG fetch itself failed.
    // Keep the nurture consent stored at create / claim (lib/nurture-consent.ts).
    const consent = await keptConsent(leadId)
    const ogData = { ...(site.og ?? {}), insights, auditFallback, siteChecks, ...(questions.length ? { questions } : {}), ...consent }

    // Update lead with results — this write is what flips the result poller
    // from { ready: false } to { ready: true }.
    await db.scanLead.update({
      where: { id: leadId },
      data: {
        visibilityScore: realScore ?? auditResult.visibility_score,
        issues: reportIssues as object,
        aiSearchStatus,
        ogData: ogData as object,
        engineResponses: engineResponses as object,
      },
    })

    // The report is gated behind a token that only arrives by email, so this
    // send is what actually delivers the result — fire it here rather than
    // waiting for the visitor to ask. Never let a mail failure fail the scan;
    // the results page offers a resend.
    // The /start conversation asks for the address while the scan runs (POST /api/scan/claim),
    // so read it fresh: a mid-scan claim couldn't send yet because the score wasn't written.
    const owner = input.email ? { email: input.email } : await db.scanLead.findUnique({ where: { id: leadId }, select: { email: true } })
    if (owner?.email) {
      void sendScanReadyEmail(leadId).catch((e) =>
        console.error("[scan] results email failed", leadId, e)
      )
    }
  }
}

// Transient stage marker read by /api/scan/result while the scan is running.
// Best-effort: a failed write must never touch the scan itself.
async function setProgress(leadId: string, stage: "profile" | "engines" | "insights") {
  try {
    await db.scanLead.update({ where: { id: leadId }, data: { ogData: { progress: stage, ...(await keptConsent(leadId)) } as object } })
  } catch {}
}

async function keptConsent(leadId: string): Promise<{ nurtureConsent?: unknown }> {
  const row = await db.scanLead.findUnique({ where: { id: leadId }, select: { ogData: true } })
  const og = row?.ogData
  return og && typeof og === "object" && !Array.isArray(og) && "nurtureConsent" in og ? { nurtureConsent: (og as Record<string, unknown>).nurtureConsent } : {}
}

function getFallbackAudit(businessName: string, city: string, businessType: string) {
  return {
    visibility_score: 42,
    issues: [
      { severity: "critical", headline: "Google Business Profile is rarely updated", explanation: `${businessName} hasn't posted to Google in over 90 days. Google deprioritizes inactive profiles in local search results.`, fix_summary: "Agent Winnie will post 2–4 times per week automatically." },
      { severity: "critical", headline: "Your business doesn't appear on ChatGPT", explanation: `When people in ${city} ask ChatGPT for services like yours, your business isn't mentioned. This is a growing source of customer referrals.`, fix_summary: "Agent Winnie optimizes your content so AI tools include you in responses." },
      { severity: "warning", headline: "Missing FAQ content on your website", explanation: "Your website doesn't answer common questions customers search for. This reduces your chances of appearing in Google's featured snippets.", fix_summary: "Agent Winnie generates and publishes FAQ content monthly." },
      { severity: "warning", headline: "Inconsistent business info across the web", explanation: "Your name, address, and phone number appear differently on different sites. Google penalizes this inconsistency in local rankings.", fix_summary: "Agent Winnie audits and flags inconsistencies for you to fix." },
      { severity: "warning", headline: "No service area pages on your website", explanation: "You're missing dedicated pages for each city or neighborhood you serve. These pages are how Google knows you're relevant for local searches.", fix_summary: "Agent Winnie generates local service area pages for your top markets." },
      { severity: "improvement", headline: "Review velocity has slowed", explanation: "Your last few reviews are older than 60 days. Fresh reviews signal to Google that your business is active and trustworthy.", fix_summary: "Agent Winnie monitors your reviews and sends weekly summary reports." },
    ],
    competitor_insight: `At least 3 competitors in ${city} are posting to Google weekly and appearing on ChatGPT. They're getting customers you're missing.`,
    ai_search_status: { chatgpt: "not_appearing", perplexity: "not_appearing", google_ai: "occasionally", gemini: "not_appearing" } as Record<string, AiSearchStatus>,
    industry: businessType && businessType.toLowerCase() !== "business" ? businessType : "",
    is_local: true,
  }
}

import type { Post } from "./types"
import { meta as studyMeta, Body as StudyBody } from "./local-business-ai-readiness-study-2026"
import { meta as vsAgenciesMeta, Body as VsAgenciesBody } from "./agent-winnie-vs-seo-agencies"
import { meta as vsYextMeta, Body as VsYextBody } from "./agent-winnie-vs-yext"
import { meta as vsBrightLocalMeta, Body as VsBrightLocalBody } from "./agent-winnie-vs-brightlocal"
import { meta as agentToolsMeta, Body as AgentToolsBody } from "./ai-agent-tools-local-business-marketing"
import { meta as seoAeoGeoMeta, Body as SeoAeoGeoBody } from "./seo-vs-aeo-vs-geo"
import { meta as enginesLocalMeta, Body as EnginesLocalBody } from "./chatgpt-vs-gemini-vs-perplexity-local-search"
import { meta as llmsTxtMeta, Body as LlmsTxtBody } from "./how-to-create-llms-txt-file"
import { meta as aeoVsSeoMeta, Body as AeoVsSeoBody } from "./aeo-vs-seo-why-agencies-fail"
import { meta as whatIsAeoMeta, Body as WhatIsAeoBody } from "./what-is-answer-engine-optimization"
import { meta as chatgptMeta, Body as ChatgptBody } from "./how-to-get-recommended-by-chatgpt"
import { meta as isAeoRealMeta, Body as IsAeoRealBody } from "./is-aeo-real"
import { meta as localServiceMeta, Body as LocalServiceBody } from "./get-recommended-by-ai-local-service-business"
import { meta as checklistMeta, Body as ChecklistBody } from "./aeo-checklist"
import { meta as perplexityMeta, Body as PerplexityBody } from "./how-to-get-cited-on-perplexity"
import { meta as schemaMeta, Body as SchemaBody } from "./schema-markup-for-ai-search"
import { meta as restaurantsMeta, Body as RestaurantsBody } from "./ai-recommendations-for-restaurants"
import { meta as saasMeta, Body as SaasBody } from "./aeo-for-saas-b2b"
import { meta as chatgptSaysMeta, Body as ChatgptSaysBody } from "./how-to-see-what-chatgpt-says-about-your-business"
import { meta as bestToolsMeta, Body as BestToolsBody } from "./best-aeo-tools-2026"
import { meta as aiOverviewsLocalMeta, Body as AiOverviewsLocalBody } from "./google-ai-overviews-local-business"
import { meta as dentistsMeta, Body as DentistsBody } from "./how-dentists-get-recommended-by-ai"
import { meta as hvacPlumbingMeta, Body as HvacPlumbingBody } from "./how-hvac-plumbing-companies-get-recommended-by-ai"
import { meta as blueLinkMeta, Body as BlueLinkBody } from "./death-of-the-blue-link"
import { meta as lawFirmsMeta, Body as LawFirmsBody } from "./how-law-firms-get-recommended-by-ai"
import { meta as medSpasMeta, Body as MedSpasBody } from "./how-med-spas-get-recommended-by-ai"
import { meta as zeroClickMeta, Body as ZeroClickBody } from "./zero-click-search"
import { meta as agencyWorthItMeta, Body as AgencyWorthItBody } from "./is-your-seo-agency-worth-it"
import { meta as askingChatgptFirstMeta, Body as AskingChatgptFirstBody } from "./your-next-customer-is-asking-chatgpt-first"
import { meta as reviewsAiVisibilityMeta, Body as ReviewsAiVisibilityBody } from "./google-reviews-ai-visibility"
import { meta as aiOverviewsAnsweringMeta, Body as AiOverviewsAnsweringBody } from "./ai-overviews-answering-your-customers"
import { meta as aiSearchStatsMeta, Body as AiSearchStatsBody } from "./ai-search-statistics-2026"
import { meta as seoToAeoPlaybookMeta, Body as SeoToAeoPlaybookBody } from "./seo-to-aeo-90-day-playbook"
import { meta as realEstateMeta, Body as RealEstateBody } from "./how-real-estate-agents-get-recommended-by-ai"
import { meta as entitySeoMeta, Body as EntitySeoBody } from "./entity-seo-how-ai-identifies-your-business"
import { meta as geminiMeta, Body as GeminiBody } from "./how-to-get-recommended-by-google-gemini"
import { meta as aeoVsGeoMeta, Body as AeoVsGeoBody } from "./aeo-vs-geo"
import { meta as claudeEngineMeta, Body as ClaudeEngineBody } from "./how-to-get-recommended-by-claude"
import { meta as aeoTimelineMeta, Body as AeoTimelineBody } from "./how-long-does-aeo-take"
import { meta as aiCrawlersMeta, Body as AiCrawlersBody } from "./ai-crawlers-robots-txt-guide"
import { meta as trackAiTrafficMeta, Body as TrackAiTrafficBody } from "./how-to-track-ai-traffic-google-analytics"
import { meta as answerVarianceMeta, Body as AnswerVarianceBody } from "./why-ai-answers-change-every-time"
import { meta as redditMeta, Body as RedditBody } from "./reddit-and-ai-search"
import { meta as jsRenderingMeta, Body as JsRenderingBody } from "./javascript-rendering-ai-crawlers"
import { meta as accountantsMeta, Body as AccountantsBody } from "./how-accountants-get-recommended-by-ai"
import { meta as quotableContentMeta, Body as QuotableContentBody } from "./how-to-write-content-ai-quotes"
import { meta as vetsMeta, Body as VetsBody } from "./how-veterinary-clinics-get-recommended-by-ai"
import { meta as fixWrongAiMeta, Body as FixWrongAiBody } from "./fix-wrong-ai-information-about-your-business"
import { meta as autoRepairMeta, Body as AutoRepairBody } from "./how-auto-repair-shops-get-recommended-by-ai"
import { meta as backlinksMeta, Body as BacklinksBody } from "./do-backlinks-matter-for-ai-search"
import { meta as multiLocationMeta, Body as MultiLocationBody } from "./multi-location-business-ai-visibility"
import { meta as bestOfListsMeta, Body as BestOfListsBody } from "./get-into-ai-best-of-lists"
import { meta as gymsMeta, Body as GymsBody } from "./how-gyms-fitness-studios-get-recommended-by-ai"
import { meta as copilotMeta, Body as CopilotBody } from "./how-to-get-recommended-by-microsoft-copilot"
import { meta as competitorMeta, Body as CompetitorBody } from "./why-ai-recommends-your-competitor"
import { meta as ecommerceMeta, Body as EcommerceBody } from "./ecommerce-products-recommended-by-ai"
import { meta as wikipediaMeta, Body as WikipediaBody } from "./wikipedia-wikidata-ai-visibility"
import { meta as freshnessMeta, Body as FreshnessBody } from "./content-freshness-ai-search"
import { meta as gbpAnswersMeta, Body as GbpAnswersBody } from "./google-business-profile-ai-answers"
import { meta as pressReleasesMeta, Body as PressReleasesBody } from "./press-releases-news-coverage-ai-visibility"
import { meta as hotelsMeta, Body as HotelsBody } from "./how-hotels-get-recommended-by-ai"
import { meta as videoMeta, Body as VideoBody } from "./do-videos-show-up-in-ai-answers"
import { meta as advisorsMeta, Body as AdvisorsBody } from "./how-financial-advisors-get-recommended-by-ai"
import { meta as pricingPagesMeta, Body as PricingPagesBody } from "./pricing-pages-ai-recommendations"
import { meta as therapistsMeta, Body as TherapistsBody } from "./how-therapists-get-recommended-by-ai"
import { meta as eeatMeta, Body as EeatBody } from "./eeat-author-bios-ai-search"
import { meta as weddingMeta, Body as WeddingBody } from "./how-wedding-vendors-get-recommended-by-ai"
import { meta as directoriesMeta, Body as DirectoriesBody } from "./directory-listings-nap-citations-ai-search"
import { meta as roofingMeta, Body as RoofingBody } from "./how-roofing-contractors-get-recommended-by-ai"
import { meta as pdfsImagesMeta, Body as PdfsImagesBody } from "./do-ai-engines-read-pdfs-images"
import { meta as salonsMeta, Body as SalonsBody } from "./how-salons-barbershops-get-recommended-by-ai"
import { meta as socialProfilesMeta, Body as SocialProfilesBody } from "./do-social-media-profiles-affect-ai-search"
import { meta as chiropractorsMeta, Body as ChiropractorsBody } from "./how-chiropractors-get-recommended-by-ai"
import { meta as paidAdsMeta, Body as PaidAdsBody } from "./do-paid-ads-affect-ai-recommendations"
import { meta as mspsMeta, Body as MspsBody } from "./how-msps-it-support-get-recommended-by-ai"
import { meta as insuranceMeta, Body as InsuranceBody } from "./how-insurance-agencies-get-recommended-by-ai"
import { meta as comparisonPagesMeta, Body as ComparisonPagesBody } from "./comparison-pages-ai-search"
import { meta as aeoCostMeta, Body as AeoCostBody } from "./how-much-does-aeo-cost"
import { meta as staffingMeta, Body as StaffingBody } from "./how-staffing-recruiting-agencies-get-recommended-by-ai"
import { meta as moversMeta, Body as MoversBody } from "./how-moving-companies-get-recommended-by-ai"
import { meta as cityPagesMeta, Body as CityPagesBody } from "./do-city-landing-pages-work-ai-search"
import { meta as landscapingMeta, Body as LandscapingBody } from "./how-landscaping-lawn-care-get-recommended-by-ai"
import { meta as citedSourcesMeta, Body as CitedSourcesBody } from "./what-sources-do-ai-engines-cite"
import { meta as pestControlMeta, Body as PestControlBody } from "./how-pest-control-companies-get-recommended-by-ai"
import { meta as aiWrittenContentMeta, Body as AiWrittenContentBody } from "./does-ai-generated-content-hurt-ai-visibility"
import { meta as homeCareMeta, Body as HomeCareBody } from "./how-home-care-agencies-get-recommended-by-ai"
import { meta as brandMentionsMeta, Body as BrandMentionsBody } from "./do-brand-mentions-without-links-help-ai-search"
import { meta as dealershipsMeta, Body as DealershipsBody } from "./how-car-dealerships-get-recommended-by-ai"
import { meta as pageSpeedMeta, Body as PageSpeedBody } from "./does-page-speed-matter-for-ai-search"
import { meta as solarMeta, Body as SolarBody } from "./how-solar-installers-get-recommended-by-ai"
import { meta as newSiteMeta, Body as NewSiteBody } from "./ai-visibility-for-a-new-website"
import { meta as cleaningMeta, Body as CleaningBody } from "./how-cleaning-companies-get-recommended-by-ai"
import { meta as trainingRetrievalMeta, Body as TrainingRetrievalBody } from "./training-data-vs-live-retrieval-ai-search"
import { meta as electriciansMeta, Body as ElectriciansBody } from "./how-electricians-get-recommended-by-ai"
import { meta as faqPagesMeta, Body as FaqPagesBody } from "./do-faq-pages-work-for-ai-search"
import { meta as profoundPeecMeta, Body as ProfoundPeecBody } from "./profound-vs-peec-ai-vs-agent-winnie"
import { meta as kwResearchMeta, Body as KwResearchBody } from "./keyword-research-for-ai-search"
import { meta as propertyMgrsMeta, Body as PropertyMgrsBody } from "./how-property-managers-get-recommended-by-ai"
import { meta as ahrefsSemrushMeta, Body as AhrefsSemrushBody } from "./ahrefs-brand-radar-vs-semrush-ai-visibility"
import { meta as measureAiVisMeta, Body as MeasureAiVisBody } from "./how-to-measure-ai-visibility"
import { meta as citationShareMeta, Body as CitationShareBody } from "./what-is-ai-citation-share"
import { meta as otterlyPeecMeta, Body as OtterlyPeecBody } from "./otterly-ai-vs-peec-ai"
import { meta as aioSourcesMeta, Body as AioSourcesBody } from "./how-google-ai-overviews-choose-sources"
import { meta as whatIsGeoMeta, Body as WhatIsGeoBody } from "./what-is-generative-engine-optimization"
import { meta as vsSemrushMeta, Body as VsSemrushBody } from "./agent-winnie-vs-semrush"
import { meta as aiModeMeta, Body as AiModeBody } from "./how-to-show-up-in-google-ai-mode"
import { meta as contractorsMeta, Body as ContractorsBody } from "./how-general-contractors-get-recommended-by-ai"
import { meta as vsAthenaMeta, Body as VsAthenaBody } from "./agent-winnie-vs-athenahq"
import { meta as aiAgentsSiteMeta, Body as AiAgentsSiteBody } from "./optimize-website-for-ai-agents"
import { meta as answerEngineMeta, Body as AnswerEngineBody } from "./what-is-an-answer-engine"
import { meta as vsScrunchMeta, Body as VsScrunchBody } from "./agent-winnie-vs-scrunch"
import { meta as wordpressAiMeta, Body as WordpressAiBody } from "./wordpress-ai-search-optimization"
import { meta as llmSeoMeta, Body as LlmSeoBody } from "./what-is-llm-seo"
import { meta as vsProfoundMeta, Body as VsProfoundBody } from "./agent-winnie-vs-profound"
import { meta as shopifyAiMeta, Body as ShopifyAiBody } from "./shopify-ai-search-optimization"
import { meta as locksmithsMeta, Body as LocksmithsBody } from "./how-locksmiths-get-recommended-by-ai"
import { meta as vsWritesonicMeta, Body as VsWritesonicBody } from "./agent-winnie-vs-writesonic"
import { meta as webflowAiMeta, Body as WebflowAiBody } from "./webflow-ai-search-optimization"
import { meta as queryFanOutMeta, Body as QueryFanOutBody } from "./what-is-query-fan-out"
import { meta as vsSurferMeta, Body as VsSurferBody } from "./agent-winnie-vs-surfer"
import { meta as chatgptBingMeta, Body as ChatgptBingBody } from "./does-chatgpt-use-bing"
import { meta as physioMeta, Body as PhysioBody } from "./how-physical-therapists-get-recommended-by-ai"
import { meta as aiSeoAgentsMeta, Body as AiSeoAgentsBody } from "./best-ai-seo-agents"
import { meta as originalResearchMeta, Body as OriginalResearchBody } from "./original-research-ai-citations"
import { meta as daycaresMeta, Body as DaycaresBody } from "./how-daycares-get-recommended-by-ai"
import { meta as vsRankscaleMeta, Body as VsRankscaleBody } from "./agent-winnie-vs-rankscale"
import { meta as aiVisAuditMeta, Body as AiVisAuditBody } from "./ai-visibility-audit"
import { meta as vsYoastMeta, Body as VsYoastBody } from "./agent-winnie-vs-yoast-ai-brand-insights"
import { meta as internalLinkingMeta, Body as InternalLinkingBody } from "./internal-linking-for-ai-search"
import { meta as whatIsAiVisMeta, Body as WhatIsAiVisBody } from "./what-is-ai-visibility"
import { meta as vsGaugeMeta, Body as VsGaugeBody } from "./agent-winnie-vs-gauge"
import { meta as cloudflareAiMeta, Body as CloudflareAiBody } from "./cloudflare-blocking-ai-crawlers"
import { meta as junkRemovalMeta, Body as JunkRemovalBody } from "./how-junk-removal-companies-get-recommended-by-ai"
import { meta as yelpChatgptMeta, Body as YelpChatgptBody } from "./does-yelp-affect-chatgpt-recommendations"
import { meta as alphaaVsMozMeta, Body as AlphaaVsMozBody } from "./agent-winnie-vs-moz"
import { meta as towingMeta, Body as TowingBody } from "./how-towing-companies-get-recommended-by-ai"
import { meta as alphaaVsKnowatoaMeta, Body as AlphaaVsKnowatoaBody } from "./agent-winnie-vs-knowatoa"
import { meta as xmlSitemapMeta, Body as XmlSitemapBody } from "./xml-sitemap-for-ai-search"
import { meta as applianceRepairMeta, Body as ApplianceRepairBody } from "./how-appliance-repair-companies-get-recommended-by-ai"
import { meta as groundingMeta, Body as GroundingBody } from "./what-is-grounding-in-ai-search"
import { meta as vsLlmrefsMeta, Body as VsLlmrefsBody } from "./agent-winnie-vs-llmrefs"
import { meta as aboutPageMeta, Body as AboutPageBody } from "./about-page-for-ai-search"
import { meta as promptTrackingMeta, Body as PromptTrackingBody } from "./what-is-prompt-tracking"
import { meta as vsOtterlyMeta, Body as VsOtterlyBody } from "./agent-winnie-vs-otterly-ai"
import { meta as multilingualMeta, Body as MultilingualBody } from "./multilingual-ai-search-optimization"
import { meta as optometristsMeta, Body as OptometristsBody } from "./how-optometrists-get-recommended-by-ai"
import { meta as hubspotGraderMeta, Body as HubspotGraderBody } from "./hubspot-aeo-grader-vs-agent-winnie"
import { meta as topicalAuthorityMeta, Body as TopicalAuthorityBody } from "./topical-authority-for-ai-search"
import { meta as mortgageBrokersMeta, Body as MortgageBrokersBody } from "./how-mortgage-brokers-get-recommended-by-ai"
import { meta as vsSearchAtlasMeta, Body as VsSearchAtlasBody } from "./agent-winnie-vs-search-atlas"
import { meta as nearMeMeta, Body as NearMeBody } from "./ai-near-me-searches"
import { meta as funeralHomesMeta, Body as FuneralHomesBody } from "./how-funeral-homes-get-recommended-by-ai"
import { meta as vsPeecMeta, Body as VsPeecBody } from "./agent-winnie-vs-peec-ai"
import { meta as bingAiPerfMeta, Body as BingAiPerfBody } from "./bing-ai-performance-report"
import { meta as tutoringMeta, Body as TutoringBody } from "./how-tutoring-centers-get-recommended-by-ai"
import { meta as bestSmallBizMeta, Body as BestSmallBizBody } from "./best-aeo-software-small-business"
import { meta as servicePageMeta, Body as ServicePageBody } from "./service-page-for-ai-search"
import { meta as preferredSourcesMeta, Body as PreferredSourcesBody } from "./google-preferred-sources-ai-overviews"
import { meta as vsBirdeyeMeta, Body as VsBirdeyeBody } from "./agent-winnie-vs-birdeye"
import { meta as indexNowMeta, Body as IndexNowBody } from "./indexnow-for-ai-search"
import { meta as paintersMeta, Body as PaintersBody } from "./how-painters-get-recommended-by-ai"
import { meta as freeCheckersMeta, Body as FreeCheckersBody } from "./best-free-ai-visibility-checkers"
import { meta as gscGenAiMeta, Body as GscGenAiBody } from "./search-console-generative-ai-report"
import { meta as aioOptOutMeta, Body as AioOptOutBody } from "./how-to-opt-out-of-ai-overviews"
import { meta as vsGoodieMeta, Body as VsGoodieBody } from "./agent-winnie-vs-goodie"
import { meta as vsLocalFalconMeta, Body as VsLocalFalconBody } from "./agent-winnie-vs-local-falcon"
import { meta as vsSeRankingMeta, Body as VsSeRankingBody } from "./agent-winnie-vs-se-ranking"
import { meta as appleBizConnectMeta, Body as AppleBizConnectBody } from "./apple-business-connect-ai-search"
import { meta as petGroomersMeta, Body as PetGroomersBody } from "./how-pet-groomers-get-recommended-by-ai"
import { meta as vsAhrefsMeta, Body as VsAhrefsBody } from "./agent-winnie-vs-ahrefs"
import { meta as caseStudyPagesMeta, Body as CaseStudyPagesBody } from "./case-study-pages-ai-search"
import { meta as treeServiceMeta, Body as TreeServiceBody } from "./how-tree-service-companies-get-recommended-by-ai"
import { meta as bingPlacesMeta, Body as BingPlacesBody } from "./bing-places-for-ai-search"
import { meta as bingGroundingMeta, Body as BingGroundingBody } from "./bing-ai-grounding-preference"
import { meta as duplicateContentMeta, Body as DuplicateContentBody } from "./duplicate-content-ai-search"
import { meta as garageDoorsMeta, Body as GarageDoorsBody } from "./how-garage-door-companies-get-recommended-by-ai"
import { meta as vsConductorMeta, Body as VsConductorBody } from "./agent-winnie-vs-conductor"
import { meta as knowledgePanelMeta, Body as KnowledgePanelBody } from "./google-knowledge-panel-ai-search"
import { meta as poolServiceMeta, Body as PoolServiceBody } from "./how-pool-service-companies-get-recommended-by-ai"
import { meta as vsPromptmonitorMeta, Body as VsPromptmonitorBody } from "./agent-winnie-vs-promptmonitor"
import { meta as homepageAiMeta, Body as HomepageAiBody } from "./homepage-for-ai-search"
import { meta as selfStorageMeta, Body as SelfStorageBody } from "./how-self-storage-facilities-get-recommended-by-ai"
import { meta as vsTrakkrMeta, Body as VsTrakkrBody } from "./agent-winnie-vs-trakkr"
import { meta as claudeBraveMeta, Body as ClaudeBraveBody } from "./does-claude-use-brave-search"
import { meta as interiorDesignersMeta, Body as InteriorDesignersBody } from "./how-interior-designers-get-recommended-by-ai"
import { meta as vsAiclicksMeta, Body as VsAiclicksBody } from "./agent-winnie-vs-aiclicks"
import { meta as titleMetaMeta, Body as TitleMetaBody } from "./title-tags-meta-descriptions-ai-search"
import { meta as photographersMeta, Body as PhotographersBody } from "./how-photographers-get-recommended-by-ai"
import { meta as vsRankPromptMeta, Body as VsRankPromptBody } from "./agent-winnie-vs-rank-prompt"
import { meta as headingsMeta, Body as HeadingsBody } from "./heading-structure-for-ai-search"
import { meta as homeInspectorsMeta, Body as HomeInspectorsBody } from "./how-home-inspectors-get-recommended-by-ai"
import { meta as vsNightwatchMeta, Body as VsNightwatchBody } from "./agent-winnie-vs-nightwatch"
import { meta as claimChatgptMeta, Body as ClaimChatgptBody } from "./claim-your-business-in-chatgpt"
import { meta as medicalPracticesMeta, Body as MedicalPracticesBody } from "./how-medical-practices-get-recommended-by-ai"
import { meta as vsZiptieMeta, Body as VsZiptieBody } from "./agent-winnie-vs-ziptie"
import { meta as crawlerLogsMeta, Body as CrawlerLogsBody } from "./ai-crawlers-in-server-logs"
import { meta as aiSearchOptGuideMeta, Body as AiSearchOptGuideBody } from "./ai-search-optimization-guide"
import { meta as flooringMeta, Body as FlooringBody } from "./how-flooring-companies-get-recommended-by-ai"
import { meta as localSeoAiMeta, Body as LocalSeoAiBody } from "./local-seo-for-ai-search"

// Registry of blog posts. To add a post: create a new module in this folder
// exporting `meta` + `Body`, then add it here.
export const POSTS: Post[] = [
  { meta: studyMeta, Body: StudyBody },
  { meta: vsAgenciesMeta, Body: VsAgenciesBody },
  { meta: vsYextMeta, Body: VsYextBody },
  { meta: vsBrightLocalMeta, Body: VsBrightLocalBody },
  { meta: agentToolsMeta, Body: AgentToolsBody },
  { meta: seoAeoGeoMeta, Body: SeoAeoGeoBody },
  { meta: enginesLocalMeta, Body: EnginesLocalBody },
  { meta: whatIsAeoMeta, Body: WhatIsAeoBody },
  { meta: chatgptMeta, Body: ChatgptBody },
  { meta: isAeoRealMeta, Body: IsAeoRealBody },
  { meta: checklistMeta, Body: ChecklistBody },
  { meta: perplexityMeta, Body: PerplexityBody },
  { meta: schemaMeta, Body: SchemaBody },
  { meta: localServiceMeta, Body: LocalServiceBody },
  { meta: restaurantsMeta, Body: RestaurantsBody },
  { meta: saasMeta, Body: SaasBody },
  { meta: aeoVsSeoMeta, Body: AeoVsSeoBody },
  { meta: llmsTxtMeta, Body: LlmsTxtBody },
  { meta: chatgptSaysMeta, Body: ChatgptSaysBody },
  { meta: bestToolsMeta, Body: BestToolsBody },
  { meta: aiOverviewsLocalMeta, Body: AiOverviewsLocalBody },
  { meta: dentistsMeta, Body: DentistsBody },
  { meta: hvacPlumbingMeta, Body: HvacPlumbingBody },
  { meta: blueLinkMeta, Body: BlueLinkBody },
  { meta: lawFirmsMeta, Body: LawFirmsBody },
  { meta: medSpasMeta, Body: MedSpasBody },
  { meta: zeroClickMeta, Body: ZeroClickBody },
  { meta: agencyWorthItMeta, Body: AgencyWorthItBody },
  { meta: askingChatgptFirstMeta, Body: AskingChatgptFirstBody },
  { meta: reviewsAiVisibilityMeta, Body: ReviewsAiVisibilityBody },
  { meta: aiOverviewsAnsweringMeta, Body: AiOverviewsAnsweringBody },
  { meta: aiSearchStatsMeta, Body: AiSearchStatsBody },
  { meta: seoToAeoPlaybookMeta, Body: SeoToAeoPlaybookBody },
  { meta: realEstateMeta, Body: RealEstateBody },
  { meta: entitySeoMeta, Body: EntitySeoBody },
  { meta: geminiMeta, Body: GeminiBody },
  { meta: aeoVsGeoMeta, Body: AeoVsGeoBody },
  { meta: claudeEngineMeta, Body: ClaudeEngineBody },
  { meta: aeoTimelineMeta, Body: AeoTimelineBody },
  { meta: aiCrawlersMeta, Body: AiCrawlersBody },
  { meta: trackAiTrafficMeta, Body: TrackAiTrafficBody },
  { meta: answerVarianceMeta, Body: AnswerVarianceBody },
  { meta: redditMeta, Body: RedditBody },
  { meta: jsRenderingMeta, Body: JsRenderingBody },
  { meta: accountantsMeta, Body: AccountantsBody },
  { meta: quotableContentMeta, Body: QuotableContentBody },
  { meta: vetsMeta, Body: VetsBody },
  { meta: fixWrongAiMeta, Body: FixWrongAiBody },
  { meta: autoRepairMeta, Body: AutoRepairBody },
  { meta: backlinksMeta, Body: BacklinksBody },
  { meta: multiLocationMeta, Body: MultiLocationBody },
  { meta: bestOfListsMeta, Body: BestOfListsBody },
  { meta: gymsMeta, Body: GymsBody },
  { meta: copilotMeta, Body: CopilotBody },
  { meta: competitorMeta, Body: CompetitorBody },
  { meta: ecommerceMeta, Body: EcommerceBody },
  { meta: wikipediaMeta, Body: WikipediaBody },
  { meta: freshnessMeta, Body: FreshnessBody },
  { meta: gbpAnswersMeta, Body: GbpAnswersBody },
  { meta: pressReleasesMeta, Body: PressReleasesBody },
  { meta: hotelsMeta, Body: HotelsBody },
  { meta: videoMeta, Body: VideoBody },
  { meta: advisorsMeta, Body: AdvisorsBody },
  { meta: pricingPagesMeta, Body: PricingPagesBody },
  { meta: therapistsMeta, Body: TherapistsBody },
  { meta: eeatMeta, Body: EeatBody },
  { meta: weddingMeta, Body: WeddingBody },
  { meta: directoriesMeta, Body: DirectoriesBody },
  { meta: roofingMeta, Body: RoofingBody },
  { meta: pdfsImagesMeta, Body: PdfsImagesBody },
  { meta: salonsMeta, Body: SalonsBody },
  { meta: socialProfilesMeta, Body: SocialProfilesBody },
  { meta: chiropractorsMeta, Body: ChiropractorsBody },
  { meta: paidAdsMeta, Body: PaidAdsBody },
  { meta: mspsMeta, Body: MspsBody },
  { meta: insuranceMeta, Body: InsuranceBody },
  { meta: comparisonPagesMeta, Body: ComparisonPagesBody },
  { meta: aeoCostMeta, Body: AeoCostBody },
  { meta: staffingMeta, Body: StaffingBody },
  { meta: moversMeta, Body: MoversBody },
  { meta: cityPagesMeta, Body: CityPagesBody },
  { meta: landscapingMeta, Body: LandscapingBody },
  { meta: citedSourcesMeta, Body: CitedSourcesBody },
  { meta: pestControlMeta, Body: PestControlBody },
  { meta: aiWrittenContentMeta, Body: AiWrittenContentBody },
  { meta: homeCareMeta, Body: HomeCareBody },
  { meta: brandMentionsMeta, Body: BrandMentionsBody },
  { meta: dealershipsMeta, Body: DealershipsBody },
  { meta: pageSpeedMeta, Body: PageSpeedBody },
  { meta: solarMeta, Body: SolarBody },
  { meta: newSiteMeta, Body: NewSiteBody },
  { meta: cleaningMeta, Body: CleaningBody },
  { meta: trainingRetrievalMeta, Body: TrainingRetrievalBody },
  { meta: electriciansMeta, Body: ElectriciansBody },
  { meta: faqPagesMeta, Body: FaqPagesBody },
  { meta: profoundPeecMeta, Body: ProfoundPeecBody },
  { meta: kwResearchMeta, Body: KwResearchBody },
  { meta: propertyMgrsMeta, Body: PropertyMgrsBody },
  { meta: ahrefsSemrushMeta, Body: AhrefsSemrushBody },
  { meta: measureAiVisMeta, Body: MeasureAiVisBody },
  { meta: citationShareMeta, Body: CitationShareBody },
  { meta: otterlyPeecMeta, Body: OtterlyPeecBody },
  { meta: aioSourcesMeta, Body: AioSourcesBody },
  { meta: whatIsGeoMeta, Body: WhatIsGeoBody },
  { meta: vsSemrushMeta, Body: VsSemrushBody },
  { meta: aiModeMeta, Body: AiModeBody },
  { meta: contractorsMeta, Body: ContractorsBody },
  { meta: vsAthenaMeta, Body: VsAthenaBody },
  { meta: aiAgentsSiteMeta, Body: AiAgentsSiteBody },
  { meta: answerEngineMeta, Body: AnswerEngineBody },
  { meta: vsScrunchMeta, Body: VsScrunchBody },
  { meta: wordpressAiMeta, Body: WordpressAiBody },
  { meta: llmSeoMeta, Body: LlmSeoBody },
  { meta: vsProfoundMeta, Body: VsProfoundBody },
  { meta: shopifyAiMeta, Body: ShopifyAiBody },
  { meta: locksmithsMeta, Body: LocksmithsBody },
  { meta: vsWritesonicMeta, Body: VsWritesonicBody },
  { meta: webflowAiMeta, Body: WebflowAiBody },
  { meta: queryFanOutMeta, Body: QueryFanOutBody },
  { meta: vsSurferMeta, Body: VsSurferBody },
  { meta: chatgptBingMeta, Body: ChatgptBingBody },
  { meta: physioMeta, Body: PhysioBody },
  { meta: aiSeoAgentsMeta, Body: AiSeoAgentsBody },
  { meta: originalResearchMeta, Body: OriginalResearchBody },
  { meta: daycaresMeta, Body: DaycaresBody },
  { meta: vsRankscaleMeta, Body: VsRankscaleBody },
  { meta: aiVisAuditMeta, Body: AiVisAuditBody },
  { meta: groundingMeta, Body: GroundingBody },
  { meta: vsLlmrefsMeta, Body: VsLlmrefsBody },
  { meta: aboutPageMeta, Body: AboutPageBody },
  { meta: promptTrackingMeta, Body: PromptTrackingBody },
  { meta: vsOtterlyMeta, Body: VsOtterlyBody },
  { meta: multilingualMeta, Body: MultilingualBody },
  { meta: optometristsMeta, Body: OptometristsBody },
  { meta: hubspotGraderMeta, Body: HubspotGraderBody },
  { meta: topicalAuthorityMeta, Body: TopicalAuthorityBody },
  { meta: mortgageBrokersMeta, Body: MortgageBrokersBody },
  { meta: vsSearchAtlasMeta, Body: VsSearchAtlasBody },
  { meta: nearMeMeta, Body: NearMeBody },
  { meta: funeralHomesMeta, Body: FuneralHomesBody },
  { meta: vsPeecMeta, Body: VsPeecBody },
  { meta: bingAiPerfMeta, Body: BingAiPerfBody },
  { meta: tutoringMeta, Body: TutoringBody },
  { meta: bestSmallBizMeta, Body: BestSmallBizBody },
  { meta: servicePageMeta, Body: ServicePageBody },
  { meta: preferredSourcesMeta, Body: PreferredSourcesBody },
  { meta: vsBirdeyeMeta, Body: VsBirdeyeBody },
  { meta: indexNowMeta, Body: IndexNowBody },
  { meta: paintersMeta, Body: PaintersBody },
  { meta: freeCheckersMeta, Body: FreeCheckersBody },
  { meta: gscGenAiMeta, Body: GscGenAiBody },
  { meta: aioOptOutMeta, Body: AioOptOutBody },
  { meta: vsGoodieMeta, Body: VsGoodieBody },
  { meta: vsLocalFalconMeta, Body: VsLocalFalconBody },
  { meta: bingPlacesMeta, Body: BingPlacesBody },
  { meta: bingGroundingMeta, Body: BingGroundingBody },
  { meta: duplicateContentMeta, Body: DuplicateContentBody },
  { meta: garageDoorsMeta, Body: GarageDoorsBody },
  { meta: vsSeRankingMeta, Body: VsSeRankingBody },
  { meta: appleBizConnectMeta, Body: AppleBizConnectBody },
  { meta: petGroomersMeta, Body: PetGroomersBody },
  { meta: vsAhrefsMeta, Body: VsAhrefsBody },
  { meta: caseStudyPagesMeta, Body: CaseStudyPagesBody },
  { meta: treeServiceMeta, Body: TreeServiceBody },
  { meta: vsConductorMeta, Body: VsConductorBody },
  { meta: knowledgePanelMeta, Body: KnowledgePanelBody },
  { meta: poolServiceMeta, Body: PoolServiceBody },
  { meta: vsYoastMeta, Body: VsYoastBody },
  { meta: internalLinkingMeta, Body: InternalLinkingBody },
  { meta: whatIsAiVisMeta, Body: WhatIsAiVisBody },
  { meta: vsGaugeMeta, Body: VsGaugeBody },
  { meta: cloudflareAiMeta, Body: CloudflareAiBody },
  { meta: junkRemovalMeta, Body: JunkRemovalBody },
  { meta: yelpChatgptMeta, Body: YelpChatgptBody },
  { meta: alphaaVsMozMeta, Body: AlphaaVsMozBody },
  { meta: towingMeta, Body: TowingBody },
  { meta: alphaaVsKnowatoaMeta, Body: AlphaaVsKnowatoaBody },
  { meta: xmlSitemapMeta, Body: XmlSitemapBody },
  { meta: applianceRepairMeta, Body: ApplianceRepairBody },
  { meta: vsPromptmonitorMeta, Body: VsPromptmonitorBody },
  { meta: homepageAiMeta, Body: HomepageAiBody },
  { meta: selfStorageMeta, Body: SelfStorageBody },
  { meta: vsTrakkrMeta, Body: VsTrakkrBody },
  { meta: claudeBraveMeta, Body: ClaudeBraveBody },
  { meta: interiorDesignersMeta, Body: InteriorDesignersBody },
  { meta: vsAiclicksMeta, Body: VsAiclicksBody },
  { meta: titleMetaMeta, Body: TitleMetaBody },
  { meta: photographersMeta, Body: PhotographersBody },
  { meta: vsRankPromptMeta, Body: VsRankPromptBody },
  { meta: headingsMeta, Body: HeadingsBody },
  { meta: homeInspectorsMeta, Body: HomeInspectorsBody },
  { meta: vsNightwatchMeta, Body: VsNightwatchBody },
  { meta: claimChatgptMeta, Body: ClaimChatgptBody },
  { meta: medicalPracticesMeta, Body: MedicalPracticesBody },
  { meta: vsZiptieMeta, Body: VsZiptieBody },
  { meta: crawlerLogsMeta, Body: CrawlerLogsBody },
  { meta: aiSearchOptGuideMeta, Body: AiSearchOptGuideBody },
  { meta: flooringMeta, Body: FlooringBody },
  { meta: localSeoAiMeta, Body: LocalSeoAiBody },
]

// Every post's hero / og:image is its generated colour-system title cover
// (scripts/blog-covers.mjs → public/blog-covers/<slug>.jpg). No stock or AI images.
const COVERED: Post[] = POSTS.map((p) => ({
  ...p,
  meta: {
    ...p.meta,
    image: { src: `/blog-covers/${p.meta.slug}.jpg`, alt: p.meta.title, width: 1200, height: 675 },
  },
}))

export function getAllPosts(): Post[] {
  return [...COVERED].sort((a, b) => (a.meta.date < b.meta.date ? 1 : -1))
}

export function getPost(slug: string): Post | undefined {
  return COVERED.find((p) => p.meta.slug === slug)
}

export type { Post, PostMeta } from "./types"

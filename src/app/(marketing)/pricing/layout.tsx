import { plans, billingFaqs } from "./pricing-data"
import { pageMeta } from "@/lib/seo"
import { planOffer } from "@/lib/seo-offers"

// page.tsx is a client component (the monthly/annual toggle needs state), and
// client components can't export metadata — hence this layout.
export const metadata = pageMeta({
  title: "Pricing: AI Marketing Agent from $299/month, no contracts",
  description:
    "Agent Winnie is an AI agent that runs your marketing: AI search from $299/month, everything except ads on Pro at $599 (social, Google posts, reviews, email, lead tracking), and Google and Meta ads on Growth at $999 (early access). Month to month or 15% off yearly, instead of agency retainers that often run $1,000+ a month.",
  path: "/pricing",
})

const productSchema = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Agent Winnie",
  description: "An AI agent that runs a small business’s marketing: AI search (ChatGPT, Gemini, Claude, Perplexity) on every plan; social media, Google posts on your Google Business Profile listing, review replies, email and lead tracking on the Pro plan; Google and Meta ads on the Growth plan (early access). Month to month, no contract, or 15% off billed yearly.",
  brand: { "@type": "Brand", name: "Agent Winnie" },
  url: "https://agentwinnie.ai/pricing",
  offers: plans.map((p) => planOffer(p.key, { description: p.description })),
}

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: billingFaqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      {children}
    </>
  )
}

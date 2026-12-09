import Link from "next/link"
import { ClerkProvider } from "@clerk/nextjs"
import { clerkAppearance } from "@/lib/clerk-appearance"
import "./auth.css"

// Login/signup must never appear in search results. noindex (not a robots.txt
// block) so Google can crawl the page, see the tag and drop the indexed URL.
export const metadata = { robots: { index: false, follow: false } }

// Clerk's browser SDK is mounted here rather than in the root layout so that
// marketing visitors never download it. <SignIn>/<SignUp> need the provider.
// The mark is the orb (.ag-orb, agent.css), same as the site header and /start.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider appearance={clerkAppearance} signInUrl="/login" signUpUrl="/signup" signInFallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/onboarding">
      <div data-theme="light" data-brand="blue" className="au">
        <Link href="/" className="au__brand">
          <span className="ag-orb" aria-hidden="true" />
          agent winnie
        </Link>
        {children}
      </div>
    </ClerkProvider>
  )
}

import { notFound } from "next/navigation"

// Any /dashboard address with no page of its own shows the workspace's own "can't find that page"
// (app/(dashboard)/not-found.tsx) inside the shell, instead of the public 404.
export default function MissingDashboardPage() {
  notFound()
}

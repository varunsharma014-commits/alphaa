// A request that always ends: after `ms` it gives up and says so, so no button spins without end.
export const TIMEOUT_PUBLISH = 90_000
export const SLOW_PUBLISH = "I’m checking it against other pages first. This can take a minute."

export async function fetchWithin(url: string, init: RequestInit, ms: number): Promise<{ res: Response | null; timedOut: boolean }> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try {
    return { res: await fetch(url, { ...init, signal: ctl.signal }), timedOut: false }
  } catch (e) {
    return { res: null, timedOut: ctl.signal.aborted && (e as { name?: string } | null)?.name === "AbortError" }
  } finally {
    clearTimeout(timer)
  }
}

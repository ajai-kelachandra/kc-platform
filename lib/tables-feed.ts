/**
 * One shared fetch of /api/restaurant/tables. The order alerts and the page on screen both poll it,
 * so calls made at nearly the same time share one request, and a result a few seconds old is reused.
 */
const FRESH_MS = 6000

type Feed = { ok: boolean; body: any }

let inFlight: Promise<Feed> | null = null
let last: { at: number; feed: Feed } | null = null

/** Call after a change is saved elsewhere, so the next read is not the old copy. */
export function forgetTables() {
  last = null
}

/** Pass force after saving a change, so the new data is read instead of the saved copy. */
export function fetchTables(force = false): Promise<Feed> {
  if (!force && last && Date.now() - last.at < FRESH_MS) return Promise.resolve(last.feed)
  if (inFlight) return inFlight

  inFlight = fetch("/api/restaurant/tables", { cache: "no-store" })
    .then(async (res) => {
      const feed = { ok: res.ok, body: await res.json().catch(() => null) }
      if (feed.ok) last = { at: Date.now(), feed }
      return feed
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

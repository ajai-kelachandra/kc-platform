"use client"

import { useEffect, useRef } from "react"

/**
 * Runs `run` now, then again every `ms` milliseconds while the tab is on screen.
 *
 * - `hiddenMs` is the pace while the tab is in the background. A number keeps checking at that pace
 *   (for screens that must still sound an alert). null stops completely until the tab is shown again,
 *   and then checks at once.
 * - The next check is planned only after the last one finished, so a slow answer never makes requests pile up.
 * - Changing `ms` changes the pace without an extra check.
 */
export function usePolling(run: () => unknown, ms: number, hiddenMs: number | null = null) {
  const latest = useRef(run)
  useEffect(() => {
    latest.current = run
  })

  // The first check, when the screen opens
  useEffect(() => {
    void latest.current()
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false
    const clear = () => {
      if (timer) clearTimeout(timer)
      timer = undefined
    }
    const schedule = () => {
      clear()
      if (stopped) return
      const delay = document.visibilityState === "hidden" ? hiddenMs : ms
      if (delay === null) return
      timer = setTimeout(async () => {
        try {
          await latest.current()
        } catch {} // The next check will try again
        schedule()
      }, delay)
    }
    const onVisibility = () => {
      clear()
      // Coming back to the tab shows fresh data at once
      if (document.visibilityState === "visible") void latest.current()
      schedule()
    }
    document.addEventListener("visibilitychange", onVisibility)
    schedule()
    return () => {
      stopped = true
      clear()
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [ms, hiddenMs])
}

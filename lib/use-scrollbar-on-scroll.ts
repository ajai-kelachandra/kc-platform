"use client"

import { useEffect } from "react"

/** Marks whatever is being scrolled, so its scrollbar shows until a moment after it stops. */
export function useScrollbarOnScroll() {
  useEffect(() => {
    const timers = new Map<Element, number>()
    const onScroll = (event: Event) => {
      const element = event.target instanceof Element ? event.target : document.documentElement
      element.classList.add("is-scrolling")
      window.clearTimeout(timers.get(element))
      timers.set(element, window.setTimeout(() => {
        element.classList.remove("is-scrolling")
        timers.delete(element)
      }, 800))
    }
    // Scroll events do not bubble, so they are caught on the way down
    document.addEventListener("scroll", onScroll, true)
    return () => {
      document.removeEventListener("scroll", onScroll, true)
      timers.forEach((timer, element) => {
        window.clearTimeout(timer)
        element.classList.remove("is-scrolling")
      })
    }
  }, [])
}

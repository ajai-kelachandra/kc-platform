"use client"

import { useEffect, useRef, useState } from "react"

/** The steps appear one after another, once, the first time they are scrolled into view. */
export function StepsList({ className, children }: { className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLOListElement>(null)
  const [play, setPlay] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setPlay(true)
        observer.disconnect()
      },
      { threshold: 0.3 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <ol ref={ref} data-play={play || undefined} className={className}>
      {children}
    </ol>
  )
}

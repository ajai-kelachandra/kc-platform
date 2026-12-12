"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { CircleCheck, Circle } from "lucide-react"
import { BUTTON, PANEL, PanelTitle } from "@/components/restaurant-admin/ui"

const STEPS = [
  { key: "profile", label: "Add your restaurant description", href: "/admin/branches" },
  { key: "hours", label: "Set opening hours", href: "/admin/branches" },
  { key: "dish", label: "Add a dish that is available", href: "/admin/menu" },
  { key: "table", label: "Create a table and print its code", href: "/admin/tables" },
  { key: "settings", label: "Review tax and ordering settings", href: "/admin/settings" },
]

/** What is left to set up, worked out from real data. Hidden once everything is done. */
export function SetupChecklist() {
  const [done, setDone] = useState<Record<string, boolean> | null>(null)

  const isInGuide = usePathname() === "/admin/onboarding"

  useEffect(() => {
    fetch("/api/restaurant/profile", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => setDone(body?.data.setup ?? null))
      .catch(() => {})
  }, [])

  const count = done ? STEPS.filter((s) => done[s.key]).length : 0
  if (!done || count === STEPS.length) return null

  return (
    <section className={PANEL}>
      <PanelTitle title="Finish setting up" hint={`${count} of ${STEPS.length} done`}>
        {!isInGuide && (
          <Link href="/admin/onboarding" className={BUTTON}>Continue setup</Link>
        )}
      </PanelTitle>
      <ul className="grid gap-2 sm:grid-cols-2">
        {STEPS.map((step) => (
          <li key={step.key}>
            <Link href={step.href} className={`flex items-center gap-2 text-xs hover:underline ${done[step.key] ? "text-zinc-400" : "text-zinc-900"}`}>
              {done[step.key] ? <CircleCheck className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4" />}
              {step.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

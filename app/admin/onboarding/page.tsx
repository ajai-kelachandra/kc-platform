"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { Check } from "lucide-react"
import RestaurantStep from "@/app/admin/branches/page"
import SettingsStep from "@/app/admin/settings/page"
import MenuStep from "@/app/admin/menu/page"
import TablesStep from "@/app/admin/tables/page"
import StaffStep from "@/app/admin/staff/page"
import { SetupChecklist } from "@/components/restaurant-admin/setup-checklist"
import { BUTTON, PANEL, SOFT, PanelTitle } from "@/components/restaurant-admin/ui"

// Each step shows the real screen, so what is entered here is saved as it is entered
const STEPS = [
  { title: "Restaurant", help: "Add your logo and description, check your branch and set its opening hours.", needs: ["profile", "hours"], Screen: RestaurantStep },
  { title: "Ordering", help: "Check tax and service charge, then press Save settings.", needs: ["settings"], Screen: SettingsStep },
  { title: "Menu", help: "Add a category and your first dish. You can add the rest later.", needs: ["dish"], Screen: MenuStep },
  { title: "Tables & QR", help: "Create a table and print its code.", needs: ["table"], Screen: TablesStep },
  { title: "Staff", help: "Optional. Add the people who work with you.", needs: [], Screen: StaffStep },
  { title: "Finish", help: "Check that everything needed for ordering is ready.", needs: [], Screen: null },
]

export default function RestaurantOnboardingPage() {
  const [done, setDone] = useState<Record<string, boolean> | null>(null)
  const [step, setStep] = useState<number | null>(null)

  const load = useCallback(async () => {
    const res = await fetch("/api/restaurant/profile", { cache: "no-store" }).catch(() => null)
    const body = res?.ok ? await res.json().catch(() => null) : null
    const setup: Record<string, boolean> = body?.data.setup ?? {}
    setDone(setup)
    return setup
  }, [])

  // Opens at the first step still to be done, so setup can be resumed
  useEffect(() => {
    load().then((setup) => {
      const first = STEPS.findIndex((s) => s.needs.some((key) => !setup[key]))
      setStep(first === -1 ? STEPS.length - 1 : first)
    })
  }, [load])

  if (!done || step === null) return <p className="text-xs text-zinc-500">Loading...</p>

  const go = (index: number) => {
    setStep(index)
    load()
  }
  const isDone = (needs: string[]) => needs.length > 0 && needs.every((key) => done[key])
  const ready = STEPS.every((s) => s.needs.every((key) => done[key]))
  const { title, help, Screen } = STEPS[step]

  return (
    <div className="space-y-5">
      <section className={PANEL}>
        <PanelTitle title="Set up your restaurant" hint={help}>
          <Link href="/admin/orders" className={SOFT}>Finish later</Link>
        </PanelTitle>
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((s, index) => (
            <li key={s.title}>
              <button
                onClick={() => go(index)}
                aria-current={index === step ? "step" : undefined}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs ${index === step ? "bg-black !text-white" : "bg-white text-zinc-700"}`}
              >
                {isDone(s.needs) ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-label="Done" /> : <span>{index + 1}</span>}
                {s.title}
              </button>
            </li>
          ))}
        </ol>
      </section>

      {Screen ? (
        <Screen />
      ) : (
        <>
          <SetupChecklist />
          {ready && (
            <section className={PANEL}>
              <PanelTitle title="Your restaurant is ready" hint="Start a session on a table, then guests can scan its code and order." />
              <Link href="/admin/orders" className={BUTTON}>Go to orders</Link>
            </section>
          )}
        </>
      )}

      <div className="flex justify-between">
        <button onClick={() => go(step - 1)} disabled={step === 0} className={`${SOFT} disabled:opacity-40`}>Back</button>
        {step < STEPS.length - 1 && (
          <button onClick={() => go(step + 1)} className={BUTTON} aria-label={`Continue after ${title}`}>Continue</button>
        )}
      </div>
    </div>
  )
}

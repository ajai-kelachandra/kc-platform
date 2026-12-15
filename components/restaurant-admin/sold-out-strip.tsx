"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Ban } from "lucide-react"
import { usePolling } from "@/lib/use-polling"
import { showAlert } from "@/components/ui/app-dialogs"

type Dish = { id: string; name: string; is_available: boolean }

/** Tells the dialog and the strip to reload after either changes a dish */
export const AVAILABILITY_EVENT = "dish-availability-changed"

const SHOWN = 6

/** A notice above the page listing dishes that are sold out, with one tap to put each back on. */
export function SoldOutStrip() {
  const [soldOut, setSoldOut] = useState<Dish[]>([])
  const [fresh, setFresh] = useState<string[]>([])
  const [changing, setChanging] = useState<string[]>([])
  // Ids seen on the previous check; null until the first one, so opening the page flags nothing
  const known = useRef<Set<string> | null>(null)

  const load = useCallback(() => {
    return fetch("/api/restaurant/menu", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return
        const items: Dish[] = (await res.json()).data.items
        const list = items.filter((d) => !d.is_available)
        // Dishes another staff member just switched off are highlighted until the next check
        const before = known.current
        setFresh(before ? list.filter((d) => !before.has(d.id)).map((d) => d.id) : [])
        known.current = new Set(list.map((d) => d.id))
        setSoldOut(list)
      })
      .catch(() => {}) // The strip is a convenience; the next check tries again
  }, [])

  usePolling(load, 30000)

  useEffect(() => {
    window.addEventListener(AVAILABILITY_EVENT, load)
    return () => window.removeEventListener(AVAILABILITY_EVENT, load)
  }, [load])

  const putBack = async (dish: Dish) => {
    setChanging((c) => [...c, dish.id])
    const res = await fetch("/api/restaurant/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setAvailability", id: dish.id, is_available: true }),
    }).catch(() => null)
    if (res?.ok) await load()
    else showAlert((await res?.json().catch(() => null))?.error || "No connection. Please try again.", "Not saved")
    setChanging((c) => c.filter((id) => id !== dish.id))
  }

  if (!soldOut.length) return null
  const shown = soldOut.slice(0, SHOWN)

  return (
    <section aria-label="Sold out dishes" className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-900">
      <p role="status" className="flex items-center gap-1.5 font-medium">
        <Ban className="h-3.5 w-3.5" /> {soldOut.length} {soldOut.length === 1 ? "dish is" : "dishes are"} sold out
        {fresh.length > 0 && <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">New</span>}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {shown.map((dish) => (
          <li key={dish.id}>
            <button
              disabled={changing.includes(dish.id)}
              onClick={() => putBack(dish)}
              title="Tap to put back on the menu"
              className={`rounded-lg px-2 py-1 text-[11px] hover:bg-white disabled:opacity-50 ${fresh.includes(dish.id) ? "bg-rose-200 font-semibold" : "bg-white/70"}`}
            >
              {dish.name} <span className="text-rose-600">· back on</span>
            </button>
          </li>
        ))}
        {soldOut.length > SHOWN && <li className="px-1 py-1 text-[11px]">+{soldOut.length - SHOWN} more</li>}
      </ul>
    </section>
  )
}

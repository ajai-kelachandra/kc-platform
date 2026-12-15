"use client"

import { useCallback, useState } from "react"
import { Ban } from "lucide-react"
import { AVAILABILITY_EVENT } from "@/components/restaurant-admin/sold-out-strip"
import { SOFT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Dish = { id: string; name: string; category_id: string; is_available: boolean }
type Category = { id: string; name: string }

/** A button that opens a quick list for marking dishes sold out or back on, for any staff role. */
export function DishAvailability() {
  const [open, setOpen] = useState(false)
  const [dishes, setDishes] = useState<Dish[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [query, setQuery] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [changing, setChanging] = useState<string[]>([])

  const load = useCallback(() => {
    return fetch("/api/restaurant/menu", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setDishes(body.data.items)
        setCategories(body.data.categories)
        setError(null)
        setLoaded(true)
      })
      .catch((err: Error) => setError(err.message || "Could not load the dishes"))
  }, [])

  const show = (next: boolean) => {
    setOpen(next)
    if (next) {
      setQuery("")
      load() // Always fresh, another staff member may have changed something
    }
  }

  const toggle = async (dish: Dish) => {
    const available = !dish.is_available
    setChanging((c) => [...c, dish.id])
    const res = await fetch("/api/restaurant/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setAvailability", id: dish.id, is_available: available }),
    }).catch(() => null)
    if (res?.ok) {
      setDishes((current) => current.map((d) => (d.id === dish.id ? { ...d, is_available: available } : d)))
      window.dispatchEvent(new Event(AVAILABILITY_EVENT))
    } else {
      const body = await res?.json().catch(() => null)
      showAlert(body?.error || "No connection. Please try again.", "Not saved")
    }
    setChanging((c) => c.filter((id) => id !== dish.id))
  }

  const soldOut = dishes.filter((d) => !d.is_available).length
  const text = query.trim().toLowerCase()
  // Sold-out dishes first, so they are easy to switch back on
  const shown = dishes
    .filter((d) => !text || d.name.toLowerCase().includes(text))
    .sort((a, b) => Number(a.is_available) - Number(b.is_available) || a.name.localeCompare(b.name))

  return (
    <>
      <button onClick={() => show(true)} className={SOFT}>
        <Ban className="h-3.5 w-3.5" /> Sold out{loaded && soldOut > 0 ? ` (${soldOut})` : ""}
      </button>
      <Dialog open={open} onOpenChange={show}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-3 rounded-xl p-5 sm:max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="text-sm font-bold text-zinc-900">Dish availability</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">A sold-out dish leaves the guest menu within a few seconds.</DialogDescription>
          </DialogHeader>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dishes"
            aria-label="Search dishes"
            className="h-10 w-full rounded-xl bg-zinc-100 px-3 text-base placeholder:text-xs"
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {error && <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">{error}</p>}
            {!error && !loaded && <p className="py-6 text-center text-xs text-zinc-500">Loading...</p>}
            {loaded && shown.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">No dishes found.</p>}
            <ul className="divide-y divide-zinc-100">
              {shown.map((dish) => (
                <li key={dish.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className={`truncate text-sm ${dish.is_available ? "text-zinc-900" : "text-zinc-400 line-through"}`}>{dish.name}</p>
                    <p className="text-[11px] text-zinc-500">{categories.find((c) => c.id === dish.category_id)?.name}</p>
                  </div>
                  <button
                    disabled={changing.includes(dish.id)}
                    onClick={() => toggle(dish)}
                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${
                      dish.is_available ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {dish.is_available ? "Available" : "Sold out"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Maximize, Printer } from "lucide-react"
import { printKot } from "@/lib/print-kot"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { Skeleton, SOFT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { chime } from "@/lib/chime"
import { DishAvailability } from "@/components/restaurant-admin/dish-availability"

type Order = {
  id: string
  number?: number | null
  status: string
  createdAt: string
  notes: string | null
  table: string
  items: { name: string; quantity: number }[]
}

// The three sections, and what one tap on a ticket in each does next
const COLUMNS = [
  { title: "New", line: "border-zinc-900", badge: "bg-zinc-900 text-white", statuses: ["NEW", "ACCEPTED"], next: "PREPARING", action: "Start", button: "bg-zinc-900 text-white" },
  { title: "Preparing", line: "border-amber-400", badge: "bg-amber-300 text-zinc-900", statuses: ["PREPARING"], next: "READY", action: "Ready", button: "bg-amber-300 text-zinc-900" },
  { title: "Ready", line: "border-emerald-600", badge: "bg-emerald-600 text-white", statuses: ["READY"], next: "SERVED", action: "Served", button: "bg-emerald-600 text-white" },
]
// An order waiting longer than this is marked as late
const LATE_MINUTES = 15
// The torn lower edge of a paper ticket
const TORN = "polygon(0 0,100% 0,100% 100%,95% calc(100% - 7px),90% 100%,85% calc(100% - 7px),80% 100%,75% calc(100% - 7px),70% 100%,65% calc(100% - 7px),60% 100%,55% calc(100% - 7px),50% 100%,45% calc(100% - 7px),40% 100%,35% calc(100% - 7px),30% 100%,25% calc(100% - 7px),20% 100%,15% calc(100% - 7px),10% 100%,5% calc(100% - 7px),0 100%)"

export default function RestaurantKitchenPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  // When the list was last loaded, which waiting times are counted from
  const [now, setNow] = useState(0)
  // Owners and managers get the popup and its sound; a kitchen login only has this screen
  const restaurant = useRestaurant()
  const isKitchenLogin = restaurant?.role === "KITCHEN"
  const restaurantName = restaurant?.restaurant.name ?? ""
  const known = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!orders) return
    const waiting = orders.filter((o) => o.status === "NEW" || o.status === "ACCEPTED").map((o) => o.id)
    if (isKitchenLogin && known.current && waiting.some((id) => !known.current!.has(id))) chime()
    known.current = new Set([...(known.current ?? []), ...waiting])
  }, [orders, isKitchenLogin])

  const load = useCallback(() => {
    return fetch("/api/restaurant/kitchen", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setOrders(body.data)
        setNow(Date.now())
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Could not load orders"))
  }, [])

  // The kitchen sounds an alert for new orders, so it keeps the same pace in a background tab
  const live = useLive(restaurant ? `restaurant:${restaurant.restaurant.id}` : null, load)
  usePolling(load, live ? 30000 : 5000, live ? 30000 : 5000)

  const move = async (id: string, status: string) => {
    setSavingId(id)
    const res = await fetch("/api/restaurant/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setOrderStatus", orderId: id, status }),
    }).catch(() => null)
    if (!res?.ok) {
      const body = await res?.json().catch(() => null)
      showAlert(body?.error || "The order could not be updated.", "Not saved")
    }
    await load()
    setSavingId(null)
  }

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Kitchen" subtitle="Oldest orders first. This screen refreshes by itself.">
        <DishAvailability />
        <button onClick={() => document.documentElement.requestFullscreen?.()} className={SOFT}>
          <Maximize className="h-3.5 w-3.5" /> Full screen
        </button>
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          Could not load orders: {error}
        </p>
      )}

      <div className="grid items-start gap-3 md:grid-cols-3">
        {COLUMNS.map((column) => {
          const list = (orders ?? []).filter((o) => column.statuses.includes(o.status))
          return (
            <section key={column.title} className="space-y-3">
              <h2 className={`flex items-center gap-2 border-b-2 px-1 pb-2 text-sm font-semibold text-zinc-900 ${column.line}`}>
                {column.title}
                <span className={`min-w-6 rounded-full px-1.5 text-center text-xs tabular-nums ${column.badge}`}>{list.length}</span>
              </h2>
              {!orders && !error && <Skeleton className="h-32" />}
              {orders && list.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">Nothing here.</p>}
              <ol className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] items-start gap-2">
                {list.map((order) => {
                  const minutes = Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 60000))
                  const late = minutes >= LATE_MINUTES && order.status !== "READY"
                  return (
                    <li key={order.id} className="bg-white px-3 pb-4 pt-2.5 font-mono text-zinc-900" style={{ clipPath: TORN }}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-2xl font-bold leading-none">{order.table}</h3>
                        <span className={`text-[11px] tabular-nums ${late ? "rounded bg-red-600 px-1 font-bold text-white" : "text-zinc-500"}`}>{minutes} min</span>
                      </div>
                      <p className="mt-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
                        Table{order.number ? ` · order ${order.number}` : ""}
                      </p>
                      <ul className="my-2 space-y-1 border-y border-dashed border-zinc-300 py-2">
                        {order.items.map((item, i) => (
                          <li key={i} className="flex gap-1.5 text-[13px] leading-snug">
                            <span className="shrink-0 font-bold tabular-nums">{item.quantity}×</span>
                            {item.name}
                          </li>
                        ))}
                      </ul>
                      {order.notes && <p className="mb-2 bg-yellow-100 px-1.5 py-1 text-xs">{order.notes}</p>}
                      <div className="flex gap-1.5 font-sans">
                        <button
                          onClick={() => printKot({ restaurant: restaurantName, table: order.table, number: order.number, createdAt: order.createdAt, notes: order.notes, items: order.items })}
                          aria-label={`Print ticket for table ${order.table}`}
                          title="Print kitchen ticket"
                          className="flex shrink-0 items-center rounded-md bg-zinc-100 px-2.5 text-zinc-600 hover:bg-zinc-200"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        <button
                          disabled={savingId === order.id}
                          onClick={() => move(order.id, column.next)}
                          className={`flex-1 rounded-md py-2 text-xs font-semibold disabled:opacity-50 ${column.button}`}
                        >
                          {column.action}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          )
        })}
      </div>
    </div>
  )
}

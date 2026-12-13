"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Maximize } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { BUTTON, PANEL, SOFT } from "@/components/restaurant-admin/ui"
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

const COLUMNS = [
  { title: "New", statuses: ["NEW", "ACCEPTED"], next: "PREPARING", action: "Start cooking", chip: "bg-rose-100 text-rose-700" },
  { title: "Preparing", statuses: ["PREPARING"], next: "READY", action: "Ready", chip: "bg-amber-100 text-amber-700" },
  { title: "Ready", statuses: ["READY"], next: "SERVED", action: "Served", chip: "bg-emerald-100 text-emerald-700" },
]
// An order waiting longer than this is marked as late
const LATE_MINUTES = 15

export default function RestaurantKitchenPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  // Owners and managers get the popup and its sound; a kitchen login only has this screen
  const isKitchenLogin = useRestaurant()?.role === "KITCHEN"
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
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Could not load orders"))
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load])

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
              <h2 className="flex items-center gap-2 rounded-xl bg-white/60 px-3 py-2 text-sm text-zinc-900">
                {column.title}
                <span className={`rounded-md px-2 text-xs ${column.chip}`}>{list.length}</span>
              </h2>
              {orders && list.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">Nothing here.</p>}
              {list.map((order) => {
                const minutes = Math.max(0, Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000))
                const late = minutes >= LATE_MINUTES && order.status !== "READY"
                return (
                  <article key={order.id} className={`${PANEL} space-y-3 ${late ? "!border-red-400" : ""}`}>
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-xl text-zinc-900">
                        Table {order.table}
                        {order.number && <span className="ml-2 text-sm text-zinc-500">Order {order.number}</span>}
                      </h3>
                      <span className={`text-xs tabular-nums ${late ? "font-semibold text-red-600" : "text-zinc-500"}`}>{minutes} min</span>
                    </div>
                    <ul className="space-y-1">
                      {order.items.map((item, i) => (
                        <li key={i} className="flex gap-2 text-base text-zinc-900">
                          <span className="w-8 shrink-0 font-semibold tabular-nums">{item.quantity} ×</span>
                          {item.name}
                        </li>
                      ))}
                    </ul>
                    {order.notes && <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">{order.notes}</p>}
                    <button disabled={savingId === order.id} onClick={() => move(order.id, column.next)} className={`${BUTTON} w-full !py-3 !text-sm`}>
                      {column.action}
                    </button>
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>
    </div>
  )
}

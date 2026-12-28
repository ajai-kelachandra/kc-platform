"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { chime } from "@/lib/chime"
import { fetchTables } from "@/lib/tables-feed"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"

/**
 * Sounds when a diner places an order or a table asks for something, on any admin page.
 * Nothing pops up: the floor screen marks the table, and opening the table shows the details.
 */
export function OrderAlerts() {
  const [ids, setIds] = useState<string[]>([])
  // Sounds once for each new order or request
  const sounded = useRef(new Set<string>())
  useEffect(() => {
    const fresh = ids.filter((id) => !sounded.current.has(id))
    fresh.forEach((id) => sounded.current.add(id))
    if (fresh.length) chime()
  }, [ids])

  const load = useCallback(() => {
    return fetchTables()
      .then(({ ok, body }) => {
        if (!ok || !body) return
        const orders = (body.data as { orders: { id: string; status: string }[] }[]).flatMap((t) => t.orders.filter((o) => o.status === "NEW"))
        setIds([...orders, ...((body.requests ?? []) as { id: string }[])].map((item) => item.id))
      })
      .catch(() => {}) // The next check will try again
  }, [])

  // Keeps the same pace in a background tab, so a new order still sounds while staff use another window
  const restaurantId = useRestaurant()?.restaurant.id
  const live = useLive(restaurantId ? `restaurant:${restaurantId}` : null, load)
  usePolling(load, live ? 30000 : 10000, live ? 30000 : 10000)

  return null
}

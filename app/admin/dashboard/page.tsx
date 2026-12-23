"use client"

import Link from "next/link"
import { useCallback, useState } from "react"
import { usePolling } from "@/lib/use-polling"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { IndianRupee, Receipt, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { PANEL, SOFT, PanelTitle, Skeleton, Stats } from "@/components/restaurant-admin/ui"
import { formatCurrency } from "@/lib/utils"

type Order = {
  id: string
  status: string
  total: number
  createdAt: string
  table: string
  items: { name: string; label: string; quantity: number; total: number }[]
}

const PERIODS = [
  { id: "today", label: "Today", days: 1 },
  { id: "week", label: "7 days", days: 7 },
  { id: "month", label: "30 days", days: 30 },
] as const

const STATUS_CHIP: Record<string, string> = {
  NEW: "bg-rose-100 text-rose-700",
  ACCEPTED: "bg-rose-100 text-rose-700",
  PREPARING: "bg-amber-100 text-amber-700",
  READY: "bg-emerald-100 text-emerald-700",
}

// One bar per hour for today, otherwise one per day
function chartData(orders: Order[], days: number) {
  const byHour = days === 1
  const key = (date: Date) =>
    byHour ? `${date.getHours()}:00` : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
  const now = new Date()
  const labels = byHour
    ? Array.from({ length: now.getHours() + 1 }, (_, hour) => `${hour}:00`)
    : Array.from({ length: days }, (_, i) => key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1 - i))))
  const totals = new Map(labels.map((label) => [label, 0]))
  for (const order of orders) {
    const label = key(new Date(order.createdAt))
    if (totals.has(label)) totals.set(label, totals.get(label)! + order.total)
  }
  return labels.map((label) => ({ label, sales: totals.get(label)! }))
}

export default function RestaurantDashboardPage() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("week")

  const load = useCallback(() => {
    return fetch("/api/restaurant/dashboard", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setOrders(body.data)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Could not load the figures"))
  }, [])

  // Figures only matter while someone is looking at them
  usePolling(load, 30000)

  const days = PERIODS.find((p) => p.id === period)!.days
  // Only worked out once orders have arrived, so the server never reads the clock
  let inPeriod: Order[] = []
  if (orders) {
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (days - 1))
    inPeriod = orders.filter((o) => new Date(o.createdAt) >= start)
  }

  const sales = inPeriod.reduce((sum, o) => sum + o.total, 0)
  const dishes = new Map<string, { quantity: number; total: number }>()
  for (const item of inPeriod.flatMap((o) => o.items)) {
    const dish = dishes.get(item.name) ?? { quantity: 0, total: 0 }
    dishes.set(item.name, { quantity: dish.quantity + item.quantity, total: dish.total + item.total })
  }
  const topDishes = [...dishes.entries()].sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 5)
  const dishesSold = [...dishes.values()].reduce((sum, d) => sum + d.quantity, 0)
  // Counted from all loaded orders, whatever period is chosen
  const openOrders = [
    { label: "New", statuses: ["NEW", "ACCEPTED"] },
    { label: "Preparing", statuses: ["PREPARING"] },
    { label: "Ready to serve", statuses: ["READY"] },
  ].map((group) => ({
    label: group.label,
    chip: STATUS_CHIP[group.statuses[0]],
    count: (orders ?? []).filter((o) => group.statuses.includes(o.status)).length,
  }))
  // Orders stay null until the first response arrives (or fails)
  const loading = orders === null && !error
  const empty = <p className="py-10 text-center text-xs text-zinc-500">No orders in this period yet.</p>
  const rows = (count: number, height: string) => (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} className={`w-full ${height}`} />)}
    </div>
  )

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Dashboard" subtitle="How your restaurant is doing.">
        {PERIODS.map((p) => (
          <button key={p.id} onClick={() => setPeriod(p.id)} className={`${SOFT} ${period === p.id ? "!bg-black !text-white" : ""}`}>
            {p.label}
          </button>
        ))}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          Could not load the dashboard: {error}
        </p>
      )}

      <Stats
        items={[
          { label: "Sales", value: loading ? <Skeleton className="h-7 w-20" /> : formatCurrency(sales), icon: IndianRupee },
          { label: "Orders", value: loading ? <Skeleton className="h-7 w-12" /> : inPeriod.length, icon: ShoppingBag },
          { label: "Average order", value: loading ? <Skeleton className="h-7 w-16" /> : formatCurrency(inPeriod.length ? sales / inPeriod.length : 0), icon: Receipt },
          { label: "Dishes sold", value: loading ? <Skeleton className="h-7 w-12" /> : dishesSold, icon: UtensilsCrossed },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
        <section className={PANEL}>
          <PanelTitle title="Sales" hint={days === 1 ? "Value of orders by hour" : "Value of orders by day"} />
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : inPeriod.length === 0 ? (
            empty
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData(inPeriod, days)} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="#ffffff" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" />
                  <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" width={56} tickFormatter={(v: number) => formatCurrency(v)} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.6)" }}
                    formatter={(v) => [formatCurrency(Number(v)), "Sales"]}
                    contentStyle={{ borderRadius: 12, border: "none", fontSize: 12 }}
                  />
                  <Bar dataKey="sales" fill="#18181b" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className={PANEL}>
          <PanelTitle title="Recent orders" hint="Latest first" />
          {loading ? (
            rows(5, "h-9")
          ) : inPeriod.length === 0 ? (
            empty
          ) : (
            <>
            <ul className="divide-y divide-white md:hidden">
              {inPeriod.slice(0, 8).map((order) => (
                <li key={order.id} className="space-y-1.5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-900">Table {order.table}</span>
                    <span className="tabular-nums text-zinc-900">{formatCurrency(order.total)}</span>
                  </div>
                  <p className="text-zinc-600">{order.items.map((i) => `${i.quantity} × ${i.label}`).join(", ")}</p>
                  <div className="flex items-center justify-between gap-2 text-zinc-500">
                    <span className={`rounded-md px-2 py-1 text-[11px] capitalize ${STATUS_CHIP[order.status] ?? "bg-white text-zinc-700"}`}>
                      {order.status.toLowerCase()}
                    </span>
                    <span>{new Date(order.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[32rem] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr className="border-b border-white">
                    {["Table", "Dishes", "Total", "Status", "Time"].map((h) => (
                      <th key={h} className="px-2 py-2 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white">
                  {inPeriod.slice(0, 8).map((order) => (
                    <tr key={order.id}>
                      <td className="px-2 py-3 text-zinc-900">{order.table}</td>
                      <td className="max-w-72 truncate px-2 text-zinc-600">{order.items.map((i) => `${i.quantity} × ${i.label}`).join(", ")}</td>
                      <td className="px-2 tabular-nums text-zinc-900">{formatCurrency(order.total)}</td>
                      <td className="px-2">
                        <span className={`rounded-md px-2 py-1 text-[11px] capitalize ${STATUS_CHIP[order.status] ?? "bg-white text-zinc-700"}`}>
                          {order.status.toLowerCase()}
                        </span>
                      </td>
                      <td className="px-2 text-zinc-500">
                        {new Date(order.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </section>
        </div>

        <div className="space-y-5">
        <section className={PANEL}>
          <PanelTitle title="Top dishes" hint="By number sold" />
          {loading ? (
            rows(4, "h-10")
          ) : topDishes.length === 0 ? (
            empty
          ) : (
            <ol className="space-y-3">
              {topDishes.map(([name, dish]) => (
                <li key={name} className="space-y-1">
                  <div className="flex justify-between gap-3 text-xs text-zinc-900">
                    <span className="truncate">{name}</span>
                    <span className="shrink-0 tabular-nums">{dish.quantity} sold</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white">
                    <div className="h-full rounded-full bg-zinc-800" style={{ width: `${(dish.quantity / topDishes[0][1].quantity) * 100}%` }} />
                  </div>
                  <p className="text-[11px] text-zinc-500">{formatCurrency(dish.total)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={PANEL}>
          <PanelTitle title="Open orders now" hint="Waiting in your kitchen">
            <Link href="/admin/orders" className={SOFT}>View</Link>
          </PanelTitle>
          <ul className="divide-y divide-white">
            {openOrders.map((group) => (
              <li key={group.label} className="flex items-center justify-between py-2 text-xs text-zinc-900">
                {group.label}
                {loading ? (
                  <Skeleton className="h-6 w-8" />
                ) : (
                  <span className={`min-w-8 rounded-md px-2 py-1 text-center text-[11px] tabular-nums ${group.chip}`}>{group.count}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
        </div>
      </div>
    </div>
  )
}

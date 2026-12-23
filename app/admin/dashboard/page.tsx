"use client"

import Link from "next/link"
import { useCallback, useState } from "react"
import { usePolling } from "@/lib/use-polling"
import { Bar, BarChart, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { IndianRupee, Receipt, ShoppingBag, UtensilsCrossed } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { PANEL, SOFT, PanelTitle, Skeleton, Stats } from "@/components/restaurant-admin/ui"
import { formatCurrency } from "@/lib/utils"
import { DISH_PLACEHOLDER } from "@/lib/dish-placeholder"

type Order = {
  id: string
  status: string
  total: number
  createdAt: string
  table: string
  items: { name: string; label: string; quantity: number; total: number; image: string | null }[]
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

const hourLabel = (hour: number, short = false) => {
  const h = hour % 12 || 12
  return short ? `${h}${hour < 12 ? "a" : "p"}` : `${h} ${hour < 12 ? "am" : "pm"}`
}

// Overlapping photos of the dishes in an order (first letter when a dish has no photo)
function DishThumbs({ items }: { items: Order["items"] }) {
  const shown = items.slice(0, 3)
  return (
    <div aria-hidden="true" className="flex shrink-0 -space-x-3">
      {shown.map((item, i) => (
        <img key={i} src={item.image ?? DISH_PLACEHOLDER} alt="" className="h-10 w-10 rounded-xl border-2 border-[#F4F2F0] bg-white object-cover" />
      ))}
      {items.length > shown.length && (
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#F4F2F0] bg-white text-[11px] text-zinc-500">
          +{items.length - shown.length}
        </div>
      )}
    </div>
  )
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
  const dishes = new Map<string, { quantity: number; total: number; image: string | null }>()
  for (const item of inPeriod.flatMap((o) => o.items)) {
    const dish = dishes.get(item.name) ?? { quantity: 0, total: 0, image: null }
    dishes.set(item.name, { quantity: dish.quantity + item.quantity, total: dish.total + item.total, image: dish.image ?? item.image })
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
  // Orders per hour of the day, shown from the first to the last hour that had any (at least 8 bars)
  const hourCounts = Array.from({ length: 24 }, () => 0)
  for (const o of inPeriod) hourCounts[new Date(o.createdAt).getHours()]++
  const active = hourCounts.flatMap((c, h) => (c ? [h] : []))
  const firstHour = active.length ? Math.max(0, Math.min(active[0], 16)) : 0
  const lastHour = active.length ? Math.min(23, Math.max(active[active.length - 1], firstHour + 7)) : 0
  const hourSlots = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => ({ hour: firstHour + i, count: hourCounts[firstHour + i] }))
  const peakCount = Math.max(1, ...hourCounts)
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts))

  const tables = new Map<string, { orders: number; total: number }>()
  for (const o of inPeriod) {
    const t = tables.get(o.table) ?? { orders: 0, total: 0 }
    tables.set(o.table, { orders: t.orders + 1, total: t.total + o.total })
  }
  const busiestTables = [...tables.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 5)

  const statusMix = [
    { label: "New", statuses: ["NEW", "ACCEPTED"], bar: "bg-rose-400" },
    { label: "Preparing", statuses: ["PREPARING"], bar: "bg-amber-400" },
    { label: "Ready", statuses: ["READY"], bar: "bg-emerald-400" },
  ]
    .map((g) => ({ ...g, count: inPeriod.filter((o) => g.statuses.includes(o.status)).length }))
    .concat([
      {
        label: "Served",
        statuses: [],
        bar: "bg-zinc-800",
        count: inPeriod.filter((o) => !["NEW", "ACCEPTED", "PREPARING", "READY"].includes(o.status)).length,
      },
    ])
    .filter((s) => s.count > 0)

  const servedCount = inPeriod.filter((o) => !["NEW", "ACCEPTED", "PREPARING", "READY"].includes(o.status)).length
  const stillOpen = inPeriod.length - servedCount
  // The order that has waited longest and is not served yet
  const oldestOpen = inPeriod
    .filter((o) => ["NEW", "ACCEPTED", "PREPARING", "READY"].includes(o.status))
    .reduce<Order | null>((oldest, o) => (!oldest || o.createdAt < oldest.createdAt ? o : oldest), null)
  const waited = (since: string) => {
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000))
    if (minutes < 60) return `${minutes} min`
    return minutes < 1440 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${Math.floor(minutes / 1440)} days`
  }

  const series = chartData(inPeriod, days)
  const peak = series.reduce<(typeof series)[number] | null>((best, p) => (p.sales > (best?.sales ?? 0) ? p : best), null)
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

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_15rem]">
        <section className={PANEL}>
          <PanelTitle title="Sales" hint={days === 1 ? "Value of orders by hour" : "Value of orders by day"}>
            {peak && (
              <p className="rounded-xl bg-white/70 px-3 py-1.5 text-[11px] text-zinc-600">
                Best {days === 1 ? "hour" : "day"} <span className="text-zinc-900">{peak.label}</span> · <span className="tabular-nums text-zinc-900">{formatCurrency(peak.sales)}</span>
              </p>
            )}
          </PanelTitle>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : inPeriod.length === 0 ? (
            empty
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 4" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" />
                  <YAxis tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" width={56} tickFormatter={(v: number) => formatCurrency(v)} />
                  <Tooltip
                    cursor={{ fill: "var(--chart-cursor)" }}
                    formatter={(v) => [formatCurrency(Number(v)), "Sales"]}
                    contentStyle={{ borderRadius: 12, border: "none", fontSize: 12, boxShadow: "0 4px 16px rgba(0,0,0,0.08)", background: "var(--tip-bg)", color: "var(--tip-fg)" }}
                    itemStyle={{ color: "var(--tip-fg)" }}
                  />
                  {/* The strongest bar is dark; the rest stay quiet so it reads at a glance */}
                  <Bar dataKey="sales" radius={[8, 8, 2, 2]} maxBarSize={32}>
                    {series.map((point) => (
                      <Cell key={point.label} fill={point === peak ? "var(--chart-peak)" : "var(--chart-bar)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className={`${PANEL} flex flex-col`}>
          <PanelTitle title="Order progress" hint="Where this period's orders are now" />
          {loading ? (
            <Skeleton className="h-32 w-full flex-1" />
          ) : inPeriod.length === 0 ? (
            empty
          ) : (
            <>
              <p className="text-3xl tabular-nums text-zinc-900">
                {inPeriod.length} <span className="text-xs text-zinc-500">{inPeriod.length === 1 ? "order" : "orders"}</span>
              </p>
              <p className="mb-4 mt-1 text-xs text-zinc-600">
                {Math.round((servedCount / inPeriod.length) * 100)}% served, {stillOpen === 0 ? "none left open" : `${stillOpen} still open`}.
              </p>
              <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-white" role="img" aria-label="Orders by status">
                {statusMix.map((s) => (
                  <div key={s.label} className={s.bar} style={{ width: `${(s.count / inPeriod.length) * 100}%` }} />
                ))}
              </div>
              <ul className="mt-5 space-y-3">
                {statusMix.map((s) => (
                  <li key={s.label} className="flex items-center justify-between text-xs text-zinc-900">
                    <span className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${s.bar}`} />
                      {s.label}
                    </span>
                    <span className="tabular-nums text-zinc-600">
                      {s.count} <span className="text-zinc-400">· {Math.round((s.count / inPeriod.length) * 100)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto rounded-xl bg-white/70 px-3 py-2.5 text-xs">
                {oldestOpen ? (
                  <>
                    <p className="text-zinc-500">Waiting longest</p>
                    <p className="mt-0.5 text-zinc-900">
                      Table {oldestOpen.table} <span className="text-zinc-400">·</span> {waited(oldestOpen.createdAt)}
                    </p>
                  </>
                ) : (
                  <p className="text-zinc-600">Every order in this period has been served.</p>
                )}
              </div>
            </>
          )}
        </section>
        </div>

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
                <li key={order.id} className="flex gap-3 py-3 text-xs">
                  <DishThumbs items={order.items} />
                  <div className="min-w-0 flex-1 space-y-1.5">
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
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[32rem] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr className="border-b border-white">
                    {["Table", "Photos", "Dishes", "Total", "Status", "Time"].map((h) => (
                      <th key={h} className="px-2 py-2 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white">
                  {inPeriod.slice(0, 8).map((order) => (
                    <tr key={order.id}>
                      <td className="px-2 py-3 text-zinc-900">{order.table}</td>
                      <td className="px-2"><DishThumbs items={order.items} /></td>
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
            <div className="space-y-3">
              {/* The best seller gets the big photo */}
              <div className="relative h-36 overflow-hidden rounded-2xl bg-neutral-900 text-white">
                <img src={topDishes[0][1].image ?? DISH_PLACEHOLDER} alt="" className="absolute inset-0 h-full w-full bg-white object-cover" />
                <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-white/70">Best seller</p>
                    <p className="truncate text-sm">{topDishes[0][0]}</p>
                  </div>
                  <p className="shrink-0 text-right text-xs tabular-nums">
                    {topDishes[0][1].quantity} sold
                    <span className="block text-[11px] text-white/70">{formatCurrency(topDishes[0][1].total)}</span>
                  </p>
                </div>
              </div>

              <ol className="space-y-3">
                {topDishes.slice(1).map(([name, dish], i) => (
                  <li key={name} className="flex items-center gap-3">
                    <span className="w-3 shrink-0 text-center text-[11px] tabular-nums text-zinc-400">{i + 2}</span>
                    <img src={dish.image ?? DISH_PLACEHOLDER} alt="" className="h-11 w-11 shrink-0 rounded-xl bg-white object-cover" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex justify-between gap-3 text-xs text-zinc-900">
                        <span className="truncate">{name}</span>
                        <span className="shrink-0 tabular-nums">{dish.quantity} sold</span>
                      </div>
                      <div className="h-1 overflow-hidden rounded-full bg-white">
                        <div className="h-full rounded-full bg-zinc-800" style={{ width: `${(dish.quantity / topDishes[0][1].quantity) * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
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
                  <span className={`min-w-8 rounded-lg px-2 py-1 text-center text-sm tabular-nums ${group.count ? group.chip : "bg-white/70 text-zinc-400"}`}>{group.count}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
        </div>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2">
        <section className={PANEL}>
          <PanelTitle title="Busiest tables" hint="By value of orders" />
          {loading ? (
            rows(4, "h-9")
          ) : busiestTables.length === 0 ? (
            empty
          ) : (
            <ol className="space-y-3">
              {busiestTables.map(([table, stat], i) => (
                <li key={table} className="flex items-center gap-3">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm ${i === 0 ? "bg-zinc-900 text-white" : "bg-white/70 text-zinc-700"}`}>
                    {table}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex justify-between gap-3 text-xs text-zinc-900">
                      <span>Table {table}</span>
                      <span className="tabular-nums">{formatCurrency(stat.total)}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full bg-zinc-800" style={{ width: `${(stat.total / busiestTables[0][1].total) * 100}%` }} />
                    </div>
                    <p className="text-[11px] text-zinc-500">{stat.orders} {stat.orders === 1 ? "order" : "orders"}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className={PANEL}>
          <PanelTitle title="Busiest hours" hint="When orders come in" />
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : inPeriod.length === 0 ? (
            empty
          ) : (
            <>
              <div className="flex h-32 items-end gap-1" role="img" aria-label={`Busiest hour is ${hourLabel(peakHour)}`}>
                {hourSlots.map(({ hour, count }) => (
                  <div key={hour} title={`${hourLabel(hour)}: ${count} orders`} className="flex h-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-md ${hour === peakHour ? "bg-zinc-900" : "bg-zinc-300"}`}
                      style={{ height: `${Math.max(count ? 8 : 2, (count / peakCount) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-1.5 flex gap-1 text-[10px] text-zinc-500">
                {hourSlots.map(({ hour }, i) => (
                  <span key={hour} className="flex-1 text-center">{i % 3 === 0 ? hourLabel(hour, true) : ""}</span>
                ))}
              </div>
              <p className="mt-3 text-xs text-zinc-600">
                Peak at <span className="text-zinc-900">{hourLabel(peakHour)}</span> with {peakCount} {peakCount === 1 ? "order" : "orders"}.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  )
}

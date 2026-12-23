"use client"

import { useEffect, useState } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Download, IndianRupee, Percent, ShoppingBag, ConciergeBell } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { FIELD, PANEL, SOFT, STACK, PanelTitle, Stats } from "@/components/restaurant-admin/ui"
import { downloadCsv } from "@/lib/platform-client"
import { formatCurrency } from "@/lib/utils"

type Group = { name: string; quantity: number; total: number }
type Report = {
  summary: { orders: number; dishes: number; tax: number; serviceCharge: number; total: number }
  days: { date: string; orders: number; dishes: number; tax: number; serviceCharge: number; total: number }[]
  dishes: Group[]
  categories: Group[]
  voided: { id: string; date: string; table: string; status: string; total: number; reason: string | null }[]
}

// Dates as the restaurant sees them
const dateIn = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(date)
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" })

function range(days: number) {
  const now = Date.now()
  return { from: dateIn(new Date(now - (days - 1) * 24 * 60 * 60 * 1000)), to: dateIn(new Date(now)) }
}

function GroupTable({ rows, label }: { rows: Group[]; label: string }) {
  if (!rows.length) return <p className="py-6 text-center text-xs text-zinc-500">No sales in this period.</p>
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-zinc-500">
          <tr className="border-b border-white">
            <th className="px-2 py-2 font-normal">{label}</th>
            <th className="px-2 py-2 text-right font-normal">Sold</th>
            <th className="px-2 py-2 text-right font-normal">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white">
          {rows.map((row) => (
            <tr key={row.name}>
              <td className="px-2 py-2 text-zinc-900">{row.name}</td>
              <td className="px-2 text-right tabular-nums text-zinc-600">{row.quantity}</td>
              <td className="px-2 text-right tabular-nums text-zinc-900">{formatCurrency(row.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function RestaurantReportsPage() {
  const [period, setPeriod] = useState({ from: "", to: "" })
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Set in the browser, so the server never reads the clock
  useEffect(() => {
    setPeriod(range(7))
  }, [])

  useEffect(() => {
    if (!period.from || !period.to) return
    // Ignores a slow answer for dates that have since changed
    let isCurrent = true
    setReport(null)
    fetch(`/api/restaurant/reports?from=${period.from}&to=${period.to}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        if (!isCurrent) return
        setReport(body.data)
        setError(null)
      })
      .catch((err: Error) => isCurrent && setError(err.message || "The report could not be loaded."))
    return () => {
      isCurrent = false
    }
  }, [period])

  const fileName = (kind: string) => `${kind}-${period.from}-to-${period.to}.csv`
  const empty = <p className="py-10 text-center text-xs text-zinc-500">No orders in this period.</p>

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Reports" subtitle="Value of orders placed. Payments are not tracked.">
        {[{ label: "Today", days: 1 }, { label: "7 days", days: 7 }, { label: "30 days", days: 30 }].map((p) => (
          <button key={p.label} onClick={() => setPeriod(range(p.days))} className={SOFT}>
            {p.label}
          </button>
        ))}
        {(["from", "to"] as const).map((key) => (
          <label key={key} className="flex items-center gap-1.5 text-[11px] capitalize text-zinc-600">
            {key}
            <input type="date" value={period[key]} onChange={(e) => setPeriod({ ...period, [key]: e.target.value })} className={`${FIELD} !w-36 !text-xs`} />
          </label>
        ))}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {report && !error && (
        <>
          <Stats
            items={[
              { label: "Total order value", value: formatCurrency(report.summary.total), icon: IndianRupee },
              { label: "Orders", value: report.summary.orders, icon: ShoppingBag },
              { label: "Tax included", value: formatCurrency(report.summary.tax), icon: Percent },
              { label: "Service charge included", value: formatCurrency(report.summary.serviceCharge), icon: ConciergeBell },
            ]}
          />

          <section className={PANEL}>
            <PanelTitle title="By day" hint={`Dishes ${formatCurrency(report.summary.dishes)}, before tax and service charge`}>
              <button onClick={() => downloadCsv(fileName("days"), report.days)} className={SOFT}>
                <Download className="h-3.5 w-3.5" /> Download
              </button>
            </PanelTitle>
            {report.summary.orders === 0 ? (
              empty
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.days} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                    <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" />
                    <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={64} tickLine={false} axisLine={false} fontSize={10} stroke="#71717a" />
                    <Tooltip
                      cursor={{ fill: "var(--chart-cursor)" }}
                      labelFormatter={(v) => shortDate(String(v))}
                      formatter={(v) => [formatCurrency(Number(v)), "Order value"]}
                      contentStyle={{ borderRadius: 12, border: "none", fontSize: 12, background: "var(--tip-bg)", color: "var(--tip-fg)" }}
                      itemStyle={{ color: "var(--tip-fg)" }}
                    />
                    <Bar dataKey="total" fill="var(--chart-peak)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <section className={PANEL}>
              <PanelTitle title="Dishes" hint="Highest value first">
                <button onClick={() => downloadCsv(fileName("dishes"), report.dishes)} className={SOFT}>
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </PanelTitle>
              <GroupTable rows={report.dishes} label="Dish" />
            </section>
            <section className={PANEL}>
              <PanelTitle title="Categories" hint="Where sales come from" />
              <GroupTable rows={report.categories} label="Category" />
            </section>
          </div>

          <section className={PANEL}>
            <PanelTitle title="Cancelled and rejected" hint="Not counted in the figures above" />
            {report.voided.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">None in this period.</p>
            ) : (
              <div className="max-h-80 overflow-auto">
                <table className={STACK.table}>
                  <thead className={STACK.head}>
                    <tr className="border-b border-white">
                      {["Date", "Table", "Status", "Value", "Reason"].map((h) => (
                        <th key={h} className="px-2 py-2 font-normal">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className={STACK.body}>
                    {report.voided.map((o) => (
                      <tr key={o.id} className={`${STACK.row} !gap-x-3 !gap-y-1`}>
                        {/* On phones the table name leads the row (flex order); wider screens keep the column order */}
                        <td className={`${STACK.cell} text-zinc-600 sm:py-2`}>{shortDate(o.date)}</td>
                        <td className={`${STACK.cell} -order-1 text-zinc-900`}>{o.table}</td>
                        <td className={`${STACK.cell} capitalize text-zinc-600`}>{o.status.toLowerCase()}</td>
                        <td className={`${STACK.end} tabular-nums text-zinc-900`}>{formatCurrency(o.total)}</td>
                        <td className={`${STACK.cell} order-last w-full text-[11px] text-zinc-500 empty:hidden sm:w-auto sm:text-xs sm:text-zinc-600 sm:empty:table-cell`}>{o.reason ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

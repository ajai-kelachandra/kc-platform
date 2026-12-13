"use client"

import { useCallback, useEffect, useState } from "react"
import { Banknote, CreditCard, IndianRupee, Smartphone } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { FIELD, PANEL, PanelTitle, Stats } from "@/components/restaurant-admin/ui"
import { formatCurrency } from "@/lib/utils"

type Data = {
  date: string
  summary: { bills: number; total: number; tax: number; serviceCharge: number; byMethod: Record<string, number> }
  bills: { id: string; table: string; method: string; reference: string | null; total: number; at: string }[]
}

const METHOD_LABEL: Record<string, string> = { CASH: "Cash", UPI: "UPI", CARD: "Card" }
const time = (value: string) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })

export default function RestaurantPaymentsPage() {
  // Empty means today, as the restaurant's own clock sees it
  const [date, setDate] = useState("")
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    return fetch(`/api/restaurant/payments${date ? `?date=${date}` : ""}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setData(body.data)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Could not load payments"))
  }, [date])

  useEffect(() => {
    load()
    // New payments appear without a reload
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [load])

  const by = data?.summary.byMethod ?? {}

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Payments" subtitle="What was collected at the counter. Take a payment from the Orders screen.">
        <input
          type="date"
          value={date || data?.date || ""}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Day"
          className={`${FIELD} !w-auto`}
        />
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <Stats
        items={[
          { label: "Collected", value: formatCurrency(data?.summary.total ?? 0), icon: IndianRupee },
          { label: "Cash", value: formatCurrency(by.CASH ?? 0), icon: Banknote },
          { label: "UPI", value: formatCurrency(by.UPI ?? 0), icon: Smartphone },
          { label: "Card", value: formatCurrency(by.CARD ?? 0), icon: CreditCard },
        ]}
      />

      <section className={PANEL}>
        <PanelTitle
          title="Bills paid"
          hint={data ? `${data.summary.bills} ${data.summary.bills === 1 ? "bill" : "bills"}, including ${formatCurrency(data.summary.tax)} tax and ${formatCurrency(data.summary.serviceCharge)} service charge` : "Loading..."}
        />
        {data && data.bills.length === 0 && <p className="py-8 text-center text-xs text-zinc-500">No payments were taken on this day.</p>}
        <ul className="divide-y divide-white">
          {data?.bills.map((bill) => (
            <li key={bill.id} className="flex items-center gap-3 py-3 text-xs text-zinc-900">
              <span className="w-16 shrink-0 tabular-nums text-zinc-500">{time(bill.at)}</span>
              <span className="min-w-0 flex-1">
                Table {bill.table}
                {bill.reference && <span className="ml-2 text-[11px] text-zinc-500">Ref {bill.reference}</span>}
              </span>
              <span className="rounded-md bg-white px-2 py-1 text-[11px] text-zinc-700">{METHOD_LABEL[bill.method] ?? bill.method}</span>
              <span className="w-24 shrink-0 text-right tabular-nums">{formatCurrency(bill.total)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

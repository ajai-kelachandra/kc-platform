"use client"

import { Banknote, CreditCard, IndianRupee, Smartphone } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { PANEL, PanelTitle, Stats } from "@/components/restaurant-admin/ui"

export default function RestaurantPaymentsPage() {
  const methods = [
    { name: "Pay at counter (cash or card)", hint: "Guests pay the cashier after dining", icon: Banknote },
    { name: "Online checkout (UPI or cards)", hint: "Guests pay while ordering from the QR menu", icon: CreditCard },
  ]

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Payments" subtitle="Today's collections and how guests can pay." />

      <Stats
        items={[
          { label: "Today's collections", value: "₹24,850", icon: IndianRupee },
          { label: "Online and UPI", value: "₹18,400", icon: Smartphone },
          { label: "At the counter", value: "₹6,450", icon: Banknote },
        ]}
      />

      <section className={PANEL}>
        <PanelTitle title="Payment methods" hint="What guests can use" />
        <ul className="divide-y divide-white">
          {methods.map((m) => (
            <li key={m.name} className="flex items-center gap-3 py-3">
              <m.icon className="h-5 w-5 shrink-0 text-zinc-500" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-zinc-900">{m.name}</p>
                <p className="text-[11px] text-zinc-500">{m.hint}</p>
              </div>
              <span className="rounded-md bg-emerald-100 px-2 py-1 text-[11px] text-emerald-700">Enabled</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

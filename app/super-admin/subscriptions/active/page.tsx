"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Search, CheckCircle2, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Subscription } from "@/types/platform"

export default function ActiveSubscriptionsPage() {
  const { data, loading, error } = usePlatformData<Subscription[]>("subscriptions", [])
  const subscriptions = data.filter((s) => s.status === "ACTIVE")
  const [searchQuery, setSearchQuery] = useState("")

  const filtered = subscriptions.filter(
    (s) =>
      s.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.restaurant_owner.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.plan_name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Active Subscriptions"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Subscriptions", href: "/super-admin/subscriptions" },
          { label: "Active" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Active Recurring Subscriptions ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Subscriptions currently marked active
          </p>
        </div>
        <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[10px] font-bold text-[#15803D] flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {filtered.length} Active Recurring
        </span>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search active subscriptions..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Restaurant</th>
                <th className="px-5 py-3.5">Plan Tier</th>
                <th className="px-5 py-3.5">Monthly Price</th>
                <th className="px-5 py-3.5">Billing Period</th>
                <th className="px-5 py-3.5">Next Renewal</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.map((sub) => (
                <tr key={sub.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/super-admin/restaurants/${sub.restaurant_id}`}
                      className="font-bold text-zinc-900 hover:text-[#18181B] flex items-center gap-1"
                    >
                      {sub.restaurant_name}
                      <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                    </Link>
                    <p className="text-[10px] text-zinc-400 mt-0.5">{sub.restaurant_owner}</p>
                  </td>

                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">
                      {sub.plan_name}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">
                    {formatCurrency(sub.monthly_amount)}/mo
                  </td>

                  <td className="px-5 py-3.5 text-[11px] text-zinc-500">
                    {formatDate(sub.current_period_start)} – {formatDate(sub.current_period_end)}
                  </td>

                  <td className="px-5 py-3.5 text-[11px] font-semibold text-zinc-800">
                    {formatDate(sub.next_renewal_at)}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <Link href={`/super-admin/restaurants/${sub.restaurant_id}`}>
                      <button className="h-7 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors">
                        View Details
                      </button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

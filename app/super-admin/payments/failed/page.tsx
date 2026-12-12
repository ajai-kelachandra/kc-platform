"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Search, AlertOctagon, RefreshCw, ArrowUpRight, ShieldAlert } from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency, formatDateTime } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SubscriptionPayment } from "@/types/platform"

export default function FailedPaymentsPage() {
  const { data, loading, error } = usePlatformData<SubscriptionPayment[]>("payments", [])
  const failedPayments = data.filter((p) => p.status === "FAILED")
  const [searchQuery, setSearchQuery] = useState("")

  const filtered = failedPayments.filter(
    (p) =>
      p.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.id.toLowerCase().includes(searchQuery.toLowerCase())
  )


  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Failed Payments"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Payments", href: "/super-admin/payments" },
          { label: "Failed" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Failed Invoices & Retries ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Declined renewals. Retrying needs a payment provider, which is not connected yet.
          </p>
        </div>
        <span className="rounded-full bg-[#FEE2E2] px-3 py-1 text-[10px] font-bold text-[#DC2626] flex items-center gap-1.5">
          <AlertOctagon className="h-3.5 w-3.5" />
          {filtered.length} In Warning Queue
        </span>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search failed invoices..."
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
                <th className="px-5 py-3.5">Invoice & Restaurant</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Decline Reason</th>
                <th className="px-5 py-3.5">Attempt Date</th>
                <th className="px-5 py-3.5">Retries</th>
                <th className="px-5 py-3.5">Next Retry</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/super-admin/restaurants/${p.restaurant_id}`}
                      className="font-bold text-zinc-900 hover:text-[#18181B] flex items-center gap-1"
                    >
                      {p.restaurant_name}
                      <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                    </Link>
                    <p className="font-mono text-[10px] text-zinc-400 mt-0.5">{p.id}</p>
                  </td>

                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">
                    {formatCurrency(p.amount)}
                  </td>

                  <td className="px-5 py-3.5 text-xs text-red-600 max-w-xs">
                    <div className="flex items-start gap-1 p-2 rounded-xl bg-red-50/70 border border-red-100 text-[10px]">
                      <ShieldAlert className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span>{p.failure_reason || "Generic card decline"}</span>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 text-[11px] text-zinc-500 whitespace-nowrap">
                    {formatDateTime(p.created_at)}
                  </td>

                  <td className="px-5 py-3.5 text-[11px] font-semibold text-zinc-800">
                    {p.retry_count ?? 0} attempts
                  </td>

                  <td className="px-5 py-3.5 text-[11px] font-semibold text-amber-700 whitespace-nowrap">
                    {p.next_retry_at ? formatDateTime(p.next_retry_at) : "Not scheduled"}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      disabled
                      title="Retries need a payment provider, which is not connected yet"
                      className="h-7 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-400 cursor-not-allowed flex items-center gap-1 ml-auto"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry unavailable
                    </button>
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

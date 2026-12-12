"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Search, Download, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency, formatDateTime } from "@/lib/utils"
import { usePlatformData, downloadCsv } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SubscriptionPayment } from "@/types/platform"

export default function TransactionsLedgerPage() {
  const { data: payments, loading, error } = usePlatformData<SubscriptionPayment[]>("payments", [])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")

  const filtered = payments.filter((p) => {
    const matchesSearch =
      p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.provider_payment_id && p.provider_payment_id.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Transaction Ledger"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Payments", href: "/super-admin/payments" },
          { label: "Transactions" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Subscription Payment Ledger ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Subscription invoices and their payment status
          </p>
        </div>
        <button
          onClick={() => downloadCsv("transactions.csv", filtered.map((p) => ({ id: p.id, restaurant: p.restaurant_name, plan: p.plan_name, amount: p.amount, status: p.status, date: p.paid_at || p.created_at })))}
          className="h-8 px-3 rounded-full bg-white border border-zinc-200/80 text-[11px] font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 flex items-center gap-1.5 self-start sm:self-auto">
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search invoice ID, restaurant, or gateway ref..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["ALL", "SUCCESS", "FAILED", "REFUNDED"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                statusFilter === st
                  ? "bg-[#18181B] text-white shadow-xs"
                  : "bg-zinc-50 text-zinc-600 border border-zinc-200/70 hover:bg-zinc-100"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Transaction ID</th>
                <th className="px-5 py-3.5">Restaurant</th>
                <th className="px-5 py-3.5">Tier</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Provider & Gateway Ref</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Settled Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-zinc-900">{p.id}</td>
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/super-admin/restaurants/${p.restaurant_id}`}
                      className="font-bold text-zinc-900 hover:text-[#18181B] flex items-center gap-1"
                    >
                      {p.restaurant_name}
                      <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-zinc-600 text-[11px]">{p.plan_name}</td>
                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">{formatCurrency(p.amount)}</td>
                  <td className="px-5 py-3.5 text-[11px] font-mono text-zinc-500">
                    <span className="font-semibold text-zinc-800">{p.provider}</span>
                    <span className="block text-[10px] text-zinc-400">{p.provider_payment_id || p.provider_order_id || "N/A"}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        p.status === "SUCCESS"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : p.status === "FAILED"
                          ? "bg-[#FEE2E2] text-[#DC2626]"
                          : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-[10px] text-zinc-400 whitespace-nowrap">
                    {p.paid_at ? formatDateTime(p.paid_at) : formatDate(p.created_at)}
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

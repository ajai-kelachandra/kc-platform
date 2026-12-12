"use client"

import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  Wallet,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ArrowUpRight,
  TrendingUp,
  CreditCard,
  Receipt
} from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency, formatDateTime } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SubscriptionPayment } from "@/types/platform"

export default function PaymentsDashboardPage() {
  const { data: payments, loading, error } = usePlatformData<SubscriptionPayment[]>("payments", [])

  const successPayments = payments.filter((p) => p.status === "SUCCESS")
  const totalCollections = successPayments.reduce((acc, curr) => acc + curr.amount, 0)
  const failedPayments = payments.filter((p) => p.status === "FAILED")
  const totalFailedAmount = failedPayments.reduce((acc, curr) => acc + curr.amount, 0)
  const refundedPayments = payments.filter((p) => p.status === "REFUNDED" || p.status === "PARTIALLY_REFUNDED")
  const totalRefunded = refundedPayments.reduce((acc, curr) => acc + (curr.refund_amount || curr.amount), 0)

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Payments Overview"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Payments" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      {/* 4 Stat Cards (Blue + 3 White) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Collections (Royal Blue) */}
        <div className="relative overflow-hidden rounded-3xl bg-[#18181B] p-5 text-white shadow-lg shadow-[#18181B]/20 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-xs">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#4ADE80] px-2 py-0.5 text-[9px] font-bold text-[#064E3B]">
              Settled
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-white/80 uppercase tracking-wider">Total Collections</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-white">{formatCurrency(totalCollections)}</span>
              <span className="text-[10px] text-white/70">From verified invoices</span>
            </div>
          </div>
        </div>

        {/* 2. Failed Invoices */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-red-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[9px] font-bold text-[#DC2626]">
              Declined
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Failed Renewals</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{formatCurrency(totalFailedAmount)}</span>
              <span className="text-[10px] text-zinc-400">{failedPayments.length} card declines</span>
            </div>
          </div>
        </div>

        {/* 3. Total Refunds */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-zinc-700">
              <RotateCcw className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-600">
              Reversals
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Processed Refunds</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{formatCurrency(totalRefunded)}</span>
              <span className="text-[10px] text-zinc-400">{refundedPayments.length} transactions</span>
            </div>
          </div>
        </div>

        {/* 4. Gateway Health */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">All time</span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Payment Success Rate</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">
                {payments.length > 0 ? `${Math.round((successPayments.length / payments.length) * 100)}%` : "—"}
              </span>
              <span className="text-[10px] text-zinc-400">Successful invoices</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Quick Navigation Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/super-admin/payments/transactions" className="block">
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 hover:border-[#18181B]/30 transition-all cursor-pointer h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900">Transactions Ledger</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="text-[11px] text-zinc-400 mt-2">
              Inspect all successful, pending, and refunded SaaS subscription invoices.
            </p>
          </div>
        </Link>

        <Link href="/super-admin/payments/failed" className="block">
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 hover:border-red-200 transition-all cursor-pointer h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-red-600">Failed Renewals</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="text-[11px] text-zinc-400 mt-2">
              Review declined renewals and their reasons.
            </p>
          </div>
        </Link>

        <Link href="/super-admin/payments/refunds" className="block">
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 hover:border-[#18181B]/30 transition-all cursor-pointer h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900">Refund Operations</span>
              <ArrowUpRight className="h-4 w-4 text-zinc-400" />
            </div>
            <p className="text-[11px] text-zinc-400 mt-2">
              Review refunded subscription invoices.
            </p>
          </div>
        </Link>
      </div>

      {/* Recent Ledger Table */}
      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Recent Subscription Transactions</h3>
            <p className="text-[10px] text-zinc-400 mt-0.5">Latest settlement events across all restaurants</p>
          </div>
          <Link href="/super-admin/payments/transactions">
            <button className="rounded-full bg-zinc-50 border border-zinc-200/80 px-3 py-1 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100">
              View Full Ledger →
            </button>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Restaurant</th>
                <th className="px-5 py-3">Plan</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {payments.slice(0, 10).map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-zinc-800">{p.id}</td>
                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">{p.restaurant_name}</td>
                  <td className="px-5 py-3.5 text-zinc-500 text-[11px]">{p.plan_name}</td>
                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">{formatCurrency(p.amount)}</td>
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

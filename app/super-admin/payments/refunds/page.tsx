"use client"

import { Topbar } from "@/components/super-admin/layout/topbar"
import { ShieldCheck } from "lucide-react"
import { formatCurrency, formatDateTime } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SubscriptionPayment } from "@/types/platform"

export default function RefundsManagementPage() {
  const { data: paymentsList, loading, error } = usePlatformData<SubscriptionPayment[]>("payments", [])
  const refundRecords = paymentsList.filter(
    (p) => p.status === "REFUNDED" || p.status === "PARTIALLY_REFUNDED"
  )

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Refund Management"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Payments", href: "/super-admin/payments" },
          { label: "Refunds" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Subscription Refund Operations
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            History of refunded subscription charges
          </p>
        </div>
        <span className="rounded-full bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-500 self-start sm:self-auto">
          Refunds unavailable: no payment provider
        </span>
      </div>

      {/* Security Rule Pill Banner */}
      <div className="p-3.5 rounded-3xl bg-white border border-zinc-100/80 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] text-[11px] text-zinc-500 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong className="text-zinc-800">Note:</strong> Refunds can only be issued once a payment provider is connected and confirms them.
          </span>
        </div>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-600">
          {refundRecords.length} Reversals
        </span>
      </div>

      {/* Refunds History Table */}
      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="p-4 border-b border-zinc-100">
          <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Processed Reversals</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Restaurant</th>
                <th className="px-5 py-3">Refund Amount</th>
                <th className="px-5 py-3">Reversal Reason</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Refunded Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {refundRecords.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-[11px] font-semibold text-zinc-800">{p.id}</td>
                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">{p.restaurant_name}</td>
                  <td className="px-5 py-3.5 font-bold text-zinc-900 text-[11px]">
                    {formatCurrency(p.refund_amount || p.amount)}
                  </td>
                  <td className="px-5 py-3.5 text-zinc-500 text-[11px] max-w-sm truncate">
                    {p.refund_reason || "Administrative correction"}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-700">
                      {p.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-[10px] text-zinc-400 whitespace-nowrap">
                    {p.refunded_at ? formatDateTime(p.refunded_at) : "N/A"}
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

"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Search, AlertTriangle, RefreshCw, Ban, Calendar, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency } from "@/lib/utils"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Subscription } from "@/types/platform"

export default function PastDueSubscriptionsPage() {
  const { data, loading, error, reload } = usePlatformData<Subscription[]>("subscriptions", [])
  const pastDueList = data.filter(
    (s) => s.status === "PAST_DUE" || s.status === "GRACE_PERIOD" || s.status === "RENEWAL_DUE"
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
  const [actionType, setActionType] = useState<"extend" | "suspend" | null>(null)
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const filtered = pastDueList.filter((s) =>
    s.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.restaurant_owner.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleActionConfirm = async () => {
    if (!selectedSub || !actionType) return
    setIsSubmitting(true)
    const action = actionType === "extend" ? "subscription.extendGrace" : "subscription.suspend"
    if (await runAction(action, { id: selectedSub.id, reason })) {
      await reload()
      setActionType(null)
      setSelectedSub(null)
      setReason("")
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Past Due Subscriptions"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Subscriptions", href: "/super-admin/subscriptions" },
          { label: "Past Due" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Billing Grace Policy Queue ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Subscriptions with a renewal due, past due or in a grace window
          </p>
        </div>
        <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-[10px] font-bold text-[#B45309] flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5" />
          {filtered.length} in Retry/Grace
        </span>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search past due records..."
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
                <th className="px-5 py-3.5">Plan & Amount</th>
                <th className="px-5 py-3.5">Renewal Due Date</th>
                <th className="px-5 py-3.5">Grace Window Expiry</th>
                <th className="px-5 py-3.5">Status</th>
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
                    <p className="font-bold text-zinc-900 text-[11px]">{formatCurrency(sub.monthly_amount)}</p>
                    <p className="text-[10px] text-zinc-400">{sub.plan_name}</p>
                  </td>

                  <td className="px-5 py-3.5 text-[11px] font-semibold text-zinc-800">
                    {formatDate(sub.next_renewal_at)}
                  </td>

                  <td className="px-5 py-3.5 text-[11px] font-bold text-amber-700">
                    {sub.grace_period_end ? formatDate(sub.grace_period_end) : "Not set"}
                  </td>

                  <td className="px-5 py-3.5">
                    <span className="inline-block rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-bold text-[#B45309]">
                      {sub.status}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => {
                          setSelectedSub(sub)
                          setActionType("extend")
                        }}
                        className="h-7 px-2.5 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors"
                      >
                        Extend Grace
                      </button>
                      <button
                        onClick={() => {
                          setSelectedSub(sub)
                          setActionType("suspend")
                        }}
                        className="h-7 px-2.5 rounded-full bg-red-50 text-[10px] font-semibold text-red-600 hover:bg-red-100 transition-colors"
                      >
                        Suspend
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={actionType !== null} onOpenChange={() => setActionType(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">
              {actionType === "extend" && `Extend Grace Window: ${selectedSub?.restaurant_name}`}
              {actionType === "suspend" && `Suspend Tenant for Non-Payment: ${selectedSub?.restaurant_name}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Provide justification for this administrative adjustment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5 py-2">
            <label className="text-[11px] font-semibold text-zinc-700">Reason (Required)</label>
            <Textarea
              placeholder="Provide context for this billing action..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="rounded-2xl text-xs"
              required
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <button
              onClick={() => setActionType(null)}
              disabled={isSubmitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              onClick={handleActionConfirm}
              disabled={isSubmitting || !reason.trim()}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs ${
                actionType === "suspend" ? "bg-[#EF4444] hover:bg-[#dc2626]" : "bg-[#18181B] hover:bg-[#3F3F46]"
              }`}
            >
              {isSubmitting ? "Processing..." : "Confirm Action"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

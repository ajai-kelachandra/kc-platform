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
import {
  CreditCard,
  Search,
  Plus,
  Calendar,
  AlertCircle,
  TrendingUp,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2
} from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency } from "@/lib/utils"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Subscription, SubscriptionPlan } from "@/types/platform"

export default function SubscriptionsOverviewPage() {
  const { data: subscriptions, loading, error, reload } = usePlatformData<Subscription[]>("subscriptions", [])
  const { data: plans } = usePlatformData<SubscriptionPlan[]>("plans", [])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")

  // Plan change / adjustment modal
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null)
  const [newPlanId, setNewPlanId] = useState("")
  const [adjustmentReason, setAdjustmentReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Calculate MRR from ACTIVE recurring subscriptions
  const activeSubs = subscriptions.filter((s) => s.status === "ACTIVE")
  const mrr = activeSubs.reduce((acc, curr) => acc + curr.monthly_amount, 0)
  const trialCount = subscriptions.filter((s) => s.status === "TRIAL").length
  const pastDueCount = subscriptions.filter((s) => s.status === "PAST_DUE" || s.status === "GRACE_PERIOD").length

  const filtered = subscriptions.filter((sub) => {
    const matchesSearch =
      sub.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.restaurant_owner.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.plan_name.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = statusFilter === "ALL" || sub.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const handleChangePlan = async () => {
    if (!selectedSub || !newPlanId) return
    setIsSubmitting(true)
    const ok = await runAction("subscription.changePlan", { id: selectedSub.id, plan_id: newPlanId, reason: adjustmentReason })
    if (ok) {
      await reload()
      setSelectedSub(null)
      setNewPlanId("")
      setAdjustmentReason("")
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Subscriptions Overview"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Subscriptions" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. MRR Card (Royal Blue) */}
        <div className="relative overflow-hidden rounded-3xl bg-[#18181B] p-5 text-white shadow-lg shadow-[#18181B]/20 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-xs">
              <TrendingUp className="h-4 w-4" />
            </div>
            
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-white/80 uppercase tracking-wider">Effective MRR</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-white">{formatCurrency(mrr)}</span>
              <span className="text-[10px] text-white/70">From {activeSubs.length} active recurring</span>
            </div>
          </div>
        </div>

        {/* 2. Active */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
              Healthy
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Active Subscriptions</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{activeSubs.length}</span>
              <span className="text-[10px] text-zinc-400">Current billing cycles</span>
            </div>
          </div>
        </div>

        {/* 3. Trials */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-[#18181B]">
              <Clock className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">
              14-Day
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Onboarding Trials</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{trialCount}</span>
              <span className="text-[10px] text-zinc-400">Trial tenants</span>
            </div>
          </div>
        </div>

        {/* 4. Past Due */}
        <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col justify-between min-h-[125px]">
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-amber-600">
              <AlertCircle className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-bold text-[#B45309]">
              Grace
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Past Due / Grace</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{pastDueCount}</span>
              <span className="text-[10px] text-zinc-400">Card retries pending</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Container */}
      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search by restaurant, owner, or plan..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["ALL", "ACTIVE", "TRIAL", "RENEWAL_DUE", "PAST_DUE"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                statusFilter === st
                  ? "bg-[#18181B] text-white shadow-xs"
                  : "bg-zinc-50 text-zinc-600 border border-zinc-200/70 hover:bg-zinc-100"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
          <Link href="/super-admin/subscriptions/plans">
            <button className="rounded-full bg-zinc-900 text-white text-[11px] font-semibold px-3 py-1 hover:bg-zinc-800 ml-1">
              Pricing Plans →
            </button>
          </Link>
        </div>
      </div>

      {/* Subscriptions Table */}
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

                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        sub.status === "ACTIVE"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : sub.status === "TRIAL"
                          ? "bg-[#F4F4F5] text-[#18181B]"
                          : sub.status === "PAST_DUE"
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : "bg-[#FEE2E2] text-[#DC2626]"
                      }`}
                    >
                      {sub.status}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      onClick={() => {
                        setSelectedSub(sub)
                        setNewPlanId(sub.plan_id)
                      }}
                      className="h-7 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors"
                    >
                      Change Plan
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Change Plan Modal */}
      <Dialog open={selectedSub !== null} onOpenChange={() => setSelectedSub(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">Modify Plan: {selectedSub?.restaurant_name}</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Select the new tier and provide an administrative adjustment reason.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700">Target Monthly Tier</label>
              <select
                value={newPlanId}
                onChange={(e) => setNewPlanId(e.target.value)}
                className="w-full h-9 rounded-2xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
              >
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatCurrency(plan.monthly_price)}/mo (Max {plan.max_branches} Branches)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-700">Audit Reason (Required)</label>
              <Textarea
                placeholder="Explain the reason for modifying this restaurant's tier..."
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                rows={3}
                className="rounded-2xl text-xs"
                required
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <button
              onClick={() => setSelectedSub(null)}
              disabled={isSubmitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              onClick={handleChangePlan}
              disabled={isSubmitting || !adjustmentReason.trim()}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#3F3F46] shadow-xs"
            >
              {isSubmitting ? "Updating..." : "Save Plan Change"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

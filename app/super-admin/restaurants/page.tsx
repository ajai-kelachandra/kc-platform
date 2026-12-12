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
  Search,
  Download,
  Eye,
  Ban,
  CheckCircle,
  XCircle,
  Store,
  ArrowUpRight,
  ShieldCheck,
  Building2,
  Clock,
  Loader2,
  RefreshCw
} from "lucide-react"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { usePlatformData, runRestaurantAction, downloadCsv } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { PlanCell } from "@/components/super-admin/plan-cell"
import { AddRestaurantDialog } from "@/components/super-admin/add-restaurant-dialog"
import { Restaurant } from "@/types/platform"

export default function RestaurantsPage() {
  const { data: restaurantsList, loading, error, reload } = usePlatformData<Restaurant[]>("restaurants", [])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "ACTIVE" | "PENDING" | "SUSPENDED">("all")

  // Modal states
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)
  const [actionType, setActionType] = useState<"approve" | "reject" | "suspend" | "activate" | null>(null)
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const activeCount = restaurantsList.filter((r) => r.operational_status === "ACTIVE" && r.registration_status === "APPROVED").length
  const pendingCount = restaurantsList.filter((r) => r.registration_status === "PENDING").length
  const suspendedCount = restaurantsList.filter((r) => r.operational_status === "SUSPENDED").length

  const filteredRestaurants = restaurantsList.filter((restaurant) => {
    const matchesSearch =
      restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      restaurant.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      restaurant.email.toLowerCase().includes(searchQuery.toLowerCase())

    let matchesStatus = true
    if (statusFilter === "ACTIVE") {
      matchesStatus = restaurant.operational_status === "ACTIVE" && restaurant.registration_status === "APPROVED"
    } else if (statusFilter === "PENDING") {
      matchesStatus = restaurant.registration_status === "PENDING"
    } else if (statusFilter === "SUSPENDED") {
      matchesStatus = restaurant.operational_status === "SUSPENDED"
    }

    return matchesSearch && matchesStatus
  })

  const handleActionConfirm = async () => {
    if (!selectedRestaurant || !actionType) return
    setIsSubmitting(true)

    const ok = await runRestaurantAction(selectedRestaurant.id, actionType, reason)
    if (ok) {
      await reload()
      setActionType(null)
      setSelectedRestaurant(null)
      setReason("")
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Restaurants Directory"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Restaurants" }
        ]}
      />
      <DataStatus loading={loading} error={error} />
      <div className="flex justify-end">
        <AddRestaurantDialog onAdded={reload} />
      </div>

      {/* 4 Quick Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Blue Card */}
        <div
          onClick={() => setStatusFilter("all")}
          className="cursor-pointer relative overflow-hidden rounded-3xl bg-[#18181B] p-5 text-white shadow-lg shadow-[#18181B]/20 flex flex-col justify-between min-h-[125px] transition-transform active:scale-[0.98]"
        >
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-xs">
              <Store className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#4ADE80] px-2 py-0.5 text-[9px] font-bold text-[#064E3B]">
              Total
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-white/80 uppercase tracking-wider">All Tenants</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-white">{restaurantsList.length}</span>
              <span className="text-[10px] text-white/70">Registered establishments</span>
            </div>
          </div>
        </div>

        {/* Card 2: Pending */}
        <div
          onClick={() => setStatusFilter("PENDING")}
          className={`cursor-pointer rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border transition-all flex flex-col justify-between min-h-[125px] ${
            statusFilter === "PENDING" ? "border-[#18181B] ring-2 ring-[#18181B]/20" : "border-zinc-100/80"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-bold text-[#B45309]">
              Review
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Pending Approvals</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{pendingCount}</span>
              <span className="text-[10px] text-zinc-400">Awaiting license check</span>
            </div>
          </div>
        </div>

        {/* Card 3: Active */}
        <div
          onClick={() => setStatusFilter("ACTIVE")}
          className={`cursor-pointer rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border transition-all flex flex-col justify-between min-h-[125px] ${
            statusFilter === "ACTIVE" ? "border-[#18181B] ring-2 ring-[#18181B]/20" : "border-zinc-100/80"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-emerald-600">
              <CheckCircle className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
              Operating
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Active & Operating</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{activeCount}</span>
              <span className="text-[10px] text-zinc-400">Serving QR orders</span>
            </div>
          </div>
        </div>

        {/* Card 4: Suspended */}
        <div
          onClick={() => setStatusFilter("SUSPENDED")}
          className={`cursor-pointer rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border transition-all flex flex-col justify-between min-h-[125px] ${
            statusFilter === "SUSPENDED" ? "border-[#18181B] ring-2 ring-[#18181B]/20" : "border-zinc-100/80"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-200/60 bg-zinc-50 text-red-600">
              <Ban className="h-4 w-4" />
            </div>
            <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[9px] font-bold text-[#DC2626]">
              Hold
            </span>
          </div>
          <div className="space-y-0.5 mt-2">
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">Suspended Tenants</p>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-black text-zinc-900">{suspendedCount}</span>
              <span className="text-[10px] text-zinc-400">Policy / Past due hold</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar Container */}
      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search by restaurant, owner, or email..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto">
          {[
            { id: "all", label: `All (${restaurantsList.length})` },
            { id: "ACTIVE", label: `Active (${activeCount})` },
            { id: "PENDING", label: `Pending (${pendingCount})` },
            { id: "SUSPENDED", label: `Suspended (${suspendedCount})` },
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStatusFilter(pill.id as any)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                statusFilter === pill.id
                  ? "bg-[#18181B] text-white shadow-xs"
                  : "bg-zinc-50 text-zinc-600 border border-zinc-200/70 hover:bg-zinc-100"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Directory Table Container */}
      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead className="border-b border-zinc-100 text-[11px] font-semibold text-zinc-400">
              <tr>
                <th className="px-5 py-3">Restaurant</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Outlets</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredRestaurants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-xs text-zinc-400">
                    No restaurants found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRestaurants.map((restaurant) => {
                  const state =
                    restaurant.registration_status === "PENDING"
                      ? { label: "Pending", style: "bg-[#FEF3C7] text-[#B45309]" }
                      : restaurant.registration_status === "REJECTED"
                      ? { label: "Rejected", style: "bg-[#FEE2E2] text-[#DC2626]" }
                      : restaurant.operational_status === "SUSPENDED"
                      ? { label: "Suspended", style: "bg-[#FEE2E2] text-[#DC2626]" }
                      : restaurant.operational_status === "CLOSED"
                      ? { label: "Closed", style: "bg-zinc-100 text-zinc-600" }
                      : { label: "Active", style: "bg-[#DCFCE7] text-[#15803D]" }
                  const open = (action: "approve" | "reject" | "suspend" | "activate") => {
                    setSelectedRestaurant(restaurant)
                    setActionType(action)
                  }
                  const button = "h-8 rounded-full px-3.5 text-[11px] font-semibold transition-colors"

                  return (
                    <tr key={restaurant.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-5 py-4">
                        <Link href={`/super-admin/restaurants/${restaurant.id}`} className="group flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4F4F5] text-xs font-bold uppercase text-[#18181B]">
                            {restaurant.name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0]).join("")}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[13px] font-bold text-zinc-900 group-hover:text-[#18181B]">
                              {restaurant.name}
                            </span>
                            <span className="block text-[11px] text-zinc-500">{restaurant.owner_name}</span>
                          </span>
                        </Link>
                      </td>

                      <td className="px-4 py-4">
                        <p className="text-xs text-zinc-700">{restaurant.email}</p>
                        <p className="text-[11px] text-zinc-400 mt-0.5 whitespace-nowrap">{restaurant.phone}</p>
                      </td>

                      <td className="px-4 py-4">
                        <PlanCell restaurant={restaurant} onChanged={reload} />
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${state.style}`}>
                          {state.label}
                        </span>
                        <p className="text-[10px] text-zinc-400 mt-1 whitespace-nowrap">Added {formatDate(restaurant.created_at)}</p>
                      </td>

                      <td className="px-4 py-4 text-center text-xs font-semibold text-zinc-700">
                        {restaurant.branches_count}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                          {restaurant.registration_status === "PENDING" && (
                            <>
                              <button onClick={() => open("approve")} className={`${button} bg-[#18181B] text-white hover:bg-[#3F3F46]`}>
                                Approve
                              </button>
                              <button onClick={() => open("reject")} className={`${button} bg-red-50 text-red-600 hover:bg-red-100`}>
                                Reject
                              </button>
                            </>
                          )}
                          {restaurant.operational_status === "ACTIVE" && restaurant.registration_status === "APPROVED" && (
                            <button onClick={() => open("suspend")} className={`${button} border border-zinc-200 text-red-600 hover:bg-red-50`}>
                              Suspend
                            </button>
                          )}
                          {restaurant.operational_status === "SUSPENDED" && (
                            <button onClick={() => open("activate")} className={`${button} bg-[#DCFCE7] text-[#15803D] hover:bg-[#bbf7d0]`}>
                              Reactivate
                            </button>
                          )}
                          <Link
                            href={`/super-admin/restaurants/${restaurant.id}`}
                            aria-label={`View ${restaurant.name}`}
                            title="View details"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-50 hover:text-[#18181B]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Dialog (Approve / Reject / Suspend / Activate) */}
      <Dialog open={actionType !== null} onOpenChange={() => setActionType(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">
              {actionType === "approve" && `Approve ${selectedRestaurant?.name}`}
              {actionType === "reject" && `Reject Registration: ${selectedRestaurant?.name}`}
              {actionType === "suspend" && `Suspend Tenant: ${selectedRestaurant?.name}`}
              {actionType === "activate" && `Reactivate Tenant: ${selectedRestaurant?.name}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              {actionType === "approve" &&
                "Marks this restaurant as approved and active, and starts its 14-day free trial. No email or login is sent to the owner."}
              {actionType === "reject" &&
                "Rejecting needs a reason, which is saved with the record. The owner is not emailed."}
              {actionType === "suspend" &&
                "Marks this restaurant as suspended. Its records are kept."}
              {actionType === "activate" &&
                "Marks this restaurant as active again."}
            </DialogDescription>
          </DialogHeader>

          {(actionType === "reject" || actionType === "suspend") && (
            <div className="space-y-1.5 py-2">
              <label className="text-[11px] font-semibold text-zinc-700">
                {actionType === "reject" ? "Rejection Reason (Required)" : "Suspension Reason (Required)"}
              </label>
              <Textarea
                placeholder="Explain the administrative reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="rounded-2xl text-xs"
                required
              />
            </div>
          )}

          {actionType === "approve" && (
            <div className="space-y-1.5 py-2">
              <label className="text-[11px] font-semibold text-zinc-700">Internal Approval Note (Optional)</label>
              <Textarea
                placeholder="Add verification notes..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                className="rounded-2xl text-xs"
              />
            </div>
          )}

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
              disabled={
                isSubmitting ||
                ((actionType === "reject" || actionType === "suspend") && !reason.trim())
              }
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs ${
                actionType === "reject" || actionType === "suspend"
                  ? "bg-[#EF4444] hover:bg-[#dc2626]"
                  : "bg-[#18181B] hover:bg-[#3F3F46]"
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

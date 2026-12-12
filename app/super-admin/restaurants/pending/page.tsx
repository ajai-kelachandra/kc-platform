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
  CheckCircle2,
  XCircle,
  FileText,
  Building2,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  ArrowRight
} from "lucide-react"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { usePlatformData, runRestaurantAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Restaurant } from "@/types/platform"

export default function PendingApprovalsPage() {
  const { data, loading, error, reload } = usePlatformData<Restaurant[]>("restaurants", [])
  const pendingList = data.filter((r) => r.registration_status === "PENDING")
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)
  const [actionType, setActionType] = useState<"approve" | "reject" | null>(null)
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleAction = async () => {
    if (!selectedRestaurant || !actionType) return
    setIsSubmitting(true)
    if (await runRestaurantAction(selectedRestaurant.id, actionType, reason)) {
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
        title="Pending Registrations"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Restaurants", href: "/super-admin/restaurants" },
          { label: "Pending Approvals" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      {/* Header Bar */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Review Applications ({pendingList.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Verify submitted business licenses, address validation, and assign initial trials
          </p>
        </div>
        <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-[10px] font-bold text-[#B45309] flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          {pendingList.length} Awaiting Verification
        </span>
      </div>

      {loading || error ? null : pendingList.length === 0 ? (
        <div className="rounded-3xl bg-white p-12 text-center shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-zinc-900">Queue is Clear</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            All submitted restaurant applications have been reviewed.
          </p>
          <Link href="/super-admin/restaurants" className="inline-block mt-2">
            <button className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#3F3F46]">
              View All Restaurants
            </button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {pendingList.map((restaurant) => (
            <div
              key={restaurant.id}
              className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4"
            >
              {/* Card Top Row */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-100">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-zinc-900">{restaurant.name}</h3>
                    <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-bold text-[#B45309]">
                      Pending Review
                    </span>
                    <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">
                      Plan: {restaurant.plan_name}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> Submitted on {formatDate(restaurant.created_at)}
                    </span>
                    <span>•</span>
                    <span>Branch Count: {restaurant.branches_count}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setSelectedRestaurant(restaurant)
                      setActionType("reject")
                    }}
                    className="rounded-full bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-100 transition-colors"
                  >
                    Reject Application
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRestaurant(restaurant)
                      setActionType("approve")
                    }}
                    className="rounded-full bg-[#18181B] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#3F3F46] shadow-xs transition-colors"
                  >
                    Approve & Activate
                  </button>
                </div>
              </div>

              {/* 3-Column Inspection Grid */}
              <div className="grid md:grid-cols-3 gap-4 text-xs">
                {/* Business Address */}
                <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-1.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Business Address & Licenses
                  </p>
                  <p className="text-zinc-800 text-[11px] flex items-start gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0 mt-0.5" />
                    <span>{restaurant.business_address}</span>
                  </p>
                  <div className="pt-1 text-[10px] text-zinc-500 space-y-0.5">
                    <p><strong className="text-zinc-700">GSTIN:</strong> {restaurant.gst_number || "Not provided"}</p>
                    <p><strong className="text-zinc-700">FSSAI:</strong> {restaurant.fssai_license || "Not provided"}</p>
                  </div>
                </div>

                {/* Owner Contact */}
                <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-1.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Owner Details
                  </p>
                  <p className="text-zinc-900 font-bold text-[11px] flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{restaurant.owner_name}</span>
                  </p>
                  <div className="pt-1 text-[10px] text-zinc-500 space-y-0.5">
                    <p className="flex items-center gap-1.5"><Mail className="h-3 w-3 text-zinc-400" /> {restaurant.email}</p>
                    <p className="flex items-center gap-1.5"><Phone className="h-3 w-3 text-zinc-400" /> {restaurant.phone}</p>
                  </div>
                </div>

                {/* Uploaded Documents */}
                <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-1.5">
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Uploaded Verification Files
                  </p>
                  <div className="space-y-1.5">
                    {restaurant.documents && restaurant.documents.length > 0 ? (
                      restaurant.documents.map((doc, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-xl bg-white border border-zinc-200/70 text-[11px]"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <FileText className="h-3.5 w-3.5 text-[#18181B] shrink-0" />
                            <span className="font-medium text-zinc-800 truncate">{doc.name}</span>
                          </div>
                          <span className="text-[9px] font-bold text-zinc-400 uppercase">{doc.type}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[10px] text-zinc-400 italic">No files attached</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Approval / Rejection Dialog */}
      <Dialog open={actionType !== null} onOpenChange={() => setActionType(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">
              {actionType === "approve"
                ? `Approve ${selectedRestaurant?.name}`
                : `Reject Application: ${selectedRestaurant?.name}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              {actionType === "approve"
                ? "Marks this restaurant as approved and active, and starts its 14-day free trial. It does not create a login."
                : "Rejecting needs a reason, which is saved with the record. The owner is not emailed."}
            </DialogDescription>
          </DialogHeader>

          {actionType === "reject" ? (
            <div className="space-y-1.5 py-2">
              <label className="text-[11px] font-semibold text-zinc-700">Rejection Reason (Required)</label>
              <Textarea
                placeholder="Explain why the application is rejected..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="rounded-2xl text-xs"
                required
              />
            </div>
          ) : (
            <div className="space-y-1.5 py-2">
              <label className="text-[11px] font-semibold text-zinc-700">Internal Note (Optional)</label>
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
              onClick={handleAction}
              disabled={isSubmitting || (actionType === "reject" && !reason.trim())}
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs ${
                actionType === "reject" ? "bg-[#EF4444] hover:bg-[#dc2626]" : "bg-[#18181B] hover:bg-[#3F3F46]"
              }`}
            >
              {isSubmitting ? "Processing..." : actionType === "approve" ? "Confirm Approval" : "Confirm Rejection"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

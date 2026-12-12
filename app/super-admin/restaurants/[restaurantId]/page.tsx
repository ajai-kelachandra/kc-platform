"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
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
  Store,
  Building2,
  CreditCard,
  BarChart2,
  History,
  CheckCircle,
  Ban,
  XCircle,
  Mail,
  Phone,
  MapPin,
  Calendar,
  FileText,
  User,
  Users,
  UtensilsCrossed,
  Receipt,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight
} from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency, formatDateTime } from "@/lib/utils"
import { OwnerAccess } from "@/components/super-admin/owner-access"
import { usePlatformData, runRestaurantAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Restaurant, RestaurantBranch, SubscriptionPayment, AuditLog } from "@/types/platform"

type RestaurantDetail = Restaurant & { branches: RestaurantBranch[]; monthly_amount: number }

export default function RestaurantDetailPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>()
  const { data, loading, error, reload } = usePlatformData<RestaurantDetail[]>("restaurants", [])
  const restaurant = data.find((r) => r.id === restaurantId)

  if (!restaurant) {
    return (
      <div className="space-y-4 pb-6">
        <Topbar title="Restaurant" breadcrumb={[{ label: "Restaurants", href: "/super-admin/restaurants" }]} />
        <DataStatus loading={loading} error={error} />
        {!loading && !error && <p className="text-xs text-zinc-500">Restaurant not found.</p>}
      </div>
    )
  }

  return <RestaurantDetailView restaurant={restaurant} reload={reload} />
}

function RestaurantDetailView({ restaurant, reload }: { restaurant: RestaurantDetail; reload: () => Promise<void> }) {
  const router = useRouter()
  const branches = restaurant.branches
  const allPayments = usePlatformData<SubscriptionPayment[]>("payments", [])
  const allEvents = usePlatformData<AuditLog[]>("audit-logs", [])
  const payments = allPayments.data.filter((p) => p.restaurant_id === restaurant.id)
  const auditEvents = allEvents.data.filter((a) => a.restaurant_id === restaurant.id)

  // Dialog actions
  const [actionType, setActionType] = useState<"approve" | "reject" | "suspend" | "activate" | "close" | null>(null)
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleActionConfirm = async () => {
    if (!actionType) return
    setIsSubmitting(true)
    if (await runRestaurantAction(restaurant.id, actionType, reason)) {
      await Promise.all([reload(), allEvents.reload()])
      setActionType(null)
      setReason("")
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title={restaurant.name}
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Restaurants", href: "/super-admin/restaurants" },
          { label: restaurant.name }
        ]}
      />

      {/* Top Profile Summary Card */}
      <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Link href="/super-admin/restaurants">
            <button className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-50 border border-zinc-200/70 text-zinc-600 hover:text-zinc-900 mt-1">
              <ArrowLeft className="h-4 w-4" />
            </button>
          </Link>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-zinc-900">{restaurant.name}</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                  restaurant.registration_status === "APPROVED"
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : restaurant.registration_status === "PENDING"
                    ? "bg-[#FEF3C7] text-[#B45309]"
                    : "bg-[#FEE2E2] text-[#DC2626]"
                }`}
              >
                Reg: {restaurant.registration_status}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                  restaurant.operational_status === "ACTIVE"
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : restaurant.operational_status === "SUSPENDED"
                    ? "bg-[#FEE2E2] text-[#DC2626]"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                Status: {restaurant.operational_status}
              </span>
              <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">
                {restaurant.plan_name} Plan
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 flex items-center gap-2 flex-wrap">
              <span>ID: <code className="font-mono text-zinc-600">{restaurant.id}</code></span>
              <span>•</span>
              <span>Owner: <strong className="text-zinc-700">{restaurant.owner_name}</strong></span>
              <span>•</span>
              <span>Registered on {formatDate(restaurant.created_at)}</span>
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {restaurant.registration_status === "PENDING" && (
            <>
              <button
                onClick={() => setActionType("approve")}
                className="h-8 px-3 rounded-full bg-[#18181B] text-white text-xs font-semibold hover:bg-[#3F3F46] shadow-xs flex items-center gap-1.5"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Approve
              </button>
              <button
                onClick={() => setActionType("reject")}
                className="h-8 px-3 rounded-full bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 flex items-center gap-1.5"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
            </>
          )}

          {restaurant.operational_status === "ACTIVE" && restaurant.registration_status === "APPROVED" && (
            <button
              onClick={() => setActionType("suspend")}
              className="h-8 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-red-600 text-xs font-semibold hover:bg-red-50 flex items-center gap-1.5"
            >
              <Ban className="h-3.5 w-3.5" />
              Suspend
            </button>
          )}

          {restaurant.operational_status === "SUSPENDED" && (
            <button
              onClick={() => setActionType("activate")}
              className="h-8 px-3 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-semibold hover:bg-[#bbf7d0] flex items-center gap-1.5"
            >
              <CheckCircle className="h-3.5 w-3.5" />
              Reactivate
            </button>
          )}

          <button
            onClick={() => setActionType("close")}
            className="h-8 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-zinc-600 text-xs font-semibold hover:text-red-600"
          >
            Close Account
          </button>
        </div>
      </div>

      <OwnerAccess restaurantId={restaurant.id} ownerEmail={restaurant.email} />

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="bg-white border border-zinc-100 p-1 rounded-full shadow-2xs h-auto flex flex-wrap gap-1">
          <TabsTrigger value="overview" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
            Overview
          </TabsTrigger>
          <TabsTrigger value="branches" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
            Branches ({branches.length})
          </TabsTrigger>
          <TabsTrigger value="subscription" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
            Subscription & Invoices
          </TabsTrigger>
          <TabsTrigger value="usage" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
            Usage Metrics
          </TabsTrigger>
          <TabsTrigger value="activity" className="rounded-full text-xs font-semibold px-3.5 py-1.5 data-[state=selected]:bg-[#18181B] data-[state=selected]:text-white">
            Audit Trail ({auditEvents.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. OVERVIEW */}
        <TabsContent value="overview">
          <div className="grid md:grid-cols-2 gap-4 mt-3">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Business Credentials</h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0 mt-0.5" />
                  <span className="text-zinc-700 text-[11px]">{restaurant.business_address}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 text-[11px]">
                  <div>
                    <span className="text-zinc-400">GSTIN:</span>
                    <p className="font-mono font-bold text-zinc-800">{restaurant.gst_number || "None"}</p>
                  </div>
                  <div>
                    <span className="text-zinc-400">FSSAI License:</span>
                    <p className="font-mono font-bold text-zinc-800">{restaurant.fssai_license || "None"}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Owner Contact</h3>
              <div className="space-y-2 text-xs text-zinc-700">
                <p className="flex items-center gap-2"><User className="h-3.5 w-3.5 text-zinc-400" /> <span className="font-semibold text-zinc-900">{restaurant.owner_name}</span></p>
                <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-zinc-400" /> <span>{restaurant.email}</span></p>
                <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-zinc-400" /> <span>{restaurant.phone}</span></p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* 2. BRANCHES */}
        <TabsContent value="branches">
          <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden mt-3">
            <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Outlets & Physical Stores</span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-600">{branches.length} Outlets</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Branch Name</th>
                    <th className="px-5 py-3">Address</th>
                    <th className="px-5 py-3 text-center">Active Tables</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {branches.map((b) => (
                    <tr key={b.id} className="hover:bg-zinc-50/70">
                      <td className="px-5 py-3 font-semibold text-zinc-900">{b.name}</td>
                      <td className="px-5 py-3 text-[11px] text-zinc-500 max-w-xs">{b.address}</td>
                      <td className="px-5 py-3 text-center font-bold text-zinc-900">{b.tables_count}</td>
                      <td className="px-5 py-3 text-right">
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">{b.is_active ? "ACTIVE" : "INACTIVE"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* 3. SUBSCRIPTION */}
        <TabsContent value="subscription">
          <div className="space-y-4 mt-3">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-3xl bg-[#18181B] p-5 text-white shadow-lg shadow-[#18181B]/20">
                <p className="text-[10px] font-medium text-white/80 uppercase">Active Tier</p>
                <p className="text-xl font-black text-white mt-1">{restaurant.plan_name}</p>
                <p className="text-[10px] text-white/70">Billed monthly recurring</p>
              </div>
              <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
                <p className="text-[10px] font-medium text-zinc-400 uppercase">Monthly Charge</p>
                <p className="text-xl font-black text-zinc-900 mt-1">
                  {restaurant.monthly_amount ? formatCurrency(restaurant.monthly_amount) : "—"}
                </p>
                <p className="text-[10px] text-zinc-400">Excluding GST</p>
              </div>
              <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
                <p className="text-[10px] font-medium text-zinc-400 uppercase">Status</p>
                <div className="mt-1">
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                    {restaurant.subscription_status}
                  </span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1.5">Renews automatically</p>
              </div>
            </div>

            <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
              <div className="p-4 border-b border-zinc-100">
                <span className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Subscription Invoices</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-5 py-3">Invoice ID</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-50/70">
                        <td className="px-5 py-3 font-mono text-[11px] font-semibold text-zinc-800">{p.id}</td>
                        <td className="px-5 py-3 font-bold text-zinc-900">{formatCurrency(p.amount)}</td>
                        <td className="px-5 py-3">
                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
                            {p.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right text-[11px] text-zinc-400">
                          {p.paid_at ? formatDateTime(p.paid_at) : formatDate(p.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* 4. USAGE */}
        <TabsContent value="usage">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3">
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
              <p className="text-[10px] font-medium text-zinc-400 uppercase">Customer Orders</p>
              <p className="text-xl font-black text-zinc-900 mt-1">—</p>
            </div>
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
              <p className="text-[10px] font-medium text-zinc-400 uppercase">Total Tables</p>
              <p className="text-xl font-black text-zinc-900 mt-1">{restaurant.tables_count}</p>
            </div>
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
              <p className="text-[10px] font-medium text-zinc-400 uppercase">Staff Accounts</p>
              <p className="text-xl font-black text-zinc-900 mt-1">—</p>
            </div>
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
              <p className="text-[10px] font-medium text-zinc-400 uppercase">Gross Food Volume</p>
              <p className="text-xl font-black text-zinc-900 mt-1">—</p>
            </div>
          </div>
        </TabsContent>

        {/* 5. ACTIVITY */}
        <TabsContent value="activity">
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 mt-3 space-y-3">
            <span className="text-xs font-bold text-zinc-900 uppercase tracking-wider block">Audit History</span>
            <div className="divide-y divide-zinc-100 text-xs">
              {auditEvents.map((ev) => (
                <div key={ev.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-zinc-900">{ev.action}</span>
                    <span className="text-zinc-400">{formatDateTime(ev.created_at)}</span>
                  </div>
                  <p className="text-[10px] text-zinc-500">By {ev.actor_name} ({ev.actor_role})</p>
                  {ev.reason && (
                    <p className="text-[10px] text-zinc-700 bg-zinc-50 p-2 rounded-xl border border-zinc-100">
                      Reason: {ev.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Confirmation Dialog */}
      <Dialog open={actionType !== null} onOpenChange={() => setActionType(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">
              {actionType === "approve" && `Approve ${restaurant.name}`}
              {actionType === "reject" && `Reject Registration: ${restaurant.name}`}
              {actionType === "suspend" && `Suspend Tenant: ${restaurant.name}`}
              {actionType === "activate" && `Reactivate Tenant: ${restaurant.name}`}
              {actionType === "close" && `Permanently Close Account: ${restaurant.name}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Provide justification for this administrative action.
            </DialogDescription>
          </DialogHeader>

          {(actionType === "reject" || actionType === "suspend" || actionType === "close") && (
            <div className="space-y-1.5 py-2">
              <label className="text-[11px] font-semibold text-zinc-700">Reason (Required)</label>
              <Textarea
                placeholder="Explain the reason for this administrative action..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="rounded-2xl text-xs"
                required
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
                ((actionType === "reject" || actionType === "suspend" || actionType === "close") &&
                  !reason.trim())
              }
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs ${
                actionType === "reject" || actionType === "suspend" || actionType === "close"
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

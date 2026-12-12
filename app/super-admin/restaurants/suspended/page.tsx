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
import { Search, Eye, CheckCircle, Ban, AlertOctagon, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { formatDate } from "@/lib/utils"
import { usePlatformData, runRestaurantAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Restaurant } from "@/types/platform"

export default function SuspendedRestaurantsPage() {
  const { data, loading, error, reload } = usePlatformData<Restaurant[]>("restaurants", [])
  const restaurantsList = data.filter((r) => r.operational_status === "SUSPENDED")
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)
  const [activateModalOpen, setActivateModalOpen] = useState(false)
  const [note, setNote] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const filtered = restaurantsList.filter((r) =>
    r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.email.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleReactivate = async () => {
    if (!selectedRestaurant) return
    setIsSubmitting(true)
    if (await runRestaurantAction(selectedRestaurant.id, "activate", note)) {
      await reload()
      setActivateModalOpen(false)
      setSelectedRestaurant(null)
      setNote("")
    }
    setIsSubmitting(false)
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Suspended Restaurants"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Restaurants", href: "/super-admin/restaurants" },
          { label: "Suspended" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Suspended Tenants ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Restaurants temporarily restricted due to policy violation or grace expiration
          </p>
        </div>
        <span className="rounded-full bg-[#FEE2E2] px-3 py-1 text-[10px] font-bold text-[#DC2626] flex items-center gap-1.5">
          <AlertOctagon className="h-3.5 w-3.5" />
          {filtered.length} Suspended
        </span>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search suspended tenants..."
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
                <th className="px-5 py-3.5">Suspension Date</th>
                <th className="px-5 py-3.5">Reason for Action</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-400 text-xs">
                    No suspended restaurants recorded.
                  </td>
                </tr>
              ) : (
                filtered.map((restaurant) => (
                  <tr key={restaurant.id} className="hover:bg-zinc-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/super-admin/restaurants/${restaurant.id}`}
                        className="font-bold text-zinc-900 hover:text-[#18181B] flex items-center gap-1"
                      >
                        {restaurant.name}
                        <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                      </Link>
                      <p className="text-[10px] text-zinc-400 mt-0.5">{restaurant.owner_name}</p>
                    </td>

                    <td className="px-5 py-3.5 text-[11px] text-zinc-600 whitespace-nowrap">
                      {restaurant.suspended_at ? formatDate(restaurant.suspended_at) : "N/A"}
                    </td>

                    <td className="px-5 py-3.5 text-xs text-red-600 max-w-sm">
                      <div className="flex items-start gap-1.5 p-2 rounded-xl bg-red-50/70 border border-red-100 text-[11px]">
                        <Ban className="h-3.5 w-3.5 text-red-600 shrink-0 mt-0.5" />
                        <span>{restaurant.suspension_reason || "Policy hold"}</span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-zinc-900 text-[11px]">
                      {restaurant.plan_name}
                    </td>

                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/super-admin/restaurants/${restaurant.id}`}>
                          <button className="h-7 px-2.5 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 transition-colors">
                            Details
                          </button>
                        </Link>
                        <button
                          onClick={() => {
                            setSelectedRestaurant(restaurant)
                            setActivateModalOpen(true)
                          }}
                          className="h-7 px-2.5 rounded-full bg-[#DCFCE7] text-[10px] font-semibold text-[#15803D] hover:bg-[#bbf7d0] transition-colors"
                        >
                          Reactivate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={activateModalOpen} onOpenChange={setActivateModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">
              Reactivate {selectedRestaurant?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Marks this restaurant as active again.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5 py-2">
            <label className="text-[11px] font-semibold text-zinc-700">Reactivation Note (Optional)</label>
            <Textarea
              placeholder="e.g. Overdue payment resolved by wire transfer..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="rounded-2xl text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <button
              onClick={() => setActivateModalOpen(false)}
              disabled={isSubmitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              onClick={handleReactivate}
              disabled={isSubmitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#3F3F46] shadow-xs"
            >
              {isSubmitting ? "Reactivating..." : "Confirm Reactivation"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, AlertCircle, ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { formatDate, formatCurrency } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { Subscription } from "@/types/platform"

export default function ExpiredSubscriptionsPage() {
  const { data, loading, error } = usePlatformData<Subscription[]>("subscriptions", [])
  const subscriptions = data.filter((s) => s.status === "EXPIRED" || s.status === "CANCELLED")
  const [searchQuery, setSearchQuery] = useState("")

  return (
    <>
      <Topbar
        title="Expired Subscriptions"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Subscriptions", href: "/super-admin/subscriptions" },
          { label: "Expired" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-zinc-900">Expired & Cancelled Subscriptions</h2>
            <p className="text-sm text-zinc-500 mt-1">
              Subscriptions that reached the end of their lifecycle or were terminated
            </p>
          </div>
          <Badge variant="outline" className="text-zinc-600 bg-zinc-100 border-zinc-200 px-3 py-1 text-sm font-medium">
            {subscriptions.length} Expired / Cancelled
          </Badge>
        </div>

        <Card className="border-zinc-200">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="Search expired records..."
                className="pl-9 bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 shadow-sm overflow-hidden">
          <CardContent className="p-0">
            {subscriptions.length === 0 ? (
              <div className="p-12 text-center text-sm text-zinc-500">
                No expired or cancelled subscriptions found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-zinc-50 border-b border-zinc-200">
                    <tr>
                      <th className="px-6 py-3.5 text-xs font-semibold text-zinc-600 uppercase tracking-wider">
                        Restaurant
                      </th>
                      <th className="px-6 py-3.5 text-xs font-semibold text-zinc-600 uppercase tracking-wider">
                        Plan
                      </th>
                      <th className="px-6 py-3.5 text-xs font-semibold text-zinc-600 uppercase tracking-wider">
                        Monthly Rate
                      </th>
                      <th className="px-6 py-3.5 text-xs font-semibold text-zinc-600 uppercase tracking-wider">
                        Cancelled Date
                      </th>
                      <th className="px-6 py-3.5 text-xs font-semibold text-zinc-600 uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 bg-white">
                    {subscriptions
                      .filter((s) => `${s.restaurant_name} ${s.plan_name}`.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((sub) => (
                      <tr key={sub.id} className="hover:bg-zinc-50/80 transition-colors">
                        <td className="px-6 py-4 font-medium text-zinc-900">{sub.restaurant_name}</td>
                        <td className="px-6 py-4">{sub.plan_name}</td>
                        <td className="px-6 py-4 font-semibold text-zinc-900">{formatCurrency(sub.monthly_amount)}</td>
                        <td className="px-6 py-4 text-xs text-zinc-600">
                          {sub.cancelled_at ? formatDate(sub.cancelled_at) : "N/A"}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant="outline">{sub.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

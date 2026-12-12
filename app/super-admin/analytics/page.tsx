"use client"

import { Topbar } from "@/components/super-admin/layout/topbar"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { formatCurrency } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { HabitsChart } from "@/components/super-admin/dashboard/habits-chart"
import { CustomerGrowth } from "@/components/super-admin/dashboard/customer-growth"
import { monthlyActivity, monthlyRecurringRevenue, planDistribution } from "@/lib/platform-stats"
import { Restaurant, Subscription } from "@/types/platform"

const CARD = "rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80"

export default function PlatformAnalyticsPage() {
  const restaurants = usePlatformData<Restaurant[]>("restaurants", [])
  const subscriptions = usePlatformData<Subscription[]>("subscriptions", [])
  const loading = restaurants.loading || subscriptions.loading
  const error = restaurants.error || subscriptions.error

  const list = restaurants.data
  const months = monthlyActivity(list, subscriptions.data)
  const metrics = [
    { label: "Total MRR", value: formatCurrency(monthlyRecurringRevenue(subscriptions.data)) },
    { label: "Active Tenants", value: list.filter((r) => r.operational_status === "ACTIVE" && r.registration_status === "APPROVED").length },
    { label: "Active Outlets", value: list.reduce((sum, r) => sum + r.branches_count, 0) },
    { label: "Tables", value: list.reduce((sum, r) => sum + r.tables_count, 0) },
  ]

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Platform Analytics"
        breadcrumb={[{ label: "Super Admin", href: "/super-admin/dashboard" }, { label: "Analytics" }]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => (
          <div key={m.label} className={CARD}>
            <p className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">{m.label}</p>
            <p className="text-xl font-black text-zinc-900 mt-1">{loading || error ? "—" : m.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <HabitsChart data={months} />
        </div>
        <CustomerGrowth plans={planDistribution(subscriptions.data)} />
      </div>

      <div className={CARD}>
        <h3 className="text-sm font-bold text-zinc-900">New Restaurants</h3>
        <p className="text-[11px] font-medium text-zinc-400 mt-1 mb-3">Registrations in the last 6 months</p>
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months}>
              <CartesianGrid vertical={false} stroke="#F1F5F9" />
              <XAxis dataKey="month" fontSize={10} axisLine={false} tickLine={false} stroke="#94A3B8" />
              <YAxis fontSize={10} axisLine={false} tickLine={false} stroke="#94A3B8" allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="registrations" name="Registrations" fill="#18181B" radius={[8, 8, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[11px] text-zinc-400 mt-3">
          Customer order analytics will appear once restaurants take orders through the platform.
        </p>
      </div>
    </div>
  )
}

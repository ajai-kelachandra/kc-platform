"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { monthlyActivity, monthlyRecurringRevenue, planDistribution } from "@/lib/platform-stats"
import { PlatformNotification, Restaurant, Subscription, SupportTicket } from "@/types/platform"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { HabitsChart } from "@/components/super-admin/dashboard/habits-chart"
import { formatCurrency } from "@/lib/utils"

const PANEL = "rounded-3xl border border-black/5 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.12)]"
const DAY = 24 * 60 * 60 * 1000
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" })

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-sm font-bold text-zinc-900">{title}</h2>
      <p className="mt-0.5 text-[11px] text-zinc-500">{hint}</p>
    </div>
  )
}

type Part<T> = { data: T | null; error: string | null }
type Overview = {
  restaurants: Part<Restaurant[]>
  subscriptions: Part<Subscription[]>
  tickets: Part<SupportTicket[]>
  notifications: Part<PlatformNotification[]>
}

export default function SuperAdminDashboard() {
  const overview = usePlatformData<Overview | null>("overview", null)
  const loading = overview.loading
  const error = overview.error || overview.data?.restaurants.error || overview.data?.subscriptions.error || null
  const ready = !loading && !error
  // Not every platform role may read tickets, so a failure here does not block the page
  const ticketError = overview.data?.tickets.error

  const list = overview.data?.restaurants.data ?? []
  const subs = overview.data?.subscriptions.data ?? []
  const tickets = overview.data?.tickets.data ?? []
  const pending = list.filter((r) => r.registration_status === "PENDING")
  const suspended = list.filter((r) => r.operational_status === "SUSPENDED").length
  const active = list.filter((r) => r.operational_status === "ACTIVE" && r.registration_status === "APPROVED").length
  const trials = subs.filter((s) => s.status === "TRIAL")

  const figures = [
    { label: "Monthly recurring revenue", value: formatCurrency(monthlyRecurringRevenue(subs)), href: "/super-admin/subscriptions" },
    { label: "Restaurants", value: list.length, href: "/super-admin/restaurants" },
    { label: "Paying subscriptions", value: subs.filter((s) => s.status === "ACTIVE").length, href: "/super-admin/subscriptions" },
    { label: "On free trial", value: trials.length, href: "/super-admin/subscriptions" },
  ]

  // Everything waiting for a decision. The clock is only read once data has arrived.
  const attention = ready
    ? [
        ...pending.map((r) => ({
          id: r.id,
          kind: "Approval",
          chip: "bg-amber-100 text-amber-800",
          title: r.name,
          detail: `Registered ${shortDate(r.created_at)}`,
          href: `/super-admin/restaurants/${r.id}`,
        })),
        ...tickets
          .filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS")
          .map((t) => ({
            id: t.id,
            kind: "Support",
            chip: "bg-[#F4F4F5] text-[#3F3F46]",
            title: t.subject,
            detail: `${t.restaurant_name}, opened ${shortDate(t.created_at)}`,
            href: `/super-admin/support/${t.id}`,
          })),
        ...trials
          .filter((s) => new Date(s.current_period_end).getTime() - Date.now() < 7 * DAY)
          .map((s) => ({
            id: s.id,
            kind: "Trial",
            chip: "bg-rose-100 text-rose-700",
            title: s.restaurant_name,
            detail: `${new Date(s.current_period_end).getTime() < Date.now() ? "Ended" : "Ends"} ${shortDate(s.current_period_end)}`,
            href: "/super-admin/subscriptions",
          })),
      ]
    : []

  const statuses = [
    { label: "Active", value: active, color: "#18181B" },
    { label: "Pending approval", value: pending.length, color: "#F59E0B" },
    { label: "Suspended", value: suspended, color: "#EF4444" },
  ]
  const plans = planDistribution(subs)
  const planTotal = plans.reduce((sum, p) => sum + p.value, 0)
  const newest = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)

  return (
    <div className="space-y-4 pb-6">
      <Topbar title="Platform Overview" notifications={overview.data?.notifications.data ?? []} />
      <DataStatus loading={loading} error={error} />

      <dl className={`${PANEL} grid grid-cols-2 gap-y-5 lg:grid-cols-4 lg:divide-x lg:divide-zinc-200`}>
        {figures.map((f) => (
          <div key={f.label} className="lg:px-5 lg:first:pl-0">
            <dt className="text-[11px] text-zinc-500">{f.label}</dt>
            <dd className="mt-2 text-3xl font-medium tabular-nums tracking-tight text-zinc-900">
              <Link href={f.href} className="hover:text-[#8A6D32]">{ready ? f.value : "-"}</Link>
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <section className={PANEL}>
            <Heading title="Needs your attention" hint="Approvals, open support requests and trials ending within a week" />
            {ticketError && <p className="mb-2 text-[11px] text-red-600">Support requests could not be loaded.</p>}
            {attention.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">{ready ? "Nothing is waiting for you." : "Loading..."}</p>
            ) : (
              <ul className="max-h-80 divide-y divide-zinc-100 overflow-y-auto">
                {attention.map((item) => (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link href={item.href} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-zinc-50">
                      <span className={`w-16 shrink-0 rounded-md py-1 text-center text-[11px] ${item.chip}`}>{item.kind}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-zinc-900">{item.title}</span>
                        <span className="block truncate text-[11px] text-zinc-500">{item.detail}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <HabitsChart data={monthlyActivity(list, subs)} />
        </div>

        <div className="space-y-4">
          <section className={PANEL}>
            <Heading title="Restaurant status" hint="All registered restaurants" />
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden="true">
              {statuses.map((s) => s.value > 0 && <div key={s.label} style={{ flexGrow: s.value, backgroundColor: s.color }} />)}
            </div>
            <ul className="mt-3 space-y-2">
              {statuses.map((s) => (
                <li key={s.label} className="flex items-center gap-2 text-xs text-zinc-700">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.label}
                  <span className="ml-auto font-bold tabular-nums text-zinc-900">{s.value}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={PANEL}>
            <Heading title="Plans" hint="Active and trial subscriptions" />
            {planTotal === 0 && <p className="text-[11px] text-zinc-500">No subscriptions yet.</p>}
            <ul className="space-y-3">
              {plans.map((plan) => (
                <li key={plan.name} className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-700">
                    {plan.name}
                    <span className="font-bold tabular-nums text-zinc-900">{plan.value}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-[#18181B]" style={{ width: `${(plan.value / planTotal) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={PANEL}>
            <Heading title="Newest restaurants" hint="Latest registrations" />
            {newest.length === 0 && <p className="text-[11px] text-zinc-500">No restaurants yet.</p>}
            <ul className="divide-y divide-zinc-100">
              {newest.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <Link href={`/super-admin/restaurants/${r.id}`} className="truncate text-zinc-900 hover:underline">{r.name}</Link>
                  <span className="shrink-0 text-[11px] text-zinc-500">{shortDate(r.created_at)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}

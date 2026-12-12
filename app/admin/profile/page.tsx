"use client"

import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { SetupChecklist } from "@/components/restaurant-admin/setup-checklist"
import { PANEL, PanelTitle } from "@/components/restaurant-admin/ui"

export default function RestaurantProfilePage() {
  const user = useRestaurant()
  const rows = user
    ? [
        { label: "Email", value: user.email },
        { label: "Role", value: user.role.charAt(0) + user.role.slice(1).toLowerCase() },
        { label: "Restaurant", value: user.restaurant.name },
      ]
    : []

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Profile" subtitle="Your account and what is left to set up." />

      <section className={`${PANEL} max-w-2xl`}>
        <PanelTitle title="Account" hint="Who you are signed in as" />
        <dl className="divide-y divide-white">
          {rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-3 py-2 text-xs">
              <dt className="text-zinc-500">{row.label}</dt>
              <dd className="truncate text-zinc-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="max-w-2xl">
        <SetupChecklist />
      </div>
    </div>
  )
}

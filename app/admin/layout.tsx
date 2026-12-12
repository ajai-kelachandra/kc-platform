import { Suspense } from "react"
import { RestaurantAdminShell } from "@/components/restaurant-admin/layout/shell"

export default function RestaurantAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <RestaurantAdminShell>{children}</RestaurantAdminShell>
    </Suspense>
  )
}

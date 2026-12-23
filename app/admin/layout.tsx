import { Suspense } from "react"
import { RestaurantAdminShell } from "@/components/restaurant-admin/layout/shell"

// Runs before the page is painted, so a dark admin never flashes white
const THEME_SCRIPT = `try{if(localStorage.getItem("admin-theme")==="dark")document.documentElement.dataset.adminTheme="dark"}catch(e){}`

export default function RestaurantAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <Suspense fallback={null}>
        <RestaurantAdminShell>{children}</RestaurantAdminShell>
      </Suspense>
    </>
  )
}

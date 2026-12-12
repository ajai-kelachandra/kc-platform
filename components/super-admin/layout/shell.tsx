"use client"

import { usePathname } from "next/navigation"
import { Sidebar } from "@/components/super-admin/layout/sidebar"
import { useScrollbarOnScroll } from "@/lib/use-scrollbar-on-scroll"

export function SuperAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLoginPage = pathname === "/super-admin/login"
  useScrollbarOnScroll()

  if (isLoginPage) {
    return <div className="super-admin min-h-screen bg-[#EDECEA]">{children}</div>
  }

  return (
    <div className="super-admin flex h-screen overflow-hidden bg-[#EDECEA] p-3 sm:p-4 gap-4">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  )
}

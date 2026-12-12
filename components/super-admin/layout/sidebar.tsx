"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import {
  LayoutDashboard,
  Store,
  CreditCard,
  Wallet,
  Receipt,
  RotateCcw,
  BarChart3,
  MessageSquare,
  Users,
  FileText,
  Bell,
  Settings,
  PanelLeftClose,
  PanelLeftOpen
} from "lucide-react"

interface NavItem {
  title: string
  href: string
  icon: any
  badge?: string
}

interface NavSection {
  title: string
  items: NavItem[]
}

const navigationSections: NavSection[] = [
  {
    title: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/super-admin/dashboard",
        icon: LayoutDashboard,
      },
      {
        title: "Restaurants",
        href: "/super-admin/restaurants",
        icon: Store
      },
      {
        title: "Subscriptions",
        href: "/super-admin/subscriptions",
        icon: CreditCard,
      },
      {
        title: "Analytics",
        href: "/super-admin/analytics",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "Financial",
    items: [
      {
        title: "Transactions",
        href: "/super-admin/payments/transactions",
        icon: Wallet,
      },
      {
        title: "Failed Invoices",
        href: "/super-admin/payments/failed",
        icon: Receipt,
      },
      {
        title: "Refunds",
        href: "/super-admin/payments/refunds",
        icon: RotateCcw,
      },
    ],
  },
  {
    title: "Tools",
    items: [
      {
        title: "Support",
        href: "/super-admin/support",
        icon: MessageSquare
      },
      {
        title: "Platform Users",
        href: "/super-admin/users",
        icon: Users,
      },
      {
        title: "Audit Logs",
        href: "/super-admin/audit-logs",
        icon: FileText,
      },
      {
        title: "Notifications",
        href: "/super-admin/notifications",
        icon: Bell,
      },
      {
        title: "Settings",
        href: "/super-admin/settings",
        icon: Settings,
      },
    ],
  },
]

// Remembers whether the side bar was left closed
const STORAGE_KEY = "super-admin-sidebar-open"

export function Sidebar() {
  const pathname = usePathname()
  const [isWide, setIsWide] = useState(true)

  useEffect(() => {
    setIsWide(localStorage.getItem(STORAGE_KEY) !== "0")
  }, [])

  const toggleWide = () => {
    localStorage.setItem(STORAGE_KEY, isWide ? "0" : "1")
    setIsWide(!isWide)
  }

  return (
    <div className={`flex h-full shrink-0 flex-col rounded-3xl ${isWide ? "w-56" : "w-16"} bg-[#111113] p-3 shadow-xl shadow-black/10`}>
      {/* Brand Header */}
      <div className="mb-4 flex justify-center border-b border-white/10 px-2 pb-4 pt-2">
        {isWide ? (
          <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-28 brightness-0 invert" />
        ) : (
          <span className="flex h-6 items-center text-sm text-white">KC</span>
        )}
      </div>


      {/* Navigation Sections */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {navigationSections.map((section) => (
          <div key={section.title} className="space-y-1">
            {isWide ? (
              <p className="px-3 pb-1 text-[11px] text-zinc-500">{section.title}</p>
            ) : (
              <hr className="mx-2 border-white/10" />
            )}
            <nav className="space-y-1.5">
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/super-admin/dashboard" && pathname.startsWith(item.href))

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isWide ? undefined : item.title}
                    aria-label={item.title}
                    aria-current={isActive ? "page" : undefined}
                    className={`group flex items-center rounded-xl py-2 ${isWide ? "justify-between px-3" : "justify-center"} text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-white/10 font-semibold text-white"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <item.icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-[#C8A96A]" : "text-zinc-500 group-hover:text-zinc-200"
                        }`}
                      />
                      {isWide && <span>{item.title}</span>}
                    </div>

                    {isWide && item.badge && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                          isActive
                            ? "bg-[#C8A96A] text-[#111113]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className={`flex pt-2 ${isWide ? "justify-end" : "justify-center"}`}>
        <button
          onClick={toggleWide}
          title={isWide ? "Collapse side bar" : "Expand side bar"}
          aria-label={isWide ? "Collapse side bar" : "Expand side bar"}
          aria-expanded={isWide}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/5 hover:text-white"
        >
          {isWide ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}

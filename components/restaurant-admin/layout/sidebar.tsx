"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  QrCode,
  ChefHat,
  Banknote,
  Users,
  BarChart3,
  MessageSquare,
  Settings,
  CreditCard,
  Store,
  CircleUser,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ChevronDown,
  type LucideIcon,
} from "lucide-react"

type NavItem = { title: string; href: string; icon: LucideIcon }

// Grouped by when they are used: during service, to run the business, and now and then
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Service",
    items: [
      { title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { title: "Orders", href: "/admin/orders", icon: ClipboardList },
      { title: "Kitchen", href: "/admin/kitchen", icon: ChefHat },
      { title: "Payments", href: "/admin/payments", icon: Banknote },
      { title: "Tables & QR", href: "/admin/tables", icon: QrCode },
    ],
  },
  {
    title: "Manage",
    items: [
      { title: "Menu", href: "/admin/menu", icon: UtensilsCrossed },
      { title: "Staff & roles", href: "/admin/staff", icon: Users },
      { title: "Restaurant", href: "/admin/branches", icon: Store },
      { title: "Reports", href: "/admin/reports", icon: BarChart3 },
      { title: "Feedback", href: "/admin/feedback", icon: MessageSquare },
    ],
  },
  {
    title: "Account",
    items: [
      { title: "Profile", href: "/admin/profile", icon: CircleUser },
      { title: "Subscription", href: "/admin/subscription", icon: CreditCard },
      { title: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
]

// Placeholder rows shown while the role loads: how many links each group usually has
const SKELETON_ROWS = [4, 5, 3]

// Remembers whether the side bar was left closed
const STORAGE_KEY = "admin-sidebar-open"

export function RestaurantSidebar() {
  const pathname = usePathname()
  const restaurant = useRestaurant()
  const role = restaurant?.role
  const pages = restaurant?.pages
  const [isWide, setIsWide] = useState(true)
  // Small screens: the links open as a mega menu under the header instead of a row of icons
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => setMenuOpen(false), [pathname])
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false)
    const onClick = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenuOpen(false)
    document.addEventListener("keydown", onKey)
    document.addEventListener("mousedown", onClick)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onClick)
    }
  }, [menuOpen])

  useEffect(() => {
    setIsWide(localStorage.getItem(STORAGE_KEY) !== "0")
  }, [])

  const toggleWide = () => {
    localStorage.setItem(STORAGE_KEY, isWide ? "0" : "1")
    setIsWide(!isWide)
  }

  // No links until the role is known. Each role only sees the pages the owner switched on for it.
  const groups = !role
    ? []
    : GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => (pages ?? []).some((id) => item.href === `/admin/${id}`)),
      })).filter((group) => group.items.length)

  // Names show beside the icons when open. Small screens keep a row of icons.
  const shape = `flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isWide ? "md:w-full md:justify-start md:gap-3 md:px-3" : ""}`

  const current = groups.flatMap((g) => g.items).find((i) => pathname.startsWith(i.href))

  return (
    <>
    <div ref={menuRef} className="relative shrink-0 px-3 pb-2 md:hidden">
      <button
        onClick={() => setMenuOpen((o) => !o)}
        aria-expanded={menuOpen}
        aria-controls="mobile-mega-menu"
        className="flex h-11 w-full items-center gap-3 rounded-xl border border-white/70 bg-white/60 px-3 text-sm text-zinc-900"
      >
        {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        <span className="flex-1 text-left">{current?.title ?? "Menu"}</span>
        <ChevronDown className={`h-4 w-4 text-zinc-400 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
      </button>
      {menuOpen && (
        <div
          id="mobile-mega-menu"
          className="absolute inset-x-3 top-full z-40 mt-1 max-h-[70vh] space-y-4 overflow-y-auto rounded-2xl border border-white/70 bg-[#F6F4F2] p-4 shadow-xl"
        >
          {!role && <p className="py-4 text-center text-xs text-zinc-500">Loading menu...</p>}
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 text-[11px] uppercase tracking-wide text-zinc-500">{group.title}</p>
              <ul className="grid grid-cols-2 gap-2">
                {group.items.map((item) => {
                  const isActive = pathname.startsWith(item.href)
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] ${isActive ? "bg-black text-white" : "bg-white/70 text-zinc-700 active:bg-white"}`}
                      >
                        <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{item.title}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
    <nav aria-label="Main" className={`hidden shrink-0 px-3 pb-2 md:flex md:pb-4 md:pl-4 md:pr-2 ${isWide ? "md:w-56" : ""}`}>
      <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto md:flex-col md:gap-0 md:overflow-hidden md:rounded-2xl md:border md:border-white/70 md:bg-white/45 md:p-2">
        <div className="contents md:block md:min-h-0 md:flex-1 md:overflow-y-auto">
          {!role && (
            // Same shape as the real links, so the menu does not jump when it loads
            <div role="status" aria-label="Loading menu" className="contents animate-pulse md:block">
              {SKELETON_ROWS.map((rows, index) => (
                <div key={index} className="contents md:block">
                  {isWide ? (
                    <div className={`hidden px-3 pb-2 md:block ${index ? "pt-4" : "pt-1"}`}>
                      <div className="h-2.5 w-14 rounded bg-zinc-300/60" />
                    </div>
                  ) : (
                    index > 0 && <hr className="mx-2 my-2 hidden border-zinc-300/70 md:block" />
                  )}
                  <div className="contents md:block md:space-y-0.5">
                    {Array.from({ length: rows }, (_, i) => (
                      <div key={i} className={shape}>
                        <div className="h-4 w-4 shrink-0 rounded bg-zinc-300/60" />
                        {isWide && <div className="hidden h-3 flex-1 rounded bg-zinc-300/60 md:block" style={{ maxWidth: `${60 + ((i * 17) % 35)}%` }} />}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {groups.map((group, index) => (
            <div key={group.title} className="contents md:block">
              {isWide ? (
                <p className={`hidden px-3 pb-1 text-[11px] text-zinc-500 md:block ${index ? "pt-4" : "pt-1"}`}>{group.title}</p>
              ) : (
                index > 0 && <hr className="mx-2 my-2 hidden border-zinc-300/70 md:block" />
              )}
              <ul className="contents md:block md:space-y-0.5">
                {group.items.map((item) => {
                  const isActive = pathname.startsWith(item.href)
                  return (
                    <li key={item.href} className="contents md:block">
                      <Link
                        href={item.href}
                        title={isWide ? undefined : item.title}
                        aria-label={item.title}
                        aria-current={isActive ? "page" : undefined}
                        className={`${shape} ${isActive ? "bg-black !text-white" : "text-zinc-600 hover:bg-white hover:text-zinc-900"}`}
                      >
                        <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        {isWide && <span className="hidden truncate text-[13px] md:inline">{item.title}</span>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className={`hidden items-center pt-2 md:flex ${isWide ? "justify-between pl-3" : "flex-col gap-1"}`}>
          <span title="App version" className="text-[11px] text-zinc-400">
            v{process.env.NEXT_PUBLIC_APP_VERSION}
          </span>
          <button
            onClick={toggleWide}
            title={isWide ? "Collapse side bar" : "Expand side bar"}
            aria-label={isWide ? "Collapse side bar" : "Expand side bar"}
            aria-expanded={isWide}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-500 hover:bg-white hover:text-zinc-900"
          >
            {isWide ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </nav>
    </>
  )
}

"use client"

import { createContext, useContext, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Bell, ChevronDown, Search } from "lucide-react"
import { RestaurantSidebar } from "@/components/restaurant-admin/layout/sidebar"
import { OrderAlerts } from "@/components/restaurant-admin/order-alerts"
import { SoldOutStrip } from "@/components/restaurant-admin/sold-out-strip"
import { SoundButton } from "@/components/restaurant-admin/sound-button"
import { ThemeButton } from "@/components/restaurant-admin/theme-button"
import { useAdminTheme } from "@/lib/admin-theme"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { createClient } from "@/lib/supabase/client"
import { useScrollbarOnScroll } from "@/lib/use-scrollbar-on-scroll"
import type { RestaurantContext } from "@/lib/auth/restaurant"
import { homeHref } from "@/lib/auth/pages"

import { Poppins } from "next/font/google"

// Only the shop name uses it; everything else keeps the app font
const shopFont = Poppins({ weight: "600", subsets: ["latin"], display: "swap" })

const Context = createContext<RestaurantContext | null>(null)
const SearchContext = createContext("")

/** The signed-in restaurant and user. Null while it is being loaded. */
export const useRestaurant = () => useContext(Context)
/** What is typed in the top search box. */
export const useSearch = () => useContext(SearchContext)

// Screens that read and save real data. The rest still show examples.
const LIVE_PAGES = ["/admin/onboarding", "/admin/reports", "/admin/profile", "/admin/branches", "/admin/settings", "/admin/staff", "/admin/kitchen", "/admin/subscription", "/admin/tables", "/admin/dashboard", "/admin/menu", "/admin/orders", "/admin/payments"]
const SEARCH_HINTS: Record<string, string> = {
  "/admin/orders": "Search by table number",
  "/admin/menu": "Search dishes",
  "/admin/tables": "Search by table number",
}

// Screens where staff take or prepare orders, so they need to know what is off the menu
const SOLD_OUT_PAGES = ["/admin/orders", "/admin/kitchen", "/admin/tables"]

// A locked restaurant can still see its plan and its own profile, so the owner can renew
const OPEN_WHEN_LOCKED = ["/admin/subscription", "/admin/profile"]
const shortDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long" }) : ""

export function RestaurantAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const isLogin = pathname === "/admin/login" || pathname === "/admin/staff-login"
  const [restaurant, setRestaurant] = useState<RestaurantContext | null>(null)
  // The search belongs to the page it was typed on
  const [query, setQuery] = useState({ path: "", text: "" })
  const search = query.path === pathname ? query.text : ""

  useScrollbarOnScroll()
  const { theme, toggle: toggleTheme } = useAdminTheme()

  useEffect(() => {
    if (isLogin) return
    const load = () =>
      fetch("/api/restaurant/me", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => setRestaurant(body?.data ?? null))
        .catch(() => setRestaurant(null))
    load()
    // Coming back to the tab picks up a renewal (or a lapse) without a full reload
    const onVisible = () => document.visibilityState === "visible" && load()
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [isLogin])

  if (isLogin) return <div className="restaurant-admin min-h-screen bg-[#ECE9E7]">{children}</div>

  const name = restaurant?.restaurant.name ?? ""
  const email = restaurant?.email ?? ""
  const userName = email.split("@")[0]
  const role = restaurant ? restaurant.role.charAt(0) + restaurant.role.slice(1).toLowerCase() : ""

  const isKitchen = restaurant?.role === "KITCHEN"

  // Billing: warn before the plan ends, and ask for a renewal once it has lapsed
  const plan = restaurant?.subscription
  const canBill = restaurant?.role === "OWNER" || restaurant?.role === "ADMIN"
  const isLocked = plan?.state === "LOCKED"
  const showLock = isLocked && !OPEN_WHEN_LOCKED.includes(pathname)
  const billingNotice =
    canBill && plan?.state === "WARN"
      ? `Your plan ends ${plan.daysLeft === 0 ? "today" : `in ${plan.daysLeft} ${plan.daysLeft === 1 ? "day" : "days"}`} (${shortDate(plan.endsAt)}). Renew to keep taking orders.`
      : canBill && plan?.state === "GRACE"
        ? `Your plan has ended. Guests can order until ${shortDate(plan.lockAt)}, then ordering stops. Renew now.`
        : null

  const signOut = async () => {
    await createClient().auth.signOut()
    // Staff go back to their own login page
    router.push(restaurant?.role === "OWNER" || restaurant?.role === "ADMIN" ? "/admin/login" : "/admin/staff-login")
    router.refresh()
  }

  return (
    <Context.Provider value={restaurant}>
      <SearchContext.Provider value={search}>
        <div className="restaurant-admin flex h-screen flex-col overflow-hidden bg-[#ECE9E7]">
          <header className="flex shrink-0 items-center gap-3 px-3 py-3 md:px-4">
            <Link href={restaurant?.pages ? homeHref(restaurant.pages) : "/admin/orders"} className="flex min-w-0 flex-1 items-center gap-2 text-base font-semibold text-zinc-900 sm:w-40 sm:flex-none sm:shrink-0 md:w-52">
              {/* <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black text-[11px] text-white">
                {name.slice(0, 2).toUpperCase()}
              </span> */}
              <span className={`truncate ${shopFont.className}`}>{name}</span>
            </Link>
            {SEARCH_HINTS[pathname] && (
              <div className="relative hidden max-w-sm flex-1 sm:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  value={search}
                  onChange={(e) => setQuery({ path: pathname, text: e.target.value })}
                  placeholder={SEARCH_HINTS[pathname]}
                  aria-label={SEARCH_HINTS[pathname]}
                  className="h-10 w-full rounded-xl bg-white/55 pl-10 pr-3 text-xs focus:bg-white"
                />
              </div>
            )}
            <div className="ml-auto flex items-center gap-2">
              {restaurant && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/60">
                      <Avatar className="h-9 w-9 rounded-xl">
                        <AvatarFallback className="rounded-xl bg-white text-xs font-semibold text-zinc-900">
                          {userName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="hidden text-left leading-tight md:block">
                        <span className="block text-xs text-zinc-900">{userName}</span>
                        <span className="block text-[10px] text-zinc-500">{role}</span>
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5">
                    <p className="px-2 py-1.5 text-[11px] text-zinc-500">{email}</p>
                    {restaurant?.pages?.includes("profile") && (
                      <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs">
                        <Link href="/admin/profile">Profile</Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={signOut} className="cursor-pointer rounded-lg text-xs text-red-600">
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <ThemeButton theme={theme} onToggle={toggleTheme} />
              {restaurant && <SoundButton />}
              {restaurant && restaurant.pages?.includes("orders") && (
              <Link href="/admin/orders" title="Orders" aria-label="Orders" className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/55 text-zinc-700 hover:bg-white">
                <Bell className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              )}
            </div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <RestaurantSidebar />
            <main className="flex-1 overflow-y-auto px-3 pb-6 md:pl-2 md:pr-4">
              {billingNotice && (
                <p role="status" className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-100 px-3 py-2 text-xs text-amber-900">
                  <span>{billingNotice}</span>
                  <Link href="/admin/subscription" className="font-semibold underline">View plan</Link>
                </p>
              )}
              {!showLock && restaurant && SOLD_OUT_PAGES.includes(pathname) && <SoldOutStrip />}
              {!showLock && !LIVE_PAGES.includes(pathname) && (
                <p className="mb-2 rounded-xl bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                  Sample data: this screen is not connected to your restaurant yet.
                </p>
              )}
              {showLock ? (
                <section role="alert" className="mx-auto mt-10 max-w-md space-y-3 rounded-2xl border border-white/70 bg-white/60 p-6 text-center">
                  <h1 className="text-base text-zinc-900">Your plan has ended</h1>
                  <p className="text-xs text-zinc-600">
                    Guests cannot place orders from the table QR codes until the plan is renewed. Your menu, tables and orders are safe.
                  </p>
                  {canBill ? (
                    <Link href="/admin/subscription" className="inline-flex rounded-xl bg-black px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800">
                      Renew your plan
                    </Link>
                  ) : (
                    <p className="text-xs text-zinc-600">Please ask the owner to renew the plan.</p>
                  )}
                </section>
              ) : (
                children
              )}
            </main>
          </div>
        </div>
        {/* Kitchen logins cannot read tables; their screen has its own sound */}
        {restaurant && !isKitchen && !isLocked && <OrderAlerts role={restaurant.role} />}
      </SearchContext.Provider>
    </Context.Provider>
  )
}

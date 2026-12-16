"use client"

import { useState, useEffect } from "react"
import { Search, Bell, LogOut, User, Settings, ArrowRight } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { usePlatformData } from "@/lib/platform-client"
import { PlatformNotification } from "@/types/platform"

interface TopbarProps {
  title: string
  breadcrumb?: { label: string; href?: string }[]
  // Passed by a screen that has already loaded them, so they are not fetched again
  notifications?: PlatformNotification[]
}

export function Topbar({ title, breadcrumb, notifications: given }: TopbarProps) {
  const router = useRouter()
  const supabase = createClient()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchVal, setSearchVal] = useState("")
  const [userEmail, setUserEmail] = useState<string>("")
  const [currentDate, setCurrentDate] = useState<string>("")

  const loaded = usePlatformData<PlatformNotification[]>(given ? null : "notifications", [])
  const notifications = given ?? loaded.data
  const unread = notifications.filter((n) => !n.is_read)

  useEffect(() => {
    // The email is only shown here, so the saved session is enough and no request is needed
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user.email) {
        setUserEmail(data.session.user.email)
      }
    })
    setCurrentDate(
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      })
    )
  }, [supabase])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/super-admin/login")
    router.refresh()
  }

  return (
    <div className="flex h-16 items-center justify-between px-2 py-2 mb-3">
      {/* Title & Date (like Sales Report / Friday, December 15th 2023 in image) */}
      <div className="flex flex-col">
        <h1 className="text-lg font-bold text-zinc-900 tracking-tight leading-tight">
          {title}
        </h1>
        <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
          {currentDate}
        </p>
      </div>

      {/* Right Controls: Search Circle, Bell Circle, Profile Avatar */}
      <div className="flex items-center gap-3">
        {/* Search Control */}
        <div className="relative">
          {searchOpen ? (
            <input
              type="text"
              placeholder="Search platform..."
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") router.push("/super-admin/restaurants")
              }}
              onBlur={() => !searchVal && setSearchOpen(false)}
              autoFocus
              className="h-9 w-52 rounded-full border border-zinc-200/80 bg-white px-3.5 pl-8 text-xs text-zinc-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            />
          ) : (
            <button
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-zinc-200/70 text-zinc-600 shadow-xs transition-colors hover:bg-zinc-50 hover:text-zinc-900"
              title="Search"
            >
              <Search className="h-4 w-4" />
            </button>
          )}
          {searchOpen && (
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-400 pointer-events-none" />
          )}
        </div>

        {/* Notifications Circle */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white border border-zinc-200/70 text-zinc-600 shadow-xs transition-colors hover:bg-zinc-50 hover:text-zinc-900"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unread.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#EF4444] ring-2 ring-white" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 rounded-2xl p-2 shadow-xl border-zinc-100">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="font-bold text-xs text-zinc-900">Platform Alerts</span>
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[9px] font-bold text-red-600">
                {unread.length} New
              </span>
            </div>
            <DropdownMenuSeparator className="my-1" />
            <div className="max-h-64 overflow-y-auto space-y-1">
              {unread.length === 0 && <p className="px-2.5 py-2 text-[11px] text-zinc-400">No new alerts.</p>}
              {unread.slice(0, 5).map((n) => (
                <Link key={n.id} href={n.link || "/super-admin/notifications"} className="block rounded-xl p-2.5 hover:bg-zinc-50">
                  <p className="text-xs font-semibold text-zinc-900 leading-tight">{n.title}</p>
                  <p className="text-[10px] text-zinc-500 mt-0.5">{n.message}</p>
                </Link>
              ))}
            </div>
            <DropdownMenuSeparator className="my-1" />
            <Link href="/super-admin/notifications">
              <button className="w-full rounded-xl py-1.5 text-center text-xs font-semibold text-[#18181B] hover:bg-[#18181B]/5">
                View All Notifications →
              </button>
            </Link>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Profile Avatar Pill */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2.5 rounded-full bg-white py-1 pl-1 pr-3 border border-zinc-200/70 shadow-xs transition-colors hover:border-zinc-300">
              <Avatar className="h-7 w-7 rounded-full bg-[#18181b] ring-1 ring-zinc-200">
                <AvatarFallback className="bg-zinc-900 text-white text-[10px] font-bold">
                  {userEmail.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="text-left leading-tight hidden sm:block">
                <p className="text-xs font-bold text-zinc-900">
                  {userEmail.split("@")[0]}
                </p>
                <p className="text-[9px] font-medium text-zinc-400">Super Admin</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5 shadow-xl border-zinc-100">
            <DropdownMenuLabel className="px-2 py-1.5">
              <p className="text-xs font-bold text-zinc-900 capitalize">
                {userEmail.split("@")[0]}
              </p>
              <p className="text-[10px] text-zinc-400 truncate">{userEmail}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1" />
            <Link href="/super-admin/profile">
              <DropdownMenuItem className="cursor-pointer rounded-lg text-xs py-1.5">
                <User className="mr-2 h-3.5 w-3.5 text-zinc-500" />
                Profile & MFA
              </DropdownMenuItem>
            </Link>
            <Link href="/super-admin/settings">
              <DropdownMenuItem className="cursor-pointer rounded-lg text-xs py-1.5">
                <Settings className="mr-2 h-3.5 w-3.5 text-zinc-500" />
                Settings
              </DropdownMenuItem>
            </Link>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="cursor-pointer rounded-lg text-xs py-1.5 text-red-600 focus:text-red-700"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

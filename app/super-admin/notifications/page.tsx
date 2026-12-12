"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  Bell,
  CheckCircle,
  AlertTriangle,
  CreditCard,
  MessageSquare,
  ShieldAlert,
  ArrowRight,
  CheckCheck
} from "lucide-react"
import Link from "next/link"
import { formatDateTime } from "@/lib/utils"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { PlatformNotification } from "@/types/platform"

export default function NotificationsCenterPage() {
  const { data: notifications, loading, error, reload } = usePlatformData<PlatformNotification[]>("notifications", [])
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL")

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const markAllRead = async () => {
    if (await runAction("notification.readAll")) await reload()
  }

  const markAsRead = async (id: string) => {
    if (await runAction("notification.read", { id })) await reload()
  }

  const filtered = notifications.filter((n) => filter === "ALL" || !n.is_read)

  const getIcon = (type: string) => {
    switch (type) {
      case "REGISTRATION":
        return <CheckCircle className="h-4 w-4 text-[#18181B]" />
      case "PAYMENT_FAILED":
        return <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
      case "PAYMENT_SUCCESS":
        return <CreditCard className="h-4 w-4 text-[#10B981]" />
      case "TICKET_CREATED":
        return <MessageSquare className="h-4 w-4 text-amber-600" />
      case "SECURITY_ALERT":
        return <ShieldAlert className="h-4 w-4 text-red-600" />
      default:
        return <Bell className="h-4 w-4 text-zinc-600" />
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Notifications Center"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Notifications" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            In-App Notifications ({notifications.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Operational alerts for registrations, billing declines, and urgent support tickets
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="h-8 px-3 rounded-full bg-white border border-zinc-200/80 text-[11px] font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 flex items-center gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all as read
            </button>
          )}
          <span className="rounded-full bg-[#F4F4F5] px-3 py-1 text-[10px] font-bold text-[#18181B]">
            {unreadCount} Unread Alerts
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setFilter("ALL")}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
            filter === "ALL" ? "bg-[#18181B] text-white shadow-xs" : "bg-white text-zinc-600 border border-zinc-200/70"
          }`}
        >
          All Notifications ({notifications.length})
        </button>
        <button
          onClick={() => setFilter("UNREAD")}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
            filter === "UNREAD" ? "bg-[#18181B] text-white shadow-xs" : "bg-white text-zinc-600 border border-zinc-200/70"
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center text-xs text-zinc-400 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
            You are completely caught up with all notifications.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`rounded-3xl p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border transition-all flex items-start justify-between gap-3 ${
                !n.is_read
                  ? "bg-white border-l-4 border-l-[#18181B] border-zinc-100/80"
                  : "bg-white/70 border-zinc-100/60"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-50 border border-zinc-200/60 mt-0.5">
                  {getIcon(n.type)}
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="font-bold text-xs text-zinc-900">{n.title}</p>
                    {!n.is_read && (
                      <span className="rounded-full bg-[#18181B] text-white text-[8px] font-black px-1.5 py-0.2">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500">{n.message}</p>
                  <p className="text-[9px] text-zinc-400 pt-0.5">{formatDateTime(n.created_at)}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!n.is_read && (
                  <button
                    onClick={() => markAsRead(n.id)}
                    className="h-7 px-2 text-[10px] font-semibold text-zinc-500 hover:text-zinc-900"
                  >
                    Mark Read
                  </button>
                )}
                {n.link && (
                  <Link href={n.link}>
                    <button className="h-7 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-800 hover:bg-zinc-100 flex items-center gap-1">
                      Action <ArrowRight className="h-3 w-3" />
                    </button>
                  </Link>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

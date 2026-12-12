"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  MessageSquare,
  Search,
  AlertCircle,
  Clock,
  CheckCircle2,
  User,
  ArrowUpRight
} from "lucide-react"
import Link from "next/link"
import { formatDateTime } from "@/lib/utils"
import { usePlatformData } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SupportTicket } from "@/types/platform"

export default function SupportTicketsPage() {
  const { data: tickets, loading, error } = usePlatformData<SupportTicket[]>("tickets", [])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL")

  const openTickets = tickets.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length
  const urgentTickets = tickets.filter((t) => t.priority === "URGENT" && t.status !== "CLOSED").length

  const filtered = tickets.filter((t) => {
    const matchesSearch =
      t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.created_by_name.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesStatus = statusFilter === "ALL" || t.status === statusFilter
    const matchesPriority = priorityFilter === "ALL" || t.priority === priorityFilter
    return matchesSearch && matchesStatus && matchesPriority
  })

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Support Management"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Support" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Tenant Support Queue ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Manage inquiries, technical defects, and custom requests submitted by restaurant owners
          </p>
        </div>
        <div className="flex items-center gap-2">
          {urgentTickets > 0 && (
            <span className="rounded-full bg-[#FEE2E2] px-3 py-1 text-[10px] font-bold text-[#DC2626] flex items-center gap-1.5">
              <AlertCircle className="h-3 w-3" />
              {urgentTickets} Urgent
            </span>
          )}
          <span className="rounded-full bg-[#F4F4F5] px-3 py-1 text-[10px] font-bold text-[#18181B]">
            {openTickets} Open in Queue
          </span>
        </div>
      </div>

      {/* Filter and Search Bar Container */}
      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-2.5">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search tickets by subject, restaurant, or sender..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-xs">
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10px] font-bold text-zinc-400 uppercase mr-1">Status:</span>
            {["ALL", "OPEN", "IN_PROGRESS", "RESOLVED"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-all ${
                  statusFilter === st
                    ? "bg-[#18181B] text-white"
                    : "bg-zinc-50 text-zinc-600 border border-zinc-200/60 hover:bg-zinc-100"
                }`}
              >
                {st.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10px] font-bold text-zinc-400 uppercase mr-1">Priority:</span>
            {["ALL", "URGENT", "HIGH", "MEDIUM"].map((pr) => (
              <button
                key={pr}
                onClick={() => setPriorityFilter(pr)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-all ${
                  priorityFilter === pr
                    ? "bg-[#18181B] text-white"
                    : "bg-zinc-50 text-zinc-600 border border-zinc-200/60 hover:bg-zinc-100"
                }`}
              >
                {pr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tickets Table */}
      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Ticket & Subject</th>
                <th className="px-5 py-3.5">Restaurant</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Assigned Agent</th>
                <th className="px-5 py-3.5 text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/super-admin/support/${ticket.id}`}
                      className="font-bold text-zinc-900 hover:text-[#18181B] flex items-center gap-1 text-[11px]"
                    >
                      {ticket.subject}
                      <ArrowUpRight className="h-3 w-3 text-zinc-400" />
                    </Link>
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      {ticket.id} • {ticket.messages_count} msgs
                    </p>
                  </td>

                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-zinc-800 text-[11px]">{ticket.restaurant_name}</p>
                    <p className="text-[10px] text-zinc-400">{ticket.created_by_name}</p>
                  </td>

                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-700">
                      {ticket.category}
                    </span>
                  </td>

                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        ticket.priority === "URGENT"
                          ? "bg-[#FEE2E2] text-[#DC2626]"
                          : ticket.priority === "HIGH"
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {ticket.priority}
                    </span>
                  </td>

                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        ticket.status === "OPEN"
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : ticket.status === "IN_PROGRESS"
                          ? "bg-[#F4F4F5] text-[#18181B]"
                          : "bg-[#DCFCE7] text-[#15803D]"
                      }`}
                    >
                      {ticket.status.replace("_", " ")}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-[11px] text-zinc-600">
                    {ticket.assigned_admin_name || <span className="text-zinc-400 italic">Unassigned</span>}
                  </td>

                  <td className="px-5 py-3.5 text-right text-[10px] text-zinc-400 whitespace-nowrap">
                    {formatDateTime(ticket.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

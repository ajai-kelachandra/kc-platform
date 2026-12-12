"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Topbar } from "@/components/super-admin/layout/topbar"
import { Textarea } from "@/components/ui/textarea"
import {
  MessageSquare,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Send,
  Lock,
  User,
  ShieldCheck,
  Building2,
  ArrowUpRight
} from "lucide-react"
import Link from "next/link"
import { formatDateTime, formatDate } from "@/lib/utils"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { SupportTicket, SupportTicketMessage, TicketStatus, TicketPriority } from "@/types/platform"

type TicketDetail = SupportTicket & { messages: SupportTicketMessage[] }
type Admins = { users: { id: string; name: string; email: string; role: string }[] }

export default function TicketConversationPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const { data, loading, error, reload } = usePlatformData<TicketDetail[]>("tickets", [])
  const found = data.find((t) => t.id === ticketId)

  if (!found) {
    return (
      <div className="space-y-4 pb-6">
        <Topbar title="Support Ticket" breadcrumb={[{ label: "Support", href: "/super-admin/support" }]} />
        <DataStatus loading={loading} error={error} />
        {!loading && !error && <p className="text-xs text-zinc-500">Ticket not found.</p>}
      </div>
    )
  }

  return <TicketView ticket={found} reload={reload} />
}

function TicketView({ ticket, reload }: { ticket: TicketDetail; reload: () => Promise<void> }) {
  const router = useRouter()
  const admins = usePlatformData<Admins>("admins", { users: [] })
  const messages = ticket.messages
  const [newMessage, setNewMessage] = useState("")
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim()) return
    setIsSubmitting(true)
    const ok = await runAction("ticket.reply", { id: ticket.id, message: newMessage, is_internal_note: isInternalNote })
    if (ok) {
      await reload()
      setNewMessage("")
    }
    setIsSubmitting(false)
  }

  const update = async (values: Record<string, string>) => {
    if (await runAction("ticket.update", { id: ticket.id, ...values })) await reload()
  }
  const handleStatusChange = (status: TicketStatus) => update({ status })
  const handlePriorityChange = (priority: TicketPriority) => update({ priority })
  const handleAssignAgent = (assigned_to: string) => update({ assigned_to })

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title={`Ticket #${ticket.id}`}
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Support", href: "/super-admin/support" },
          { label: ticket.id }
        ]}
      />

      {/* Top Summary Card */}
      <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Link href="/super-admin/support">
            <button className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-50 border border-zinc-200/70 text-zinc-600 hover:text-zinc-900 mt-1">
              <ArrowLeft className="h-4 w-4" />
            </button>
          </Link>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-zinc-900">{ticket.subject}</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                  ticket.status === "OPEN"
                    ? "bg-[#FEF3C7] text-[#B45309]"
                    : ticket.status === "IN_PROGRESS"
                    ? "bg-[#F4F4F5] text-[#18181B]"
                    : "bg-[#DCFCE7] text-[#15803D]"
                }`}
              >
                {ticket.status.replace("_", " ")}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                  ticket.priority === "URGENT"
                    ? "bg-[#FEE2E2] text-[#DC2626]"
                    : ticket.priority === "HIGH"
                    ? "bg-[#FEF3C7] text-[#B45309]"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {ticket.priority} Priority
              </span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-bold text-zinc-700">
                {ticket.category}
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
              <span>Restaurant: <strong className="text-zinc-700">{ticket.restaurant_name}</strong></span>
              <span>•</span>
              <span>Submitted by {ticket.created_by_name} ({ticket.created_by_email})</span>
              <span>•</span>
              <span>{formatDate(ticket.created_at)}</span>
            </p>
          </div>
        </div>

        <button
          onClick={() => handleStatusChange(ticket.status === "RESOLVED" ? "OPEN" : "RESOLVED")}
          className={`h-8 px-3.5 rounded-full text-xs font-semibold shadow-xs flex items-center gap-1.5 self-start lg:self-auto ${
            ticket.status === "RESOLVED"
              ? "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
              : "bg-[#18181B] text-white hover:bg-[#3F3F46]"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {ticket.status === "RESOLVED" ? "Re-open Ticket" : "Mark as Resolved"}
        </button>
      </div>

      {/* 2-Column Workdesk Grid */}
      <div className="grid lg:grid-cols-12 gap-4">
        {/* Messages Thread (8 Columns) */}
        <div className="lg:col-span-8 rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col h-[600px] overflow-hidden">
          <div className="p-3.5 px-5 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
              Thread ({messages.length})
            </span>
            <span className="text-[10px] text-zinc-400">
              Yellow background marks internal staff-only notes
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3.5 rounded-2xl text-xs transition-all ${
                  msg.is_internal_note
                    ? "bg-[#FEF9C3] border border-amber-200 text-amber-950"
                    : msg.sender_role === "SUPER_ADMIN" || msg.sender_role === "PLATFORM_SUPPORT"
                    ? "bg-[#18181B] text-white ml-8 shadow-xs"
                    : "bg-zinc-100 text-zinc-900 mr-8"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] pb-1 mb-1 border-b border-black/5 dark:border-white/10">
                  <div className="flex items-center gap-1 font-semibold">
                    {msg.is_internal_note && <Lock className="h-3 w-3 text-amber-700" />}
                    <span>{msg.sender_name}</span>
                  </div>
                  <span className="opacity-70">{formatDateTime(msg.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed mt-1 text-[11px]">
                  {msg.message}
                </p>
              </div>
            ))}
          </div>

          {/* Composer */}
          <div className="p-3 border-t border-zinc-100 bg-white">
            <form onSubmit={handleSendMessage} className="space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(false)}
                    className={`px-3 py-1 rounded-full font-bold transition-all ${
                      !isInternalNote
                        ? "bg-[#18181B] text-white shadow-xs"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                    }`}
                  >
                    Reply to Tenant
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsInternalNote(true)}
                    className={`px-3 py-1 rounded-full font-bold flex items-center gap-1 transition-all ${
                      isInternalNote
                        ? "bg-amber-600 text-white shadow-xs"
                        : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                    }`}
                  >
                    <Lock className="h-2.5 w-2.5" />
                    Internal Staff Note
                  </button>
                </div>
                <span className="text-zinc-400">
                  {isInternalNote ? "Internal only" : "Visible to the restaurant"}
                </span>
              </div>

              <div className="flex items-end gap-2">
                <Textarea
                  placeholder={
                    isInternalNote
                      ? "Write a private note for other support agents..."
                      : "Type your official response..."
                  }
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  rows={2}
                  className="rounded-2xl text-xs bg-zinc-50/50"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !newMessage.trim()}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                    isInternalNote ? "bg-amber-600 hover:bg-amber-700" : "bg-[#18181B] hover:bg-[#3F3F46]"
                  }`}
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Sidebar Attributes (4 Columns) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Ticket Management</h3>

            <div className="space-y-1 text-xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Workflow Status</span>
              <select
                value={ticket.status}
                onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                className="w-full h-8 rounded-xl border border-zinc-200/80 px-2.5 bg-zinc-50/50 text-xs font-medium text-zinc-800"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN PROGRESS</option>
                <option value="WAITING_FOR_CUSTOMER">WAITING FOR CUSTOMER</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Priority Escalation</span>
              <select
                value={ticket.priority}
                onChange={(e) => handlePriorityChange(e.target.value as TicketPriority)}
                className="w-full h-8 rounded-xl border border-zinc-200/80 px-2.5 bg-zinc-50/50 text-xs font-medium text-zinc-800"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">Assigned Agent</span>
              <select
                value={ticket.assigned_to || ""}
                onChange={(e) => handleAssignAgent(e.target.value)}
                className="w-full h-8 rounded-xl border border-zinc-200/80 px-2.5 bg-zinc-50/50 text-xs font-medium text-zinc-800"
              >
                <option value="">Unassigned</option>
                {admins.data.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-zinc-100 text-[10px] text-zinc-500 space-y-1">
              <p>Category: <strong className="text-zinc-800">{ticket.category}</strong></p>
              <p>Submitted: {formatDateTime(ticket.created_at)}</p>
              <p>Last Activity: {formatDateTime(ticket.updated_at)}</p>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Tenant Profile</span>
              <Link href={`/super-admin/restaurants/${ticket.restaurant_id}`}>
                <span className="text-[10px] font-semibold text-[#18181B] hover:underline flex items-center gap-0.5">
                  View <ArrowUpRight className="h-3 w-3" />
                </span>
              </Link>
            </div>
            <p className="font-bold text-xs text-zinc-900">{ticket.restaurant_name}</p>
            <p className="text-[10px] text-zinc-400">ID: {ticket.restaurant_id}</p>
            <div className="pt-2 border-t border-zinc-100 text-[10px] text-zinc-600 space-y-0.5">
              <p className="font-medium text-zinc-800">{ticket.created_by_name}</p>
              <p className="text-zinc-400">{ticket.created_by_email}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

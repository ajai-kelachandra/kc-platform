"use client"

import { useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  FileText,
  Search,
  Shield,
  Download,
  Eye,
  Lock
} from "lucide-react"
import { formatDateTime } from "@/lib/utils"
import { usePlatformData, downloadCsv } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"
import { AuditLog } from "@/types/platform"

export default function AuditLogsPage() {
  const { data: logs, loading, error } = usePlatformData<AuditLog[]>("audit-logs", [])
  const [searchQuery, setSearchQuery] = useState("")
  const [entityFilter, setEntityFilter] = useState("ALL")
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null)

  const filtered = logs.filter((log) => {
    const matchesSearch =
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.actor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.restaurant_name && log.restaurant_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (log.reason && log.reason.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesEntity = entityFilter === "ALL" || log.entity_type === entityFilter
    return matchesSearch && matchesEntity
  })

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Audit Logs"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Audit Logs" }
        ]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Security & Compliance Audit Trail ({filtered.length})
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Append-only tamper-evident records of all administrative actions, approvals, and mutations
          </p>
        </div>
        <button
          onClick={() => downloadCsv("audit-logs.csv", filtered.map((l) => ({ time: l.created_at, actor: l.actor_name, role: l.actor_role, action: l.action, entity: l.entity_type, entity_id: l.entity_id, reason: l.reason })))} className="h-8 px-3 rounded-full bg-white border border-zinc-200/80 text-[11px] font-semibold text-zinc-700 shadow-2xs hover:bg-zinc-50 flex items-center gap-1.5 self-start sm:self-auto">
          <Download className="h-3.5 w-3.5" />
          Export Audit Trail
        </button>
      </div>

      <div className="p-3.5 rounded-3xl bg-white border border-zinc-100/80 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] text-[11px] text-zinc-500 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            <strong className="text-zinc-800">Immutable Storage:</strong> Platform audit records cannot be modified or deleted by administrators.
          </span>
        </div>
        <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">
          Append-Only
        </span>
      </div>

      <div className="rounded-3xl bg-white p-4 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            placeholder="Search action, actor, tenant, reason..."
            className="w-full h-8 pl-9 pr-3 rounded-full border border-zinc-200/80 bg-zinc-50/50 text-[11px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["ALL", "RESTAURANT", "SUBSCRIPTION", "PAYMENT", "USER"].map((ent) => (
            <button
              key={ent}
              onClick={() => setEntityFilter(ent)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                entityFilter === ent
                  ? "bg-[#18181B] text-white shadow-xs"
                  : "bg-zinc-50 text-zinc-600 border border-zinc-200/70 hover:bg-zinc-100"
              }`}
            >
              {ent}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action Executed</th>
                <th className="px-5 py-3.5">Target Entity</th>
                <th className="px-5 py-3.5">Reason / Justification</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-zinc-50/70 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-[10px] text-zinc-400 whitespace-nowrap">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-zinc-900 text-[11px]">{log.actor_name}</p>
                    <p className="text-[10px] text-zinc-400">{log.actor_role}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-mono font-bold text-zinc-700">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-zinc-900 text-[11px]">{log.restaurant_name || log.entity_type}</p>
                    <code className="text-[9px] text-zinc-400">{log.entity_id}</code>
                  </td>
                  <td className="px-5 py-3.5 text-zinc-500 text-[11px] max-w-sm truncate">
                    {log.reason || "Administrative action"}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <button
                      onClick={() => setSelectedLog(log)}
                      className="h-7 px-2.5 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100 flex items-center gap-1 ml-auto"
                    >
                      <Eye className="h-3 w-3" />
                      Diff
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Diff Dialog */}
      <Dialog open={selectedLog !== null} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">Audit Record Details</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 mt-1">
              Event ID: <code className="font-mono text-zinc-800">{selectedLog?.id}</code>
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-zinc-50 rounded-2xl border border-zinc-100 text-[11px]">
                <div>
                  <span className="text-zinc-400">Actor:</span>
                  <p className="font-bold text-zinc-900">{selectedLog.actor_name} ({selectedLog.actor_role})</p>
                </div>
                <div>
                  <span className="text-zinc-400">IP Address:</span>
                  <p className="font-mono text-zinc-700">{selectedLog.ip_address || "Not recorded"}</p>
                </div>
                <div>
                  <span className="text-zinc-400">Action:</span>
                  <p className="font-mono font-bold text-zinc-900">{selectedLog.action}</p>
                </div>
                <div>
                  <span className="text-zinc-400">Entity:</span>
                  <p className="font-mono text-zinc-700">{selectedLog.entity_type} ({selectedLog.entity_id})</p>
                </div>
              </div>

              {selectedLog.reason && (
                <div className="p-2.5 rounded-2xl bg-zinc-50 border border-zinc-100 text-[11px]">
                  <span className="text-zinc-400 block text-[10px] font-bold uppercase">Justification</span>
                  <p className="text-zinc-800 mt-0.5">{selectedLog.reason}</p>
                </div>
              )}

              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-zinc-400">State Mutation</span>
                <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                  <div className="p-2 rounded-xl bg-red-50/70 border border-red-100 overflow-x-auto">
                    <span className="font-bold text-red-700 block mb-0.5">Previous State</span>
                    <pre>{JSON.stringify(selectedLog.previous_state || {}, null, 2)}</pre>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-100 overflow-x-auto">
                    <span className="font-bold text-emerald-700 block mb-0.5">New State</span>
                    <pre>{JSON.stringify(selectedLog.new_state || {}, null, 2)}</pre>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <button
              onClick={() => setSelectedLog(null)}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

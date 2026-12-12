"use client"

import { Topbar } from "@/components/super-admin/layout/topbar"
import { ShieldCheck } from "lucide-react"
import { usePlatformData, runAction } from "@/lib/platform-client"
import { DataStatus } from "@/components/super-admin/data-status"

type Admins = {
  roles: { id: string; name: string }[]
  users: { id: string; name: string; email: string; role: string; status: string; created_at: string; isSelf: boolean }[]
}

export default function PlatformUsersPage() {
  const { data, loading, error, reload } = usePlatformData<Admins>("admins", { roles: [], users: [] })
  const { users, roles } = data

  const toggleStatus = async (id: string, status: string) => {
    if (await runAction("admin.setStatus", { id, status: status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })) await reload()
  }

  const changeRole = async (id: string, roleId: string) => {
    if (await runAction("admin.setRole", { id, role_id: roleId })) await reload()
  }

  return (
    <div className="space-y-4 pb-6">
      <Topbar
        title="Platform Users"
        breadcrumb={[{ label: "Super Admin", href: "/super-admin/dashboard" }, { label: "Users" }]}
      />
      <DataStatus loading={loading} error={error} />

      <div className="px-1">
        <h2 className="text-sm font-bold text-zinc-900 tracking-tight">Platform Staff & Roles ({users.length})</h2>
        <p className="text-[11px] font-medium text-zinc-400 mt-0.5">Who can sign in to Super Admin, and with which role</p>
      </div>

      <div className="p-3.5 rounded-3xl bg-white border border-zinc-100/80 text-[11px] text-zinc-500 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
        <span>New staff are added in Supabase for now. Inviting from this screen needs the server-only service role key.</span>
      </div>

      <div className="rounded-3xl bg-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50/60 border-b border-zinc-100 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-zinc-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-zinc-900">{user.name}{user.isSelf ? " (you)" : ""}</p>
                    <p className="text-[10px] text-zinc-400">{user.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    {user.isSelf ? (
                      <span className="rounded-full bg-[#F4F4F5] px-2 py-0.5 text-[9px] font-bold text-[#18181B]">{user.role}</span>
                    ) : (
                      <select
                        aria-label={`Role for ${user.name}`}
                        value={roles.find((r) => r.name === user.role)?.id ?? ""}
                        onChange={(e) => changeRole(user.id, e.target.value)}
                        className="h-7 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-2 text-[11px]"
                      >
                        <option value="" disabled>No role</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${user.status === "ACTIVE" ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#FEE2E2] text-[#DC2626]"}`}>
                      {user.status}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {!user.isSelf && (
                      <button
                        onClick={() => toggleStatus(user.id, user.status)}
                        className="h-7 px-3 rounded-full bg-zinc-50 border border-zinc-200/80 text-[10px] font-semibold text-zinc-700 hover:bg-zinc-100"
                      >
                        {user.status === "ACTIVE" ? "Suspend" : "Activate"}
                      </button>
                    )}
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

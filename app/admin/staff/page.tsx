"use client"

import { useCallback, useEffect, useState } from "react"
import { Mail, Plus, Trash2, UserCheck, Users } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { BUTTON, FIELD, PANEL, SOFT, STACK, PanelTitle, Stats } from "@/components/restaurant-admin/ui"
import { showAlert, showConfirm } from "@/components/ui/app-dialogs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Member = { id: string; email: string; role: string; status: string; isSelf: boolean }
type Team = { members: Member[]; invites: { id: string; email: string; role: string }[]; maxStaff: number | null }

const ROLES = [
  { id: "ADMIN", name: "Admin", can: "Everything the owner can, except managing admins" },
  { id: "MANAGER", name: "Manager", can: "Menu, tables, sessions and orders" },
  { id: "WAITER", name: "Waiter", can: "Table sessions and orders" },
  { id: "CASHIER", name: "Cashier", can: "Table sessions, orders and sales figures" },
  { id: "KITCHEN", name: "Kitchen", can: "The kitchen screen and order status" },
]
const roleName = (id: string) => ROLES.find((r) => r.id === id)?.name ?? "Owner"

export default function RestaurantStaffPage() {
  const isOwner = useRestaurant()?.role === "OWNER"
  // Only the owner can give or change the admin role
  const roles = ROLES.filter((r) => isOwner || r.id !== "ADMIN")

  const [team, setTeam] = useState<Team | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState("WAITER")
  const [isSaving, setIsSaving] = useState(false)

  const load = useCallback(() => {
    return fetch("/api/restaurant/staff", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setTeam(body.data)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Your team could not be loaded."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const send = async (payload: Record<string, unknown>) => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null)
    if (!res?.ok) {
      const body = await res?.json().catch(() => null)
      showAlert(body?.error || "The change could not be saved.", "Not saved")
    }
    await load()
    setIsSaving(false)
    return !!res?.ok
  }

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const res = await fetch("/api/restaurant/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "addStaff", email, password, role }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    await load()
    setIsSaving(false)
    if (!res?.ok) return showAlert(body?.error || "The person could not be added.", "Not saved")

    const address = `${window.location.origin}/admin/staff-login`
    setInviting(false)
    setEmail("")
    setPassword("")
    showAlert(
      body.existing
        ? `This email already has an account, so its password was not changed. They join when they next sign in at ${address}.`
        : `They can sign in now at ${address} with this email and the password you set.`,
      "Staff added"
    )
  }

  const members = team?.members ?? []
  const invites = team?.invites ?? []
  const used = members.filter((m) => m.status === "ACTIVE").length

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Staff & roles" subtitle="Add your team and choose what each person can do.">
        {team && (
          <button onClick={() => setInviting(true)} className={BUTTON}>
            <Plus className="h-3.5 w-3.5" /> Add staff
          </button>
        )}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {team && (
        <>
          <Stats
            items={[
              { label: "Team members", value: members.length, icon: Users },
              { label: team.maxStaff ? `Active, of ${team.maxStaff} in your plan` : "Active", value: used, icon: UserCheck },
              { label: "Waiting to join", value: invites.length, icon: Mail },
            ]}
          />

          <section className={PANEL}>
            <PanelTitle title="Team" hint="Who can sign in to your restaurant" />
            <div className="sm:overflow-x-auto">
              <table className={STACK.table}>
                <thead className={STACK.head}>
                  <tr className="border-b border-white">
                    {["Email", "Role", "Status", "Actions"].map((h) => (
                      <th key={h} className="px-2 py-2 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className={STACK.body}>
                  {members.map((member) => {
                    const locked = member.isSelf || member.role === "OWNER" || (member.role === "ADMIN" && !isOwner)
                    const active = member.status === "ACTIVE"
                    return (
                      <tr key={member.id} className={STACK.row}>
                        <td className={`${STACK.first} break-all text-sm text-zinc-900 sm:text-xs`}>
                          {member.email}
                          {member.isSelf && <span className="text-zinc-500"> (you)</span>}
                        </td>
                        <td className={STACK.cell}>
                          {locked ? (
                            <span className="rounded-md bg-white px-2 py-1 text-[11px] text-zinc-700">{roleName(member.role)}</span>
                          ) : (
                            <select
                              value={member.role}
                              disabled={isSaving}
                              onChange={(e) => send({ action: "role", id: member.id, role: e.target.value })}
                              aria-label={`Role for ${member.email}`}
                              className="rounded-md bg-white px-2 py-1 text-[11px]"
                            >
                              {roles.map((r) => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className={STACK.cell}>
                          <span className={`rounded-md px-2 py-1 text-[11px] ${active ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                            {active ? "Active" : "Suspended"}
                          </span>
                        </td>
                        <td className={STACK.end}>
                          {!locked && (
                            <div className="flex items-center gap-2">
                              <button disabled={isSaving} onClick={() => send({ action: active ? "suspend" : "activate", id: member.id })} className={`${SOFT} !py-1`}>
                                {active ? "Suspend" : "Activate"}
                              </button>
                              <button
                                disabled={isSaving}
                                onClick={async () => (await showConfirm(`Remove ${member.email} from your team?`, { danger: true })) && send({ action: "remove", id: member.id })}
                                aria-label={`Remove ${member.email}`}
                                title="Remove"
                                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-white hover:text-red-600 sm:h-7 sm:w-7"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {invites.map((i) => (
                    <tr key={i.id} className={STACK.row}>
                      <td className={`${STACK.first} break-all text-sm text-zinc-900 sm:text-xs`}>{i.email}</td>
                      <td className={STACK.cell}>
                        <span className="rounded-md bg-white px-2 py-1 text-[11px] text-zinc-700">{roleName(i.role)}</span>
                      </td>
                      <td className={STACK.cell}>
                        <span className="rounded-md bg-amber-100 px-2 py-1 text-[11px] text-amber-700">Invited</span>
                      </td>
                      <td className={STACK.end}>
                        {(isOwner || i.role !== "ADMIN") && (
                          <button disabled={isSaving} onClick={() => send({ action: "cancelInvite", id: i.id })} className={`${SOFT} !py-1`}>
                            Cancel invite
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={PANEL}>
            <PanelTitle title="Roles" hint="What each role can do" />
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {ROLES.map((r) => (
                <div key={r.id}>
                  <dt className="text-xs text-zinc-900">{r.name}</dt>
                  <dd className="text-[11px] text-zinc-500">{r.can}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}

      <Dialog open={inviting} onOpenChange={setInviting}>
        <DialogContent className="sm:max-w-sm rounded-xl p-6 border-zinc-100">
          <form onSubmit={addStaff} className="space-y-3">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-zinc-900">Add staff</DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">They sign in with this email and password. No email is sent.</DialogDescription>
            </DialogHeader>
            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-600">Email</span>
              <input type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-600">Password (at least 8 characters)</span>
              <input type="text" required minLength={8} maxLength={72} autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-600">Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)} className={FIELD}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={isSaving} className={BUTTON}>{isSaving ? "Adding..." : "Add staff"}</button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

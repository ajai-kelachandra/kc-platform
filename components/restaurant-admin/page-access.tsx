"use client"

import { useEffect, useState } from "react"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { BUTTON, PANEL, PanelTitle, Skeleton } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { PAGES } from "@/lib/auth/pages"

type RoleAccess = { role: string; allowed: string[]; pages: string[] }

const roleName = (role: string) => role.charAt(0) + role.slice(1).toLowerCase()

// Which pages each role can open. The owner always sees everything.
export function PageAccess() {
  const isOwner = useRestaurant()?.role === "OWNER"
  const [roles, setRoles] = useState<RoleAccess[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    fetch("/api/restaurant/access", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setRoles(body.data)
      })
      .catch((err: Error) => setError(err.message || "Page access could not be loaded."))
  }, [])

  const toggle = (role: string, page: string, on: boolean) =>
    setRoles((current) =>
      current!.map((r) => (r.role === role ? { ...r, pages: on ? [...r.pages, page] : r.pages.filter((id) => id !== page) } : r))
    )

  const save = async () => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roles: Object.fromEntries(roles!.map((r) => [r.role, r.pages])) }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    setIsSaving(false)
    if (res?.ok) showAlert("Staff see the change the next time a page loads.", "Page access saved")
    else showAlert(body?.error || "Page access could not be saved.", "Not saved")
  }

  return (
    <section className={`${PANEL} max-w-2xl`}>
      <PanelTitle title="Page access" hint="Choose which pages each role can open. Greyed boxes are never available to that role." />
      {error && <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">{error}</p>}
      {!roles && !error && <Skeleton className="h-48 w-full" />}
      {roles && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-xs">
              <thead className="text-zinc-500">
                <tr className="border-b border-white">
                  <th className="px-2 py-2 font-normal">Page</th>
                  {roles.map((r) => (
                    <th key={r.role} className="px-2 py-2 text-center font-normal">{roleName(r.role)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white">
                {PAGES.map((page) => (
                  <tr key={page.id}>
                    <td className="px-2 py-2.5 text-zinc-900">{page.title}</td>
                    {roles.map((r) => {
                      const available = r.allowed.includes(page.id)
                      // Only the owner changes what an admin can open
                      const locked = !available || (r.role === "ADMIN" && !isOwner)
                      return (
                        <td key={r.role} className="px-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${roleName(r.role)} can open ${page.title}`}
                            disabled={locked}
                            checked={available && r.pages.includes(page.id)}
                            onChange={(e) => toggle(r.role, page.id, e.target.checked)}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={save} disabled={isSaving} className={`${BUTTON} mt-3`}>
            {isSaving ? "Saving..." : "Save page access"}
          </button>
        </>
      )}
    </section>
  )
}

"use client"

import { useCallback, useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { BUTTON, FIELD, PANEL, SOFT, PanelTitle } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { ImageField } from "@/components/restaurant-admin/image-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Hours = { day: number; open: string; close: string; closed: boolean }
type Branch = { id: string; name: string; address: string; phone: string; isActive: boolean; tables: number; hours: Hours[] }
type Profile = Record<"name" | "email" | "phone" | "address" | "description" | "website" | "gstNumber" | "fssaiLicense", string>
type BranchForm = { id?: string; name: string; address: string; phone: string; isActive: boolean }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const FIELDS: { key: keyof Profile; label: string; type?: string; required?: boolean; wide?: boolean }[] = [
  { key: "name", label: "Restaurant name", required: true },
  { key: "email", label: "Business email", type: "email", required: true },
  { key: "phone", label: "Phone", type: "tel", required: true },
  { key: "website", label: "Website or social link (optional)" },
  { key: "address", label: "Address", required: true, wide: true },
  { key: "description", label: "Short description, shown to guests", wide: true },
  { key: "gstNumber", label: "GST number (optional)" },
  { key: "fssaiLicense", label: "FSSAI licence (optional)" },
]
const LABEL = "block space-y-1 text-[11px] text-zinc-600"

export default function RestaurantBranchesPage() {
  const role = useRestaurant()?.role ?? ""
  const canEdit = role === "OWNER" || role === "ADMIN"

  const [profile, setProfile] = useState<Profile | null>(null)
  const [branches, setBranches] = useState<Branch[]>([])
  const [maxBranches, setMaxBranches] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [logo, setLogo] = useState<string | null>(null)
  const [branchForm, setBranchForm] = useState<BranchForm | null>(null)
  const [hoursFor, setHoursFor] = useState<{ branch: Branch; hours: Hours[] } | null>(null)

  // The profile form is only filled on first load and after saving it, so typing is not overwritten
  const load = useCallback((withProfile: boolean) => {
    return fetch("/api/restaurant/profile", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        if (withProfile) {
          setProfile(Object.fromEntries(Object.entries(body.data.profile).map(([k, v]) => [k, v ?? ""])) as Profile)
        }
        setBranches(body.data.branches)
        setMaxBranches(body.data.maxBranches)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "The restaurant details could not be loaded."))
  }, [])

  useEffect(() => {
    load(true)
    fetch("/api/restaurant/images", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => setLogo(body?.data.logo ?? null))
      .catch(() => {})
  }, [load])

  const send = async (payload: Record<string, unknown>) => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null)
    if (!res?.ok) {
      const body = await res?.json().catch(() => null)
      await showAlert(body?.error || "The change could not be saved.", "Not saved")
    }
    await load(payload.action === "saveProfile" && !!res?.ok)
    setIsSaving(false)
    return !!res?.ok
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await send({ action: "saveProfile", profile })) showAlert("Your restaurant details are saved.", "Saved")
  }

  const saveBranch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!branchForm) return
    const { id, ...branch } = branchForm
    if (await send({ action: "saveBranch", id, branch })) setBranchForm(null)
  }

  const saveHours = async (e: React.FormEvent) => {
    e.preventDefault()
    if (hoursFor && (await send({ action: "saveHours", id: hoursFor.branch.id, hours: hoursFor.hours }))) setHoursFor(null)
  }

  const openHours = (branch: Branch) =>
    setHoursFor({
      branch,
      hours: DAYS.map((_, day) => branch.hours.find((h) => h.day === day) ?? { day, open: "09:00", close: "23:00", closed: false }),
    })

  const setDay = (day: number, change: Partial<Hours>) =>
    setHoursFor((c) => c && { ...c, hours: c.hours.map((h) => (h.day === day ? { ...h, ...change } : h)) })

  const active = branches.filter((b) => b.isActive).length

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Restaurant" subtitle="Your details, branches and opening hours." />

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {profile && (
        <>
          <section className={PANEL}>
            <PanelTitle title="Profile" hint="How your restaurant appears" />
            {canEdit && (
              <div className="mb-3">
                <ImageField url={logo} target="logo" label="logo" onChange={setLogo} />
              </div>
            )}
            <form onSubmit={saveProfile}>
              <fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <label key={f.key} className={`${LABEL} ${f.wide ? "sm:col-span-2" : ""}`}>
                    <span>{f.label}</span>
                    <input
                      type={f.type ?? "text"}
                      required={f.required}
                      maxLength={f.key === "description" ? 500 : 255}
                      value={profile[f.key]}
                      onChange={(e) => setProfile({ ...profile, [f.key]: e.target.value })}
                      className={FIELD}
                    />
                  </label>
                ))}
              </fieldset>
              {canEdit && (
                <button type="submit" disabled={isSaving} className={`${BUTTON} mt-3`}>
                  {isSaving ? "Saving..." : "Save profile"}
                </button>
              )}
            </form>
          </section>

          <section className={PANEL}>
            <PanelTitle
              title="Branches"
              hint={maxBranches ? `${active} active of ${maxBranches} allowed by your plan. New tables go to the first active branch.` : "New tables go to the first active branch."}
            >
              {canEdit && (
                <button onClick={() => setBranchForm({ name: "", address: "", phone: "", isActive: true })} className={BUTTON}>
                  <Plus className="h-3.5 w-3.5" /> Add branch
                </button>
              )}
            </PanelTitle>
            {branches.length === 0 && <p className="text-xs text-zinc-500">No branch yet. Add your first one.</p>}
            <ul className="divide-y divide-white">
              {branches.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-zinc-900">
                      {b.name}
                      {!b.isActive && <span className="ml-2 rounded-md bg-rose-100 px-2 py-0.5 text-[11px] text-rose-700">Off</span>}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {b.address}. {b.phone}. Tables: {b.tables}. {b.hours.length ? "Hours set." : "Hours not set."}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex gap-2">
                      <button onClick={() => openHours(b)} className={SOFT}>Opening hours</button>
                      <button onClick={() => setBranchForm({ id: b.id, name: b.name, address: b.address, phone: b.phone === "-" ? "" : b.phone, isActive: b.isActive })} className={SOFT}>
                        Edit
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <Dialog open={branchForm !== null} onOpenChange={() => setBranchForm(null)}>
        <DialogContent className="sm:max-w-sm rounded-xl p-6 border-zinc-100">
          {branchForm && (
            <form onSubmit={saveBranch} className="space-y-3">
              <DialogHeader>
                <DialogTitle className="text-sm font-bold text-zinc-900">{branchForm.id ? "Edit branch" : "Add branch"}</DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">One entry for each location.</DialogDescription>
              </DialogHeader>
              {(["name", "address", "phone"] as const).map((key) => (
                <label key={key} className={`${LABEL} capitalize`}>
                  <span>{key}</span>
                  <input required value={branchForm[key]} onChange={(e) => setBranchForm({ ...branchForm, [key]: e.target.value })} className={FIELD} />
                </label>
              ))}
              <label className="flex items-center gap-2 text-xs text-zinc-900">
                <input type="checkbox" checked={branchForm.isActive} onChange={(e) => setBranchForm({ ...branchForm, isActive: e.target.checked })} />
                Active
              </label>
              <button type="submit" disabled={isSaving} className={BUTTON}>{isSaving ? "Saving..." : "Save branch"}</button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={hoursFor !== null} onOpenChange={() => setHoursFor(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto rounded-xl p-6 border-zinc-100">
          {hoursFor && (
            <form onSubmit={saveHours} className="space-y-3">
              <DialogHeader>
                <DialogTitle className="text-sm font-bold text-zinc-900">Opening hours, {hoursFor.branch.name}</DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">Shown to guests. A closing time after midnight is fine.</DialogDescription>
              </DialogHeader>
              {hoursFor.hours.map((h) => (
                <div key={h.day} className="flex items-center gap-2 text-xs text-zinc-900">
                  <span className="w-20 shrink-0">{DAYS[h.day]}</span>
                  <input type="time" required disabled={h.closed} value={h.open} onChange={(e) => setDay(h.day, { open: e.target.value })} aria-label={`${DAYS[h.day]} opens`} className={`${FIELD} disabled:opacity-40`} />
                  <input type="time" required disabled={h.closed} value={h.close} onChange={(e) => setDay(h.day, { close: e.target.value })} aria-label={`${DAYS[h.day]} closes`} className={`${FIELD} disabled:opacity-40`} />
                  <label className="flex shrink-0 items-center gap-1">
                    <input type="checkbox" checked={h.closed} onChange={(e) => setDay(h.day, { closed: e.target.checked })} /> Closed
                  </label>
                </div>
              ))}
              <button type="submit" disabled={isSaving} className={BUTTON}>{isSaving ? "Saving..." : "Save hours"}</button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

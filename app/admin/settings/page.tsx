"use client"

import { useEffect, useState } from "react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { BUTTON, FIELD, PANEL, PanelTitle } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { PageAccess } from "@/components/restaurant-admin/page-access"
import { OfferForm } from "@/components/restaurant-admin/offer-form"

type Settings = { acceptingOrders: boolean; manualAccept: boolean; taxPercentage: string; serviceChargePercentage: string
  maxWaitingOrders: string; maxOrdersPer10Min: string; maxDishesPerOrder: string }

export default function RestaurantSettingsPage() {
  const [form, setForm] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    fetch("/api/restaurant/settings", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setForm({
          acceptingOrders: body.data.acceptingOrders,
          manualAccept: body.data.manualAccept,
          taxPercentage: String(body.data.taxPercentage),
          serviceChargePercentage: String(body.data.serviceChargePercentage),
          maxWaitingOrders: String(body.data.maxWaitingOrders),
          maxOrdersPer10Min: String(body.data.maxOrdersPer10Min),
          maxDishesPerOrder: String(body.data.maxDishesPerOrder),
        })
      })
      .catch((err: Error) => setError(err.message || "Settings could not be loaded."))
  }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const res = await fetch("/api/restaurant/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    setIsSaving(false)
    if (res?.ok) showAlert("They apply to orders placed from now on.", "Settings saved")
    else showAlert(body?.error || "Settings could not be saved.", "Not saved")
  }

  const rate = (key: "taxPercentage" | "serviceChargePercentage", label: string) => (
    <label className="block space-y-1 text-[11px] text-zinc-600">
      <span>{label}</span>
      <input
        type="number"
        required
        min={0}
        max={100}
        step="0.01"
        value={form![key]}
        onChange={(e) => setForm({ ...form!, [key]: e.target.value })}
        className={FIELD}
      />
    </label>
  )

  const count = (key: "maxWaitingOrders" | "maxOrdersPer10Min" | "maxDishesPerOrder", label: string, max: number) => (
    <label className="block space-y-1 text-[11px] text-zinc-600">
      <span>{label}</span>
      <input type="number" required min={1} max={max} step={1} value={form![key]} onChange={(e) => setForm({ ...form!, [key]: e.target.value })} className={FIELD} />
    </label>
  )

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Settings" subtitle="Ordering, tax and service charge." />

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {form && (
        <form onSubmit={save} className="max-w-2xl space-y-3">
          <section className={PANEL}>
            <PanelTitle title="Ordering" hint="Turn this off when the kitchen is closed or too busy" />
            <label className="flex items-center gap-2 text-xs text-zinc-900">
              <input
                type="checkbox"
                checked={form.acceptingOrders}
                onChange={(e) => setForm({ ...form, acceptingOrders: e.target.checked })}
              />
              Accept orders from table QR codes
            </label>
            <label className="mt-3 flex items-center gap-2 text-xs text-zinc-900">
              <input type="checkbox" checked={form.manualAccept} onChange={(e) => setForm({ ...form, manualAccept: e.target.checked })} />
              Staff must accept each order before it goes to the kitchen
            </label>
          </section>

          <section className={PANEL}>
            <PanelTitle title="Tax and service charge" hint="Added on top of your menu prices. Leave at 0 to add nothing." />
            <div className="grid gap-4 sm:grid-cols-2">
              {rate("taxPercentage", "Tax (%)")}
              {rate("serviceChargePercentage", "Service charge (%)")}
            </div>
          </section>

          <section className={PANEL}>
            <PanelTitle title="Order limits" hint="For each table session, so a copied QR code cannot flood your kitchen" />
            <div className="grid gap-4 sm:grid-cols-3">
              {count("maxWaitingOrders", "Orders waiting at once", 20)}
              {count("maxOrdersPer10Min", "Orders in 10 minutes", 20)}
              {count("maxDishesPerOrder", "Dishes in one order", 500)}
            </div>
          </section>

          <button type="submit" disabled={isSaving} className={BUTTON}>
            {isSaving ? "Saving..." : "Save settings"}
          </button>
        </form>
      )}

      <PageAccess />

      <OfferForm />
    </div>
  )
}

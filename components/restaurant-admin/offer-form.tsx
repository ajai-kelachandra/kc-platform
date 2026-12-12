"use client"

import { useEffect, useState } from "react"
import { BUTTON, FIELD, PANEL, PanelTitle } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"

type Offer = { message: string; itemId: string; dishes: { id: string; name: string }[] }

/** The banner at the top of the guest menu. */
export function OfferForm() {
  const [offer, setOffer] = useState<Offer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    fetch("/api/restaurant/offer", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setOffer(body.data)
      })
      .catch((err: Error) => setError(err.message || "The offer banner could not be loaded."))
  }, [])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const res = await fetch("/api/restaurant/offer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: offer!.message, itemId: offer!.itemId }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    setIsSaving(false)
    if (res?.ok) showAlert("Guests see it the next time their menu refreshes.", "Banner saved")
    else showAlert(body?.error || "The offer banner could not be saved.", "Not saved")
  }

  return (
    <section className={`${PANEL} max-w-2xl`}>
      <PanelTitle title="Offer banner" hint="Shown at the top of the guest menu. Leave both empty to show no banner." />
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {offer && (
        <form onSubmit={save} className="space-y-3">
          <label className="block space-y-1 text-[11px] text-zinc-600">
            <span>Message</span>
            <input maxLength={80} value={offer.message} placeholder="Weekend special" onChange={(e) => setOffer({ ...offer, message: e.target.value })} className={FIELD} />
          </label>
          <label className="block space-y-1 text-[11px] text-zinc-600">
            <span>Dish to promote</span>
            <select value={offer.itemId} onChange={(e) => setOffer({ ...offer, itemId: e.target.value })} className={FIELD}>
              <option value="">No dish</option>
              {offer.dishes.map((dish) => (
                <option key={dish.id} value={dish.id}>{dish.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={isSaving} className={BUTTON}>
            {isSaving ? "Saving..." : "Save banner"}
          </button>
        </form>
      )}
    </section>
  )
}

"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const FIELDS = [
  { key: "name", label: "Restaurant name", required: true },
  { key: "owner_name", label: "Owner name", required: true },
  { key: "email", label: "Owner email", required: true, type: "email" },
  { key: "phone", label: "Phone", required: true, type: "tel" },
  { key: "business_address", label: "Business address", required: true, wide: true },
  { key: "gst_number", label: "GSTIN (optional)", required: false },
  { key: "fssai_license", label: "FSSAI licence (optional)", required: false },
]

export function AddRestaurantDialog({ onAdded }: { onAdded: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const openForm = () => {
    setValues({})
    setError(null)
    setOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmed = Object.fromEntries(FIELDS.map((f) => [f.key, (values[f.key] ?? "").trim()]))
    const missing = FIELDS.find((f) => f.required && !trimmed[f.key])
    if (missing) return setError(`${missing.label} is required.`)

    setIsSaving(true)
    try {
      const res = await fetch("/api/platform/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(trimmed),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.error || `Request failed (${res.status})`)
      }
      setOpen(false)
      await onAdded()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the restaurant")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <button
        onClick={openForm}
        className="flex items-center gap-1.5 rounded-full bg-[#18181B] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#18181B]/25 hover:bg-[#3F3F46]"
      >
        <Plus className="h-4 w-4" />
        Add Restaurant
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl p-6 border-zinc-100 max-h-[85vh] overflow-y-auto">
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-zinc-900">Add Restaurant</DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 mt-1">
                It is added as Pending. Approve it from the list to activate it.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map((field) => (
                <label key={field.key} className={`space-y-1 ${field.wide ? "col-span-2" : ""}`}>
                  <span className="block text-[11px] font-semibold text-zinc-700">{field.label}</span>
                  <input
                    type={field.type ?? "text"}
                    required={field.required}
                    maxLength={field.wide ? 500 : field.key === "phone" || field.key.endsWith("number") || field.key.endsWith("license") ? 50 : 255}
                    value={values[field.key] ?? ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="w-full h-8 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-3 text-xs"
                  />
                </label>
              ))}
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                {error}
              </p>
            )}

            <DialogFooter className="gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F3F46] disabled:opacity-60"
              >
                {isSaving ? "Adding..." : "Add Restaurant"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

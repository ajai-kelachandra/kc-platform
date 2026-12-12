"use client"

import { useState } from "react"
import { ImagePlus } from "lucide-react"
import { SOFT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"

/** Shows a picture with buttons to upload or remove it. */
export function ImageField({ url, target, id, label, onChange }: {
  url: string | null
  target: "logo" | "item"
  id?: string
  label: string
  onChange: (url: string | null) => void
}) {
  const [isSaving, setIsSaving] = useState(false)

  const send = async (file?: File) => {
    if (file && file.size > 2 * 1024 * 1024) return showAlert("The picture must be 2 MB or smaller.", "Too large")
    const form = new FormData()
    form.set("target", target)
    if (id) form.set("id", id)
    if (file) form.set("file", file)
    setIsSaving(true)
    const res = await fetch("/api/restaurant/images", { method: "POST", body: form }).catch(() => null)
    const body = await res?.json().catch(() => null)
    setIsSaving(false)
    if (res?.ok) onChange(body.data.url)
    else showAlert(body?.error || "The picture could not be saved.", "Not saved")
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
        {url ? <img src={url} alt={label} className="h-full w-full object-cover" /> : <ImagePlus className="h-5 w-5 text-zinc-400" />}
      </div>
      <label className={`${SOFT} cursor-pointer !bg-zinc-100 focus-within:ring-2 focus-within:ring-zinc-900`}>
        {isSaving ? "Saving..." : url ? `Change ${label}` : `Add ${label}`}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isSaving}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) send(file)
          }}
        />
      </label>
      {url && (
        <button type="button" disabled={isSaving} onClick={() => send()} className="text-[11px] text-red-600 hover:underline">
          Remove
        </button>
      )}
    </div>
  )
}

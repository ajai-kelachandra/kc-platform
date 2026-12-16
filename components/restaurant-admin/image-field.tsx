"use client"

import { useState } from "react"
import { ImagePlus } from "lucide-react"
import { SOFT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"

// Long enough for a full-width photo on a phone
const MAX_SIDE = 800
const MAX_BYTES = 1024 * 1024

/** A smaller copy of the picture, so guests download less. Returns the original if that is not possible or not smaller. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext("2d")
    if (!context) return file
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    // A browser that cannot write WebP answers with a PNG, so the original is kept then
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.82))
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file
    return new File([blob], "picture", { type: blob.type })
  } catch {
    return file
  }
}

/** Shows a picture with buttons to upload or remove it. */
export function ImageField({ url, target, id, label, onChange }: {
  url: string | null
  target: "logo" | "item"
  id?: string
  label: string
  onChange: (url: string | null) => void
}) {
  const [isSaving, setIsSaving] = useState(false)

  const send = async (picked?: File) => {
    if (picked && picked.type !== "image/webp") return showAlert("Only WebP pictures can be uploaded.", "Wrong file type")
    if (picked && picked.size > MAX_BYTES) return showAlert("The picture must be 1 MB or smaller.", "Too large")
    setIsSaving(true)
    const file = picked && (await shrink(picked))
    const form = new FormData()
    form.set("target", target)
    if (id) form.set("id", id)
    if (file) form.set("file", file)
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
          accept="image/webp"
          disabled={isSaving}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) send(file)
          }}
        />
      </label>
      <span className="text-[11px] text-zinc-500">WebP, up to 1 MB</span>
      {url && (
        <button type="button" disabled={isSaving} onClick={() => send()} className="text-[11px] text-red-600 hover:underline">
          Remove
        </button>
      )}
    </div>
  )
}

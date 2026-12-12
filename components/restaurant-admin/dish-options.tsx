"use client"

import { useEffect, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { ImageField } from "@/components/restaurant-admin/image-field"
import { BUTTON, FIELD, SOFT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Variant = { name: string; extra: string }
type Group = { name: string; min: string; max: string; addons: { name: string; price: string }[] }
type Options = { variants: Variant[]; groups: Group[] }

const REMOVE = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-red-600"
const change = <T,>(list: T[], index: number, value: Partial<T>) => list.map((x, i) => (i === index ? { ...x, ...value } : x))
const without = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index)

/** Photo, sizes and add-ons of one dish. */
export function DishOptions({ dish, onClose, onPhoto }: {
  dish: { id: string; name: string; image_url: string | null }
  onClose: () => void
  onPhoto: (url: string | null) => void
}) {
  const [options, setOptions] = useState<Options | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    fetch(`/api/restaurant/menu/options?id=${dish.id}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setOptions({
          variants: body.data.variants.map((v: any) => ({ name: v.name, extra: String(v.extra) })),
          groups: body.data.groups.map((g: any) => ({
            name: g.name,
            min: String(g.min),
            max: String(g.max),
            addons: g.addons.map((a: any) => ({ name: a.name, price: String(a.price) })),
          })),
        })
      })
      .catch((err: Error) => setError(err.message))
  }, [dish.id])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const res = await fetch("/api/restaurant/menu/options", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: dish.id, options }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    setIsSaving(false)
    if (res?.ok) onClose()
    else showAlert(body?.error || "The choices could not be saved.", "Not saved")
  }

  const setGroup = (index: number, value: Partial<Group>) => setOptions((o) => o && { ...o, groups: change(o.groups, index, value) })

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-xl p-6 border-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-zinc-900">{dish.name}</DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">The photo saves at once. Sizes and add-ons save with the button below.</DialogDescription>
        </DialogHeader>
        <ImageField url={dish.image_url} target="item" id={dish.id} label="photo" onChange={onPhoto} />
        {error && <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">{error}</p>}

        {options && (
          <form onSubmit={save} className="space-y-4">
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-zinc-900">Sizes</h3>
              <p className="text-[11px] text-zinc-500">Guests must pick one. Enter the extra over the dish price (use a minus for a smaller size).</p>
              {options.variants.map((v, i) => (
                <div key={i} className="flex gap-2">
                  <input required maxLength={100} placeholder="Large" aria-label="Size name" value={v.name} onChange={(e) => setOptions({ ...options, variants: change(options.variants, i, { name: e.target.value }) })} className={FIELD} />
                  <input required type="number" step="0.01" aria-label="Extra price" value={v.extra} onChange={(e) => setOptions({ ...options, variants: change(options.variants, i, { extra: e.target.value }) })} className={`${FIELD} !w-28`} />
                  <button type="button" aria-label="Remove size" onClick={() => setOptions({ ...options, variants: without(options.variants, i) })} className={REMOVE}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setOptions({ ...options, variants: [...options.variants, { name: "", extra: "0" }] })} className={`${SOFT} !bg-zinc-100`}>
                <Plus className="h-3.5 w-3.5" /> Add size
              </button>
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-zinc-900">Add-on groups</h3>
              {options.groups.map((g, gi) => (
                <div key={gi} className="space-y-2 rounded-xl bg-[#ECE9E7] p-3">
                  <div className="flex gap-2">
                    <input required maxLength={100} placeholder="Toppings" aria-label="Group name" value={g.name} onChange={(e) => setGroup(gi, { name: e.target.value })} className={FIELD} />
                    <button type="button" aria-label="Remove group" onClick={() => setOptions({ ...options, groups: without(options.groups, gi) })} className={REMOVE}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3 text-[11px] text-zinc-600">
                    <label className="flex items-center gap-1.5">Choose at least <input required type="number" min={0} max={20} value={g.min} onChange={(e) => setGroup(gi, { min: e.target.value })} className={`${FIELD} !w-16`} /></label>
                    <label className="flex items-center gap-1.5">at most <input required type="number" min={1} max={20} value={g.max} onChange={(e) => setGroup(gi, { max: e.target.value })} className={`${FIELD} !w-16`} /></label>
                  </div>
                  {g.addons.map((a, ai) => (
                    <div key={ai} className="flex gap-2">
                      <input required maxLength={100} placeholder="Extra cheese" aria-label="Add-on name" value={a.name} onChange={(e) => setGroup(gi, { addons: change(g.addons, ai, { name: e.target.value }) })} className={FIELD} />
                      <input required type="number" min={0} step="0.01" placeholder="Price" aria-label="Add-on price" value={a.price} onChange={(e) => setGroup(gi, { addons: change(g.addons, ai, { price: e.target.value }) })} className={`${FIELD} !w-28`} />
                      <button type="button" aria-label="Remove add-on" onClick={() => setGroup(gi, { addons: without(g.addons, ai) })} className={REMOVE}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setGroup(gi, { addons: [...g.addons, { name: "", price: "" }] })} className={SOFT}>
                    <Plus className="h-3.5 w-3.5" /> Add add-on
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setOptions({ ...options, groups: [...options.groups, { name: "", min: "0", max: "1", addons: [{ name: "", price: "" }] }] })} className={`${SOFT} !bg-zinc-100`}>
                <Plus className="h-3.5 w-3.5" /> Add group
              </button>
            </section>

            <button type="submit" disabled={isSaving} className={`${BUTTON} w-full`}>{isSaving ? "Saving..." : "Save sizes and add-ons"}</button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

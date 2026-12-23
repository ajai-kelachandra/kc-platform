"use client"

import { useState } from "react"
import { formatCurrency } from "@/lib/utils"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** Makes a dialog a sheet at the bottom of the screen. */
export const SHEET = "bottom-0 left-0 right-0 top-auto mx-auto max-h-[88dvh] max-w-md translate-x-0 translate-y-0 rounded-b-none rounded-t-3xl border-0"

export type Dish = {
  id: string
  category_id: string
  name: string
  description: string | null
  price: number
  veg: boolean
  image?: string | null
  options?: {
    variants: { id: string; name: string; extra: number }[]
    groups: { name: string; min: number; max: number; addons: { id: string; name: string; price: number }[] }[]
  }
}
export type Choice = { id: string; variantId: string | null; addonIds: string[] }

export const hasOptions = (dish: Dish) => !!(dish.options?.variants.length || dish.options?.groups.length)

/** The price and names for a choice, or null if it is no longer on the menu. */
export function describeChoice(dish: Dish, choice: Choice) {
  const { variants = [], groups = [] } = dish.options ?? {}
  const variant = variants.find((v) => v.id === choice.variantId)
  if (variants.length ? !variant : choice.variantId) return null
  const addons = groups.flatMap((g) => g.addons).filter((a) => choice.addonIds.includes(a.id))
  if (addons.length !== choice.addonIds.length) return null
  const withinLimits = groups.every((g) => {
    const count = g.addons.filter((a) => choice.addonIds.includes(a.id)).length
    return count >= g.min && count <= g.max
  })
  if (!withinLimits) return null
  return {
    price: Number(dish.price) + Number(variant?.extra ?? 0) + addons.reduce((sum, a) => sum + Number(a.price), 0),
    label: [variant?.name, ...addons.map((a) => a.name)].filter(Boolean).join(", "),
  }
}

export function DishChooser({ dish, onAdd, onClose }: { dish: Dish; onAdd: (choice: Choice) => void; onClose: () => void }) {
  const [variantId, setVariantId] = useState(dish.options?.variants[0]?.id ?? null)
  const [addonIds, setAddonIds] = useState<string[]>([])
  const choice = { id: dish.id, variantId, addonIds: [...addonIds].sort() }
  const chosen = describeChoice(dish, choice)

  const toggle = (id: string, group: NonNullable<Dish["options"]>["groups"][number]) =>
    setAddonIds((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id)
      const inGroup = group.addons.map((a) => a.id)
      // A group that allows one swaps the choice
      if (group.max === 1) return [...current.filter((x) => !inGroup.includes(x)), id]
      return current.filter((x) => inGroup.includes(x)).length < group.max ? [...current, id] : current
    })

  const row = "flex items-center justify-between gap-3 py-2 text-xs text-zinc-900"

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className={`${SHEET} overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]`}>
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-zinc-900">{dish.name}</DialogTitle>
          <DialogDescription className="text-[11px] text-zinc-500">Make your choice.</DialogDescription>
        </DialogHeader>

        {!!dish.options?.variants.length && (
          <fieldset>
            <legend className="text-[11px] font-bold text-zinc-900">Size</legend>
            {dish.options.variants.map((v) => (
              <label key={v.id} className={row}>
                <span className="flex items-center gap-2">
                  <input type="radio" name="size" checked={variantId === v.id} onChange={() => setVariantId(v.id)} /> {v.name}
                </span>
                <span className="text-[11px]">{formatCurrency(Number(dish.price) + Number(v.extra))}</span>
              </label>
            ))}
          </fieldset>
        )}

        {dish.options?.groups.map((g) => (
          <fieldset key={g.name}>
            <legend className="text-[11px] font-bold text-zinc-900">{g.name}</legend>
            <p className="text-[11px] text-zinc-500">{g.min ? `Choose ${g.min === g.max ? g.min : `${g.min} to ${g.max}`}` : `Optional, up to ${g.max}`}</p>
            {g.addons.map((a) => (
              <label key={a.id} className={row}>
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={addonIds.includes(a.id)} onChange={() => toggle(a.id, g)} /> {a.name}
                </span>
                <span className="text-[11px]">+{formatCurrency(Number(a.price))}</span>
              </label>
            ))}
          </fieldset>
        ))}

        <button
          disabled={!chosen}
          onClick={() => {
            onAdd(choice)
            onClose()
          }}
          className="sticky bottom-0 h-14 w-full rounded-2xl bg-[#111113] text-xs font-bold text-white disabled:opacity-50"
        >
          {chosen ? `Add · ${formatCurrency(chosen.price)}` : "Choose the required options"}
        </button>
      </DialogContent>
    </Dialog>
  )
}

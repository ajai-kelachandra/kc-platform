"use client"

import { showAlert, showConfirm, showPrompt } from "@/components/ui/app-dialogs"
import { useCallback, useEffect, useState } from "react"
import { CircleCheck, CircleSlash, Layers, Plus, Pencil, SlidersHorizontal, Trash2, UtensilsCrossed } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant, useSearch } from "@/components/restaurant-admin/layout/shell"
import { BUTTON, FIELD, PANEL, SOFT, PanelTitle, Stats } from "@/components/restaurant-admin/ui"
import { formatCurrency } from "@/lib/utils"
import { DISH_PLACEHOLDER } from "@/lib/dish-placeholder"
import { DishOptions } from "@/components/restaurant-admin/dish-options"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type Category = { id: string; name: string }
type Item = {
  id: string
  category_id: string
  name: string
  description: string | null
  base_price: number | string
  dietary_labels: string[] | null
  is_available: boolean
  image_url: string | null
}
type ItemForm = { id?: string; name: string; category_id: string; price: string; description: string; veg: boolean; is_available: boolean }

// Bigger tap target on phones
const ICON = "flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-white sm:h-7 sm:w-7"

export default function RestaurantMenuPage() {
  const restaurant = useRestaurant()
  const canEdit = ["OWNER", "ADMIN", "MANAGER"].includes(restaurant?.role ?? "")

  const [categories, setCategories] = useState<Category[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState("all")
  const [form, setForm] = useState<ItemForm | null>(null)
  const [optionsFor, setOptionsFor] = useState<Item | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [newCategory, setNewCategory] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [toggling, setToggling] = useState<Set<string>>(new Set())

  const load = useCallback(() => {
    return fetch("/api/restaurant/menu", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setCategories(body.data.categories)
        setItems(body.data.items)
        setError(null)
        setLoaded(true)
      })
      .catch((err: Error) => setError(err.message || "Could not load the menu"))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const send = async (payload: Record<string, unknown>) => {
    setIsSaving(true)
    try {
      const res = await fetch("/api/restaurant/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        showAlert(body?.error || "The change could not be saved", "Not saved")
        return false
      }
      await load()
      return true
    } finally {
      setIsSaving(false)
    }
  }

  // Flips one dish at once, so the switch moves right away and the others stay usable.
  const toggleAvailability = async (id: string, on: boolean) => {
    setItems((all) => all.map((i) => (i.id === id ? { ...i, is_available: on } : i)))
    setToggling((s) => new Set(s).add(id))
    try {
      const res = await fetch("/api/restaurant/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setAvailability", id, is_available: on }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        setItems((all) => all.map((i) => (i.id === id ? { ...i, is_available: !on } : i)))
        showAlert(body?.error || "The change could not be saved", "Not saved")
      }
    } catch {
      setItems((all) => all.map((i) => (i.id === id ? { ...i, is_available: !on } : i)))
      showAlert("The change could not be saved", "Not saved")
    } finally {
      setToggling((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      })
    }
  }

  const openItem = (item?: Item) =>
    setForm(
      item
        ? {
            id: item.id,
            name: item.name,
            category_id: item.category_id,
            price: String(item.base_price),
            description: item.description ?? "",
            veg: !!item.dietary_labels?.includes("veg"),
            is_available: item.is_available,
          }
        : {
            name: "",
            category_id: selected === "all" ? categories[0]?.id ?? "" : selected,
            price: "",
            description: "",
            veg: true,
            is_available: true,
          }
    )

  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form && (await send({ action: "saveItem", ...form }))) setForm(null)
  }

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await send({ action: "saveCategory", name: newCategory })) setNewCategory("")
  }

  const renameCategory = async (category: Category) => {
    const name = await showPrompt("Rename category", category.name)
    if (name && name.trim() !== category.name) await send({ action: "saveCategory", id: category.id, name })
  }

  const search = useSearch().trim().toLowerCase()
  const visible = items.filter(
    (i) => (selected === "all" || i.category_id === selected) && (!search || i.name.toLowerCase().includes(search))
  )
  const soldOut = items.filter((i) => !i.is_available).length

  // Shared by the phone list and the wider table
  const availability = (item: Item) => (
    <div className="flex items-center gap-2" title={canEdit ? "Switch availability on or off" : undefined}>
      <Switch
        checked={item.is_available}
        disabled={!canEdit || toggling.has(item.id)}
        onCheckedChange={(on) => toggleAvailability(item.id, on)}
        aria-label={`${item.name} available`}
        className={item.is_available ? "bg-emerald-500" : "bg-zinc-300"}
      />
      <span className={`text-[11px] ${item.is_available ? "text-emerald-700" : "text-rose-700"}`}>
        {item.is_available ? "Available" : "Sold out"}
      </span>
    </div>
  )

  const actions = (item: Item) =>
    canEdit && (
      <div className="flex">
        <button onClick={() => setOptionsFor(item)} aria-label={`Photo, sizes and add-ons for ${item.name}`} title="Photo, sizes and add-ons" className={ICON}>
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => openItem(item)} aria-label={`Edit ${item.name}`} className={ICON}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={async () => (await showConfirm(`Delete ${item.name}?`, { danger: true })) && send({ action: "deleteItem", id: item.id })}
          aria-label={`Delete ${item.name}`}
          className={`${ICON} hover:text-red-600`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    )

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Menu" subtitle="Your dishes, prices and availability.">
        {canEdit && (
          <>
            <button onClick={() => setCategoriesOpen(true)} className={SOFT}>
              Categories
            </button>
            <button onClick={() => (categories.length ? openItem() : setCategoriesOpen(true))} className={BUTTON}>
              <Plus className="h-3.5 w-3.5" /> Add dish
            </button>
          </>
        )}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          Could not load the menu: {error}
        </p>
      )}

      <Stats
        items={[
          { label: "Total dishes", value: items.length, icon: UtensilsCrossed },
          { label: "Available", value: items.length - soldOut, icon: CircleCheck },
          { label: "Sold out", value: soldOut, icon: CircleSlash },
          { label: "Categories", value: categories.length, icon: Layers },
        ]}
      />

      <section className={PANEL}>
        <PanelTitle title="Dishes" hint="Guests see the available ones when they scan a table code" />
        <div className="flex gap-2 overflow-x-auto pb-3">
          {[{ id: "all", name: "All" }, ...categories].map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)} className={`${SOFT} whitespace-nowrap ${selected === c.id ? "!bg-black !text-white" : ""}`}>
              {c.name}
            </button>
          ))}
        </div>

        {loaded && visible.length === 0 && (
          <p className="py-10 text-center text-xs text-zinc-500">
            {categories.length === 0 ? "Start by adding a category, then add your dishes." : search ? "No dishes match your search." : "No dishes here yet."}
          </p>
        )}

        {visible.length > 0 && (
          <ul className="divide-y divide-white sm:hidden">
            {visible.map((item) => (
              <li key={item.id} className="flex gap-3 py-3">
                <img src={item.image_url ?? DISH_PLACEHOLDER} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-white object-cover" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-zinc-900">
                        {item.dietary_labels?.includes("veg") && <span title="Vegetarian" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}
                        {item.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">{categories.find((c) => c.id === item.category_id)?.name}</p>
                    </div>
                    <p className="shrink-0 text-sm tabular-nums text-zinc-900">{formatCurrency(Number(item.base_price))}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {availability(item)}
                    {actions(item)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {visible.length > 0 && (
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[32rem] text-left text-xs">
              <thead className="text-zinc-500">
                <tr className="border-b border-white">
                  {["Dish", "Category", "Price", "Status", "Actions"].map((h) => (
                    <th key={h} className="px-2 py-2 font-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white">
                {visible.map((item) => (
                  <tr key={item.id}>
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-2">
                      {item.image_url && <img src={item.image_url} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
                      <div>
                      <p className="text-zinc-900">
                        {item.dietary_labels?.includes("veg") && <span title="Vegetarian" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />}
                        {item.name}
                      </p>
                      <p className="max-w-60 truncate text-[11px] text-zinc-500">{item.description}</p>
                      </div>
                      </div>
                    </td>
                    <td className="px-2 text-zinc-600">{categories.find((c) => c.id === item.category_id)?.name}</td>
                    <td className="px-2 tabular-nums text-zinc-900">{formatCurrency(Number(item.base_price))}</td>
                    <td className="px-2">{availability(item)}</td>
                    <td className="px-2">{actions(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {optionsFor && (
        <DishOptions
          dish={optionsFor}
          onClose={() => setOptionsFor(null)}
          onPhoto={(url) => {
            setOptionsFor({ ...optionsFor, image_url: url })
            load()
          }}
        />
      )}

      <Dialog open={form !== null} onOpenChange={() => setForm(null)}>
        <DialogContent className="sm:max-w-md rounded-xl p-6 border-zinc-100">
          {form && (
            <form onSubmit={saveItem} className="space-y-3">
              <DialogHeader>
                <DialogTitle className="text-sm font-bold text-zinc-900">{form.id ? "Edit dish" : "Add dish"}</DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">Price is in rupees.</DialogDescription>
              </DialogHeader>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-zinc-700">Dish name</span>
                <input required maxLength={255} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={FIELD} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-zinc-700">Category</span>
                  <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className={FIELD}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-zinc-700">Price</span>
                  <input type="number" required min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={FIELD} />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-zinc-700">Description</span>
                <input maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={FIELD} />
              </label>
              <div className="flex gap-4 text-xs text-zinc-700">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.veg} onChange={(e) => setForm({ ...form, veg: e.target.checked })} /> Vegetarian
                </label>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={form.is_available}
                    onCheckedChange={(on) => setForm({ ...form, is_available: on })}
                    className={form.is_available ? "bg-emerald-500" : "bg-zinc-300"}
                  />
                  Available
                </div>
              </div>
              <DialogFooter className="gap-2 pt-2">
                <button type="button" onClick={() => setForm(null)} className="rounded-full px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className={BUTTON}>{isSaving ? "Saving..." : "Save dish"}</button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={categoriesOpen} onOpenChange={setCategoriesOpen}>
        <DialogContent className="sm:max-w-md rounded-xl p-6 border-zinc-100">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">Categories</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">For example Starters, Mains and Drinks.</DialogDescription>
          </DialogHeader>
          <div className="max-h-60 overflow-y-auto space-y-1">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
                {c.name}
                <span className="flex gap-3">
                  <button onClick={() => renameCategory(c)} className="font-semibold text-zinc-500 hover:text-zinc-900">Rename</button>
                  <button
                    onClick={async () => (await showConfirm(`Delete the ${c.name} category?`, { danger: true })) && (await send({ action: "deleteCategory", id: c.id })) && setSelected("all")}
                    className="font-semibold text-red-500"
                  >
                    Delete
                  </button>
                </span>
              </div>
            ))}
          </div>
          <form onSubmit={addCategory} className="flex gap-2">
            <input required maxLength={150} placeholder="New category name" aria-label="New category name" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className={FIELD} />
            <button type="submit" disabled={isSaving} className={`${BUTTON} shrink-0`}>Add</button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

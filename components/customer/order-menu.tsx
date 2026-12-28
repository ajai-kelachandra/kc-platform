"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowRight, BellRing, ClipboardList, Home, LayoutGrid, Minus, Plus, Receipt, Search, ShoppingCart, Sparkles } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import { billReady } from "@/lib/order-status"
import { DISH_PLACEHOLDER } from "@/lib/dish-placeholder"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { showAlert } from "@/components/ui/app-dialogs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DishChooser, SHEET, describeChoice, hasOptions, type Choice, type Dish } from "@/components/customer/dish-chooser"
import { OrderTracker, type GuestOrder } from "@/components/customer/order-tracker"

type Menu = {
  restaurant: string
  table: string
  open: boolean
  info?: { logo?: string | null; description: string | null; address: string; hours: { day: number; open: string; close: string; closed: boolean }[] } | null
  // Missing until the settings SQL has been run
  accepting?: boolean
  taxRate?: number
  serviceRate?: number
  categories: { id: string; name: string }[]
  items: Dish[]
  orders: GuestOrder[]
  // Null until the cleaning SQL has been run
  cleaning?: boolean | null
  // Kinds of request waiting for this table, such as ["WAITER"]. Null until the waiter-call SQL has been run
  requests?: string[] | null
  // Null until the highlights SQL has been run
  highlights?: { offer: { message: string | null; itemId: string | null } | null; bestsellers: string[] } | null
}

// A random id (crypto.randomUUID is not available on plain http, such as a phone on local Wi-Fi)
function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

// Sold-out dishes, prices and offers are picked up by loading everything again after this long
const MENU_AGE_MS = 40 * 1000

// A basket left behind is forgotten, so the next guest at the table does not find it
const KEEP_CART_MS = 3 * 60 * 60 * 1000

export function OrderMenu({ token }: { token: string }) {
  const [menu, setMenu] = useState<Menu | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cart, setCart] = useState<Record<string, Choice & { quantity: number; note?: string }>>({})
  const [choosing, setChoosing] = useState<Dish | null>(null)
  const [viewing, setViewing] = useState<Dish | null>(null)
  const [notes, setNotes] = useState("")
  const [search, setSearch] = useState("")
  const [vegOnly, setVegOnly] = useState(false)
  const [view, setView] = useState<"menu" | "orders">("menu")
  // "" shows every category
  const [selected, setSelected] = useState("")
  const searchBox = useRef<HTMLInputElement>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [isSending, setIsSending] = useState(false)
  // How many orders were listed when the last one was placed, until the new one is listed too
  const [placedAfter, setPlacedAfter] = useState<number | null>(null)
  // Sending the same basket again keeps the same key, so it cannot become two orders
  const attempt = useRef({ basket: "", key: "" })
  // Names of dishes seen on the menu, and the ones that sold out while in the basket
  const dishNames = useRef(new Map<string, string>())
  const [soldOut, setSoldOut] = useState<string[]>([])
  const url = `/api/public/table/${encodeURIComponent(token)}`

  // When the whole menu was last loaded
  const menuLoadedAt = useRef(0)

  const load = useCallback(() => {
    return fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) {
          // The code is no longer active, so remove the menu
          if (res.status === 404) setMenu(null)
          throw new Error(body.error)
        }
        menuLoadedAt.current = Date.now()
        setMenu(body.data)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Could not load the menu"))
  }, [url])

  // Orders and requests only, which is much less to fetch. Falls back to everything if that is not possible.
  const refresh = useCallback(async () => {
    if (Date.now() - menuLoadedAt.current >= MENU_AGE_MS) return load()
    const res = await fetch(`${url}?only=status`, { cache: "no-store" }).catch(() => null)
    const body = res?.ok ? await res.json().catch(() => null) : null
    if (!body?.data) return load()
    setMenu((current) => current && { ...current, ...body.data })
    setError(null)
  }, [url, load])

  // The basket is kept on this phone, separately for each table, so a refresh does not lose it
  const [restored, setRestored] = useState(false)
  const storageKey = `cart:${token}`

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null")
      if (saved && Date.now() - saved.savedAt < KEEP_CART_MS) {
        setCart(saved.cart)
        setNotes(saved.notes)
        // The same key again, so an order that did arrive is not placed twice
        attempt.current = saved.attempt
      }
    } catch {} // Storage can be blocked; ordering still works
    setRestored(true)
  }, [storageKey])

  // isSending is included so the key of an order being sent is saved too
  useEffect(() => {
    if (!restored) return
    try {
      if (Object.values(cart).some((line) => line.quantity > 0)) {
        localStorage.setItem(storageKey, JSON.stringify({ cart, notes, attempt: attempt.current, savedAt: Date.now() }))
      } else {
        localStorage.removeItem(storageKey)
      }
    } catch {}
  }, [restored, storageKey, cart, notes, isSending])

  // Keeps order status up to date. Quick while something is going on, slow when the menu is just being read,
  // and not at all while the phone's screen is off or another app is in front (it refreshes the moment you return).
  const inProgress = menu?.orders.some((o) => !["SERVED", "COMPLETED", "REJECTED", "CANCELLED"].includes(o.status))
  const waiting = !!menu && (!menu.open || !!inProgress || !!menu.cleaning || !!menu.requests?.length)
  const live = useLive(`table:${token}`, refresh)
  usePolling(refresh, waiting && !live ? 15000 : 45000)

  // A dish in the basket that the restaurant has since sold out is taken out, and the guest is told
  useEffect(() => {
    if (!menu) return
    menu.items.forEach((i) => dishNames.current.set(i.id, i.name))
    const gone = Object.entries(cart).filter(([, l]) => l.quantity > 0 && !menu.items.some((i) => i.id === l.id))
    if (!gone.length) return
    setSoldOut((prev) => [...new Set([...prev, ...gone.map(([, l]) => dishNames.current.get(l.id) ?? "A dish")])])
    setCart((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !gone.some(([g]) => g === key))))
  }, [menu, cart])

  // Bestsellers move along by themselves. A touch holds them still for a while, so the guest stays in control.
  const bestRow = useRef<HTMLDivElement>(null)
  const touchedAt = useRef(0)
  const holdSlides = () => {
    touchedAt.current = Date.now()
  }
  useEffect(() => {
    // Not for people who have asked their phone for less movement
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => {
      const row = bestRow.current
      if (!row || document.hidden || Date.now() - touchedAt.current < 6000) return
      const cards = Array.from(row.children) as HTMLElement[]
      const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4
      const next = cards.map((c) => c.offsetLeft - cards[0].offsetLeft).find((left) => left > row.scrollLeft + 8)
      row.scrollTo({ left: atEnd ? 0 : next ?? 0, behavior: "smooth" })
    }, 3000)
    return () => clearInterval(timer)
  }, [])

  if (!menu) {
    return (
      <p className="min-h-screen bg-[#F8F8F8] p-10 text-center text-xs text-zinc-600" role="status">
        {error ?? "Loading the menu..."}
      </p>
    )
  }

  const query = search.trim().toLowerCase()
  const shown = menu.items.filter((i) => (!vegOnly || i.veg) && (!query || `${i.name} ${i.description ?? ""}`.toLowerCase().includes(query)))
  // The same dish with different choices is a separate line
  const change = (choice: Choice, by: number) => {
    const key = [choice.id, choice.variantId, ...choice.addonIds].join("|")
    setCart((current) => ({
      ...current,
      [key]: { ...current[key], ...choice, quantity: Math.min(50, Math.max(0, (current[key]?.quantity ?? 0) + by)) },
    }))
  }
  // Only dishes and choices still on the menu are ordered
  const lines = Object.entries(cart).flatMap(([key, line]) => {
    const dish = menu.items.find((i) => i.id === line.id)
    const chosen = dish && describeChoice(dish, line)
    return chosen && line.quantity > 0 ? [{ ...line, ...chosen, key }] : []
  })
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0)
  // Same rounding as the database, which works out the real bill
  const share = (rate = 0) => Math.round(subtotal * Number(rate)) / 100
  const tax = share(menu.taxRate)
  const service = share(menu.serviceRate)
  const total = subtotal + tax + service
  const canOrder = menu.open && menu.accepting !== false
  // Each button shows only if its SQL has been run, and says so once staff have been called
  const helpButtons = [
    { kind: "WAITER" as const, icon: BellRing, ask: "Call waiter", done: "Waiter called", waiting: menu.requests?.includes("WAITER"), available: menu.requests != null },
    { kind: "BILL" as const, icon: Receipt, ask: "Ask for bill", done: "Bill requested", waiting: menu.requests?.includes("BILL"), available: menu.requests != null },
    { kind: "CLEAN" as const, icon: Sparkles, ask: "Clean table", done: "Cleaning requested", waiting: !!menu.cleaning, available: menu.cleaning != null },
  ].filter((b) => b.available)
  const canAskBill = billReady(menu.orders)

  const noteField = (line: (typeof lines)[number], dish: string) => (
    <input
      value={line.note ?? ""}
      onChange={(e) => setCart((current) => ({ ...current, [line.key]: { ...current[line.key], note: e.target.value } }))}
      maxLength={200}
      placeholder="Note for this dish, such as less spicy"
      aria-label={`Note for ${dish}`}
      className="h-10 w-full rounded-xl bg-zinc-100 px-3 text-base placeholder:text-xs"
    />
  )

  const askForHelp = async (kind: "CLEAN" | "WAITER" | "BILL") => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(kind === "CLEAN" ? { action: "clean" } : { action: "help", kind }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    await refresh()
    if (!res?.ok) await showAlert(body?.error || "No connection. Please try again.", "Not sent")
  }

  const placeOrder = async () => {
    setIsSending(true)
    const items = lines.map((l) => ({ id: l.id, variantId: l.variantId, addonIds: l.addonIds, quantity: l.quantity, note: l.note?.trim() || undefined }))
    const basket = JSON.stringify([items, notes])
    if (attempt.current.basket !== basket) attempt.current = { basket, key: newKey() }
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, notes, key: attempt.current.key }),
    }).catch(() => null)
    if (res?.ok) {
      attempt.current = { basket: "", key: "" }
      setCart({})
      setNotes("")
      // The order is saved, so say so now and fetch the list afterwards
      setPlacedAfter(menu.orders.length)
      setCartOpen(false)
      setView("orders")
      window.scrollTo({ top: 0 })
      void refresh()
    } else {
      const body = await res?.json().catch(() => null)
      await load()
      await showAlert(body?.error || "No connection. Please try again.", "Order not placed")
    }
    setIsSending(false)
  }

  // The round buttons show every category that has dishes, with its first photo
  const allCategories = menu.categories.filter((c) => menu.items.some((i) => i.category_id === c.id))
  const categories = allCategories.filter((c) => shown.some((i) => i.category_id === c.id) && (!selected || c.id === selected))
  const dishCount = lines.reduce((sum, l) => sum + l.quantity, 0)
  const countLabel = `${dishCount} ${dishCount === 1 ? "dish" : "dishes"}`
  const hasVegChoice = menu.items.some((i) => i.veg) && menu.items.some((i) => !i.veg)
  // Rows to swipe through on the front page, a full grid once something is picked or searched
  const asRows = !selected && !query
  const offer = menu.highlights?.offer
  const offerDish = menu.items.find((i) => i.id === offer?.itemId)
  const banner = asRows && (offer?.message || offerDish) ? { title: offer?.message || offerDish!.name, dish: offerDish } : null
  const bestsellers = asRows ? (menu.highlights?.bestsellers ?? []).flatMap((id) => shown.filter((i) => i.id === id)) : []
  const notice = "mx-3 mt-2 rounded-2xl bg-amber-100 px-4 py-3 text-xs text-amber-900"

  const goHome = () => {
    setView("menu")
    setSelected("")
    setSearch("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const goSearch = () => {
    setView("menu")
    window.scrollTo({ top: 0 })
    // The box is only there once the menu is showing
    setTimeout(() => searchBox.current?.focus(), 50)
  }
  const add = (dish: Dish) => (hasOptions(dish) ? setChoosing(dish) : change({ id: dish.id, variantId: null, addonIds: [] }, 1))

  const stepper = (choice: Choice, quantity: number, name: string) => (
    <div className="flex h-8 w-[5.5rem] max-w-full shrink-0 items-center justify-between rounded-full border border-zinc-200 bg-white/95 text-zinc-900">
      <button onClick={() => change(choice, -1)} aria-label={`Remove one ${name}`} className="flex h-8 w-8 items-center justify-center">
        <Minus className="h-3 w-3" strokeWidth={1.75} />
      </button>
      <span className="text-[11px] font-semibold tabular-nums">{quantity}</span>
      <button onClick={() => change(choice, 1)} aria-label={`Add one ${name}`} className="flex h-8 w-8 items-center justify-center">
        <Plus className="h-3 w-3" strokeWidth={1.75} />
      </button>
    </div>
  )

  const vegMark = (
    <span role="img" aria-label="Vegetarian" title="Vegetarian" className="mr-1 inline-flex h-3 w-3 items-center justify-center rounded-[2px] border border-emerald-600 align-[-1px]">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
    </span>
  )

  const inCartOf = (id: string) => lines.filter((l) => l.id === id).reduce((sum, l) => sum + l.quantity, 0)

  // A bestseller: the photo fills the card, with the name and price on a dark fade at the bottom
  const featured = (item: Dish) => {
    const inCart = inCartOf(item.id)
    const counting = !hasOptions(item) && inCart > 0
    return (
      <article key={item.id} className="relative h-44 w-[70%] shrink-0 snap-start overflow-hidden rounded-3xl bg-zinc-800 text-white">
        <button onClick={() => setViewing(item)} aria-label={`Details of ${item.name}`} className="absolute inset-0 block">
          <img src={item.image ?? DISH_PLACEHOLDER} alt="" loading="lazy" className="h-full w-full object-cover" />
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        </button>
        {/* Lets taps on the text fall through to the photo, which opens the dish */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold">
              {item.veg && vegMark}
              {item.name}
            </h3>
            <p className="text-sm font-bold tabular-nums">{formatCurrency(Number(item.price))}</p>
          </div>
          {!canOrder ? null : counting ? (
            <div className="pointer-events-auto">{stepper({ id: item.id, variantId: null, addonIds: [] }, inCart, item.name)}</div>
          ) : (
            <button onClick={() => add(item)} aria-label={`Add ${item.name}`} className="pointer-events-auto relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E4D3E] text-white">
              <Plus className="h-5 w-5" />
              {inCart > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-bold text-white">{inCart}</span>}
            </button>
          )}
        </div>
      </article>
    )
  }

  // Every other dish, three across
  const card = (item: Dish) => {
    const inCart = inCartOf(item.id)
    return (
      <article key={item.id} className={`flex flex-col min-w-0 bg-white shadow-[0_8px_24px_-18px_rgba(0,0,0,0.35)] rounded-2xl p-1.5 ${asRows ? "w-[calc((100%-1rem)/3)] shrink-0 snap-start" : ""}`}>
        <div className="relative">
          <button onClick={() => setViewing(item)} aria-label={`Details of ${item.name}`} className="block w-full">
          <img src={item.image ?? DISH_PLACEHOLDER} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-white object-cover" />
          </button>
          {canOrder && !hasOptions(item) && inCart > 0 && (
            <div className="absolute inset-x-0 bottom-1 flex justify-center px-1">{stepper({ id: item.id, variantId: null, addonIds: [] }, inCart, item.name)}</div>
          )}
        </div>
        <h3 className="mt-1.5 px-0.5 text-xs font-semibold text-zinc-900">
          <button onClick={() => setViewing(item)} className="block w-full truncate text-left">
            {item.veg && vegMark}
            {item.name}
          </button>
        </h3>
        <div className="mt-auto flex h-8 items-center justify-between gap-1 pl-0.5">
          <p className="text-xs font-bold tabular-nums text-zinc-900">{formatCurrency(Number(item.price))}</p>
          {!canOrder ? null : !hasOptions(item) && inCart > 0 ? null : (
            <button onClick={() => add(item)} aria-label={`Add ${item.name}`} className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E4D3E] text-white">
              <Plus className="h-4 w-4" />
              {inCart > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-bold text-white">{inCart}</span>}
            </button>
          )}
        </div>
      </article>
    )
  }

  const tabs = [
    { label: "Home", icon: Home, onClick: goHome, active: view === "menu", badge: 0 },
    { label: "Search", icon: Search, onClick: goSearch, active: false, badge: 0 },
    { label: "Orders", icon: ClipboardList, onClick: () => { setView("orders"); window.scrollTo({ top: 0 }) }, active: view === "orders", badge: menu.orders.length },
  ]

  return (
    <div className="min-h-screen bg-[#F8F8F8]">
      <main className={`mx-auto w-full max-w-md ${dishCount > 0 ? "pb-[calc(10rem+env(safe-area-inset-bottom))]" : "pb-[calc(6rem+env(safe-area-inset-bottom))]"}`}>
        <header className="px-4 pt-4 text-zinc-900">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-zinc-500">Ordering to</p>
              <p className="truncate text-base font-bold leading-tight">Table {menu.table}</p>
            </div>
          </div>
          {view === "menu" && (
            <>
              <h1 className="mt-4 break-words text-[1.75rem] font-bold leading-[1.15] tracking-tight">
                {menu.restaurant},<span className="block text-[#1E4D3E]">served to your table.</span>
              </h1>
            </>
          )}
          {view === "menu" && (
            <div className="mt-4 flex h-14 items-center gap-3 rounded-full bg-white pl-5 pr-2 shadow-[0_8px_24px_-18px_rgba(0,0,0,0.35)]">
              <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-500" />
              <input
                ref={searchBox}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for dishes"
                aria-label="Search for dishes"
                className="h-full min-w-0 flex-1 bg-transparent text-base text-zinc-900 outline-none placeholder:text-xs"
              />
              {hasVegChoice && (
                <button
                  onClick={() => setVegOnly(!vegOnly)}
                  aria-pressed={vegOnly}
                  className={`h-10 shrink-0 rounded-full px-4 text-[11px] font-bold ${vegOnly ? "bg-emerald-700 text-white" : "bg-emerald-50 text-emerald-700"}`}
                >
                  Veg only
                </button>
              )}
            </div>
          )}
        </header>

        {soldOut.length > 0 && (
          <p role="status" className={`${notice} flex items-start justify-between gap-3`}>
            <span>{soldOut.join(", ")} just sold out and was taken out of your cart.</span>
            <button onClick={() => setSoldOut([])} className="shrink-0 font-semibold underline">OK</button>
          </p>
        )}
        {menu.accepting === false && <p className={notice}>The restaurant is not taking orders right now. You can still look at the menu.</p>}
        {!menu.open && menu.accepting !== false && <p className={notice}>To order, please ask the staff to start your table. You can look at the menu now.</p>}

        {menu.open && helpButtons.length > 0 && (
          <div className="mx-4 mt-4 grid gap-3" style={{ gridTemplateColumns: `repeat(${helpButtons.length}, minmax(0, 1fr))` }}>
            {helpButtons.map((b) => (
              <button
                key={b.kind}
                onClick={() => askForHelp(b.kind)}
                disabled={b.waiting || (b.kind === "BILL" && !canAskBill)}
                className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2 py-2.5 text-center text-[11px] font-semibold leading-tight shadow-[0_8px_24px_-18px_rgba(0,0,0,0.35)] ${b.waiting ? "text-[#1E4D3E]" : "text-zinc-900 disabled:opacity-50"}`}
              >
                <b.icon aria-hidden="true" className="h-6 w-6 shrink-0 text-[#1E4D3E]" strokeWidth={1.75} />
                <span role="status">{b.waiting ? b.done : b.ask}</span>
                {b.kind === "BILL" && !b.waiting && !canAskBill && <span className="text-[10px] font-normal">After food is served</span>}
              </button>
            ))}
          </div>
        )}

        {view === "orders" ? (
          <div className="p-3">
            {placedAfter !== null && menu.open && menu.orders.length <= placedAfter && (
              <p role="status" className="mb-2 rounded-xl bg-emerald-100 px-3 py-2 text-xs text-emerald-800">Order placed. It will appear here in a moment.</p>
            )}
            {menu.orders.length ? <OrderTracker orders={menu.orders} /> : <p className="py-10 text-center text-xs text-zinc-600">{placedAfter !== null && menu.open ? "" : "You have not ordered anything yet."}</p>}
          </div>
        ) : (
          <>
            {allCategories.length > 1 && (
              <nav aria-label="Categories" className="flex gap-3 overflow-x-auto px-4 py-4 [scrollbar-width:none]">
                {[{ id: "", name: "All" }, ...allCategories].map((c) => {
                  const photo = menu.items.find((i) => i.category_id === c.id && i.image)?.image
                  const isOn = selected === c.id
                  return (
                    <button key={c.id} onClick={() => setSelected(c.id)} aria-pressed={isOn} className="flex w-16 shrink-0 flex-col items-center gap-2">
                      <span className={`flex h-16 w-16 items-center justify-center overflow-hidden rounded-full ${isOn ? "bg-[#1E4D3E] p-1 text-white" : "bg-white p-1.5 text-[#1E4D3E] shadow-[0_8px_24px_-18px_rgba(0,0,0,0.35)]"}`}>
                        {photo ? (
                          <img src={photo} alt="" className="h-full w-full rounded-full object-cover" />
                        ) : c.id ? (
                          <span aria-hidden="true" className="text-base font-bold">{c.name.charAt(0).toUpperCase()}</span>
                        ) : (
                          <LayoutGrid className="h-5 w-5" />
                        )}
                      </span>
                      <span className={`w-full truncate text-center text-[11px] ${isOn ? "font-bold text-zinc-900" : "text-zinc-600"}`}>{c.name}</span>
                    </button>
                  )
                })}
              </nav>
            )}

            {banner && (
              <section aria-label="Offer" className="relative mx-4 h-44 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1E4D3E] to-[#58C9A3] text-white">
                {banner.dish?.image && (
                  <>
                    <img src={banner.dish.image} alt="" className="absolute inset-y-0 right-0 h-full w-3/5 object-cover [mask-image:linear-gradient(to_right,transparent,black_65%)]" />
                  </>
                )}
                <div className={`relative flex h-full flex-col justify-center gap-0.5 p-3 ${banner.dish?.image ? "w-3/5" : ""}`}>
                  <h2 className="line-clamp-2 text-lg font-bold leading-tight text-white">{banner.title}</h2>
                  {banner.dish && (
                    <>
                      <p className="truncate text-xs text-white/85">
                        {banner.title !== banner.dish.name && `${banner.dish.name}, `}
                        {formatCurrency(Number(banner.dish.price))}
                      </p>
                      {canOrder && (
                        <button onClick={() => add(banner.dish!)} className="mt-2 flex h-10 w-fit items-center gap-1.5 rounded-full bg-[#1E4D3E] px-5 text-xs font-semibold text-white">
                          Add to cart <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </section>
            )}

            {bestsellers.length > 0 && (
              <section className="mt-3">
                <h2 className="flex h-8 items-center px-4 text-base font-bold text-zinc-900">Bestsellers</h2>
                <div
                  ref={bestRow}
                  onPointerDown={holdSlides}
                  onTouchMove={holdSlides}
                  onWheel={holdSlides}
                  className="flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]"
                >
                  {bestsellers.map(featured)}
                </div>
              </section>
            )}

            {menu.items.length === 0 && <p className="py-10 text-center text-xs text-zinc-600">The menu is not available yet.</p>}
            {menu.items.length > 0 && categories.length === 0 && (
              <p className="py-10 text-center text-xs text-zinc-600">
                No dish matches.{" "}
                <button onClick={() => { setSearch(""); setVegOnly(false); setSelected("") }} className="font-bold text-zinc-900 underline">Show all dishes</button>
              </p>
            )}

            {categories.map((category) => {
              const dishes = shown.filter((i) => i.category_id === category.id)
              return (
                <section key={category.id} className="mt-3">
                  <div className="flex items-center justify-between px-4">
                    <h2 className="text-base font-bold text-zinc-900">{category.name}</h2>
                    {asRows && (
                      <button onClick={() => { setSelected(category.id); window.scrollTo({ top: 0, behavior: "smooth" }) }} className="flex h-8 items-center gap-1 text-xs font-medium text-zinc-500">
                        See All
                      </button>
                    )}
                  </div>
                  <div className={asRows ? "flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]" : "grid grid-cols-3 gap-2 px-4 pt-2"}>
                    {dishes.map(card)}
                  </div>
                </section>
              )
            })}
          </>
        )}

        {/* The whole dish: larger photo, full name and description */}
        <Dialog open={viewing !== null} onOpenChange={() => setViewing(null)}>
          <DialogContent className={`${SHEET} overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]`} onOpenAutoFocus={(e) => e.preventDefault()}>
            {viewing && (
              <>
                <img src={viewing.image ?? DISH_PLACEHOLDER} alt="" className="mt-6 aspect-[4/3] max-h-[45dvh] w-full rounded-2xl bg-white object-cover" />
                <DialogHeader className="text-left">
                  <DialogTitle className="text-base font-bold leading-snug text-zinc-900">
                    {viewing.veg && vegMark}
                    {viewing.name}
                  </DialogTitle>
                  <DialogDescription className={viewing.description ? "text-xs text-zinc-600" : "sr-only"}>
                    {viewing.description || `Details of ${viewing.name}`}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-base font-bold tabular-nums text-zinc-900">{formatCurrency(Number(viewing.price))}</p>
                  {canOrder && (
                    <button
                      onClick={() => {
                        add(viewing)
                        setViewing(null)
                      }}
                      className="h-11 rounded-xl bg-[#1E4D3E] px-8 text-xs font-bold text-white"
                    >
                      {hasOptions(viewing) ? "Choose options" : "Add to cart"}
                    </button>
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {choosing && <DishChooser dish={choosing} onClose={() => setChoosing(null)} onAdd={(choice) => change(choice, 1)} />}

        {/* The cart has its own button, shown only once something is in it */}
        {dishCount > 0 && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md justify-end px-3">
            <button
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${countLabel}`}
              className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full bg-[#1E4D3E] text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,0.55)]"
            >
              <ShoppingCart className="h-6 w-6" />
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-zinc-900 px-1 text-[11px] font-bold text-white">{dishCount}</span>
            </button>
          </div>
        )}

        <nav aria-label="Main" className="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-md px-6">
          <div className="flex items-center justify-between gap-2 rounded-full bg-white p-2 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.3)]">
            {tabs.map((item) => (
              <button
                key={item.label}
                onClick={item.onClick}
                aria-current={item.active ? "page" : undefined}
                className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-xs font-semibold ${item.active ? "bg-[#EAF2EF] text-[#1E4D3E]" : "text-zinc-500"}`}
              >
                <span className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#1E4D3E] px-1 text-[10px] font-bold text-white">{item.badge}</span>
                  )}
                </span>
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <Dialog open={cartOpen} onOpenChange={setCartOpen}>
          {/* No auto focus: focusing the note field would open the phone keyboard over the cart */}
          <DialogContent className={`${SHEET} flex flex-col gap-0 p-0`} onOpenAutoFocus={(e) => e.preventDefault()}>
            <DialogHeader className="px-5 pb-2 pt-5 text-left">
              <DialogTitle className="text-base font-bold text-zinc-900">Your cart</DialogTitle>
              <DialogDescription className="text-[11px] text-zinc-500">Table {menu.table}, {countLabel}</DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-5">
              {soldOut.length > 0 && (
                <p role="status" className="mt-2 rounded-xl bg-amber-100 px-3 py-2 text-xs text-amber-900">
                  {soldOut.join(", ")} just sold out and was taken out of your cart.
                </p>
              )}
              {lines.length === 0 && <p className="py-8 text-center text-xs text-zinc-500">Your cart is empty.</p>}
              <ul className="divide-y divide-zinc-100">
                {lines.map((line) => {
                  const name = menu.items.find((i) => i.id === line.id)!.name
                  return (
                    <li key={line.key} className="space-y-2 py-3">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-zinc-900">{name}</p>
                          {line.label && <p className="text-[11px] text-zinc-500">{line.label}</p>}
                          <p className="text-xs tabular-nums text-zinc-900">{formatCurrency(line.price * line.quantity)}</p>
                        </div>
                        {stepper(line, line.quantity, name)}
                      </div>
                      {noteField(line, name)}
                    </li>
                  )
                })}
              </ul>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                placeholder="Note for the whole order (optional)"
                aria-label="Note for the whole order"
                className="my-3 h-10 w-full rounded-xl bg-zinc-100 px-3 text-base placeholder:text-xs"
              />
            </div>

            <div className="space-y-2 border-t border-zinc-100 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {(tax > 0 || service > 0) && (
                <dl className="space-y-1 text-[11px] text-zinc-600">
                  {[["Dishes", subtotal], ["Tax", tax], ["Service charge", service]].map(([label, value]) =>
                    Number(value) > 0 && (
                      <div key={label} className="flex justify-between">
                        <dt>{label}</dt>
                        <dd className="tabular-nums">{formatCurrency(Number(value))}</dd>
                      </div>
                    )
                  )}
                </dl>
              )}
              <p className="flex justify-between text-sm font-bold text-zinc-900">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(total)}</span>
              </p>
              <button
                onClick={placeOrder}
                disabled={isSending || !canOrder || lines.length === 0}
                className="h-14 w-full rounded-2xl bg-[#1E4D3E] text-xs font-bold text-white disabled:opacity-60"
              >
                {isSending ? "Sending..." : "Place order"}
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

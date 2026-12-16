"use client"

import { fetchTables } from "@/lib/tables-feed"
import { showAlert, showConfirm } from "@/components/ui/app-dialogs"
import { useCallback, useRef, useState } from "react"
import { Armchair, BellRing, Plus, Printer, Receipt, Users } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant, useSearch } from "@/components/restaurant-admin/layout/shell"
import { BUTTON, PANEL, SOFT, PanelTitle, Stats } from "@/components/restaurant-admin/ui"
import { AddTableDialog } from "@/components/restaurant-admin/add-table-dialog"
import { TableQr, printTableQrs } from "@/components/restaurant-admin/table-qr"
import { DishAvailability } from "@/components/restaurant-admin/dish-availability"
import { BillDialog } from "@/components/restaurant-admin/bill-dialog"
import { printKot } from "@/lib/print-kot"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { formatCurrency } from "@/lib/utils"
import { isVoid } from "@/lib/order-status"
import { OrderActions } from "@/components/restaurant-admin/order-actions"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type Order = {
  id: string
  number?: number | null
  status: string
  createdAt?: string
  notes?: string | null
  total: number
  subtotal: number
  tax: number
  serviceCharge: number
  items: { name: string; quantity: number; total: number }[]
}
type Table = { id: string; number: string; seats: number; openedAt: string | null; token: string; orders: Order[] }

const tableTotal = (table: Table) =>
  table.orders.filter((o) => !isVoid(o.status)).reduce((sum, o) => sum + o.total, 0)
const hasNewOrder = (table: Table) => table.orders.some((o) => o.status === "NEW")

const STYLES = {
  FREE: { label: "Free", table: "bg-white/50 border-white text-zinc-900 hover:bg-white", chair: "bg-white" },
  OPEN: { label: "In session", table: "bg-white border-zinc-900 text-zinc-900 shadow-sm", chair: "bg-zinc-900" },
}
// Order board columns, in the order a dish moves through them
const COLUMNS = [
  { title: "New", statuses: ["NEW", "ACCEPTED"], chip: "bg-rose-100 text-rose-700" },
  { title: "Preparing", statuses: ["PREPARING"], chip: "bg-amber-100 text-amber-700" },
  { title: "Ready", statuses: ["READY"], chip: "bg-emerald-100 text-emerald-700" },
]
const FILTERS = [
  { id: "ALL", label: "All tables" },
  { id: "OPEN", label: "In session" },
  { id: "FREE", label: "Free" },
] as const


const REQUEST_LABEL: Record<string, string> = { WAITER: "Calling waiter", BILL: "Wants the bill", CLEAN: "Needs cleaning" }

const stateOf = (table: Table) => (table.openedAt ? "OPEN" : "FREE")

function elapsed(openedAt: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(openedAt).getTime()) / 60000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

function Chairs({ count, color }: { count: number; color: string }) {
  return (
    <div className="flex justify-center gap-1 h-1.5" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-1.5 w-full max-w-5 rounded-full ${color}`} />
      ))}
    </div>
  )
}

function TableOrderList({ orders, busy, manualAccept, onStatus }: { orders: Order[]; busy: boolean; manualAccept: boolean; onStatus: (id: string, status: string, reason?: string) => void }) {
  if (!orders.length) {
    return <p className="rounded-xl bg-[#ECE9E7] p-3 text-[11px] text-zinc-500">No orders yet.</p>
  }
  return (
    <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
      {orders.map((order) => (
        <div key={order.id} className="space-y-2 rounded-xl bg-[#ECE9E7] p-3">
          {order.number && <p className="font-semibold text-zinc-900">Order {order.number}</p>}
          <ul className="space-y-1">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3 text-zinc-700">
                <span>{item.quantity} × {item.name}</span>
                <span className="font-semibold">{formatCurrency(item.total)}</span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-white px-2.5 py-1 text-[10px] capitalize text-zinc-700">
              {order.status.toLowerCase()}
            </span>
            <OrderActions status={order.status} manualAccept={manualAccept} busy={busy} onChange={(status, reason) => onStatus(order.id, status, reason)} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function RestaurantOrdersPage() {
  const restaurant = useRestaurant()
  const role = restaurant?.role ?? ""
  const canManage = ["OWNER", "ADMIN", "MANAGER"].includes(role)
  const canRunSessions = canManage || role === "WAITER" || role === "CASHIER"
  // Waiters can serve and start tables, but only the cashier and managers take money
  const canTakePayment = canManage || role === "CASHIER"
  const [billingId, setBillingId] = useState<string | null>(null)

  const [tables, setTables] = useState<Table[]>([])
  const [manualAccept, setManualAccept] = useState(false)
  // Guests asking for the waiter, the bill or cleaning
  const [requests, setRequests] = useState<{ id: string; table: string; kind: string }[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("ALL")
  const search = useSearch()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  // Tables whose session is being started or stopped, so only their button waits
  const [changing, setChanging] = useState<Record<string, "startSession" | "stopSession">>({})
  // While a session change is being saved, a routine refresh must not put the old state back on screen
  const saving = useRef(0)

  const load = useCallback((force = false) => {
    return fetchTables(force)
      .then(({ ok, body }) => {
        if (!ok) throw new Error(body?.error)
        if (!force && saving.current > 0) return
        setTables(body.data)
        setManualAccept(body.manualAccept)
        setRequests(body.requests ?? [])
        setError(null)
        setLoaded(true)
      })
      .catch((err: Error) => setError(err.message || "Could not load tables"))
  }, [])

  // Refresh regularly so session times and other staff's changes show up. The order alerts keep watching
  // for new orders in the background, so this only needs to run while the page is on screen.
  const live = useLive(restaurant ? `restaurant:${restaurant.restaurant.id}` : null, () => load())
  usePolling(() => load(), live ? 30000 : 10000)

  // With wait false, a saved change returns as soon as the server says yes, and the tables refresh in the background
  const post = async (payload: Record<string, unknown>, wait = true) => {
    const res = await fetch("/api/restaurant/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    const reload = load(true)
    if (wait || !res?.ok) await reload
    if (!res?.ok) showAlert(body?.error || "The change could not be saved", "Not saved")
    return !!res?.ok
  }

  const send = async (payload: Record<string, unknown>) => {
    setIsSaving(true)
    const ok = await post(payload)
    setIsSaving(false)
    return ok
  }

  const changeSession = async (action: "startSession" | "stopSession", id: string) => {
    setChanging((current) => ({ ...current, [id]: action }))
    saving.current += 1
    // Show the change at once. If the server refuses it, the reload below puts the real state back.
    setTables((current) =>
      current.map((t) =>
        t.id !== id ? t : action === "startSession" ? { ...t, openedAt: new Date().toISOString() } : { ...t, openedAt: null, orders: [] }
      )
    )
    await post({ action, id }, false)
    saving.current -= 1
    setChanging((current) => Object.fromEntries(Object.entries(current).filter(([other]) => other !== id)))
  }

  // The most urgent thing a table is asking for: the waiter, then the bill, then cleaning
  const calling = (table: Table) => {
    const kinds = requests.filter((r) => r.table === table.number).map((r) => r.kind)
    return ["WAITER", "BILL", "CLEAN"].find((kind) => kinds.includes(kind)) ?? null
  }
  const selected = tables.find((t) => t.id === selectedId) ?? null
  const billing = tables.find((t) => t.id === billingId) ?? null
  const query = search.trim().toLowerCase()
  const visible = tables.filter(
    (t) => (filter === "ALL" || stateOf(t) === filter) && (!query || `table ${t.number}`.toLowerCase().includes(query))
  )

  const openTables = tables.filter((t) => t.openedAt)
  const liveOrders = openTables.flatMap((t) => t.orders.map((o) => ({ ...o, table: t.number })))
  const userName = (restaurant?.email ?? "").split("@")[0]
  const setStatus = (orderId: string, status: string, reason?: string) => send({ action: "setOrderStatus", orderId, status, reason })

  return (
    <div className="space-y-5">
      <RestaurantTopbar title={`Welcome back, ${userName} 👋`} subtitle="Here is what is happening on your floor right now.">
        <DishAvailability />
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`${SOFT} ${filter === f.id ? "!bg-white text-zinc-900 shadow-sm" : ""}`}>
            {f.label}
          </button>
        ))}
        {canManage && (
          <button onClick={() => setAdding(true)} className={BUTTON}>
            <Plus className="h-3.5 w-3.5" /> Add table
          </button>
        )}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          Could not load tables: {error}
        </p>
      )}

      <Stats
        items={[
          { label: "Total tables", value: tables.length, icon: Armchair },
          { label: "In session", value: openTables.length, icon: Users },
          { label: "New orders", value: liveOrders.filter((o) => o.status === "NEW").length, icon: BellRing },
          { label: "Open bills", value: formatCurrency(openTables.reduce((sum, t) => sum + tableTotal(t), 0)), icon: Receipt },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-5">
          <section className={PANEL}>
            <PanelTitle title="Tables" hint="Start a session so guests can order from the table's QR code">
              {tables.length > 0 && (
                <button onClick={() => printTableQrs(restaurant?.restaurant.name ?? "", tables)} className={BUTTON}>
                  <Printer className="h-3.5 w-3.5" /> Print QR codes
                </button>
              )}
            </PanelTitle>

            {loaded && visible.length === 0 && (
              <p className="py-10 text-center text-xs text-zinc-500">
                {tables.length === 0 ? "No tables yet. Click Add table to create your first one." : "No tables match."}
              </p>
            )}

            <div className="grid grid-cols-3 gap-x-4 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
              {visible.map((table) => {
                const style = STYLES[stateOf(table)]
                const top = Math.ceil(table.seats / 2)
                return (
                  <div key={table.id} className="mx-auto w-full max-w-28 space-y-1.5">
                    <Chairs count={top} color={style.chair} />
                    <button
                      onClick={() => setSelectedId(table.id)}
                      aria-label={`Table ${table.number}, ${style.label}`}
                      className={`flex h-20 w-full flex-col items-center justify-center rounded-xl border ${style.table}`}
                    >
                      <span className="text-lg">{table.number}</span>
                      <span className={`text-[10px] ${hasNewOrder(table) || calling(table) ? "rounded-md bg-rose-100 px-1.5 text-rose-700" : "text-zinc-500"}`}>
                        {table.openedAt
                          ? hasNewOrder(table) ? "New order" : calling(table) ? REQUEST_LABEL[calling(table)!] : formatCurrency(tableTotal(table))
                          : `${table.seats} seats`}
                      </span>
                      {table.openedAt && <span className="text-[10px] text-zinc-400">{elapsed(table.openedAt)}</span>}
                    </button>
                    <Chairs count={table.seats - top} color={style.chair} />
                    {canRunSessions && (
                      <button
                        disabled={table.id in changing}
                        onClick={async () => {
                          if (!table.openedAt) return changeSession("startSession", table.id)
                          const unpaid = tableTotal(table)
                          // Stopping a table with a bill does not take payment, so say so
                          const message =
                            unpaid > 0
                              ? `Table ${table.number} has an unpaid bill of ${formatCurrency(unpaid)}. Stopping the session will NOT record a payment. Use Take payment instead. Stop anyway?`
                              : `Stop the session for table ${table.number}?`
                          if (await showConfirm(message, { danger: unpaid > 0 })) changeSession("stopSession", table.id)
                        }}
                        className={`w-full rounded-lg py-1 text-[11px] disabled:opacity-50 ${
                          table.openedAt ? "bg-white/70 text-zinc-600 hover:bg-white" : "bg-black text-white hover:bg-zinc-800"
                        }`}
                      >
                        {changing[table.id] ? (changing[table.id] === "stopSession" ? "Stopping..." : "Starting...") : table.openedAt ? "Stop session" : "Start session"}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          <section>
            <PanelTitle title="Order board" hint="Move each order along as the kitchen works on it" />
            <div className="grid gap-3 md:grid-cols-3">
              {COLUMNS.map((column) => {
                const orders = liveOrders.filter((o) => column.statuses.includes(o.status))
                return (
                  <div key={column.title} className="space-y-2">
                    <h3 className="flex items-center gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs text-zinc-900">
                      {column.title}
                      <span className={`rounded-md px-1.5 text-[10px] ${column.chip}`}>{orders.length}</span>
                    </h3>
                    {orders.map((order) => (
                      <article key={order.id} className="space-y-2 rounded-xl border border-white/70 bg-white/45 p-3 text-xs">
                        <div className="flex justify-between text-zinc-900">
                          <span>Table {order.table}{order.number ? `, order ${order.number}` : ""}</span>
                          <span className="tabular-nums">{formatCurrency(order.total)}</span>
                        </div>
                        <p className="text-[11px] text-zinc-500">{order.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</p>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            onClick={() => printKot({ restaurant: restaurant?.restaurant.name ?? "", table: order.table, number: order.number, createdAt: order.createdAt, notes: order.notes, items: order.items })}
                            aria-label={`Print kitchen ticket for table ${order.table}`}
                            title="Print kitchen ticket"
                            className="rounded-lg bg-white/70 p-1.5 text-zinc-600 hover:bg-white"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <OrderActions status={order.status} manualAccept={manualAccept} busy={isSaving} onChange={(status, reason) => setStatus(order.id, status, reason)} />
                        </div>
                      </article>
                    ))}
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <section>
          <PanelTitle title="Open bills" hint="Tables currently in session" />
          <div className="space-y-2">
            {openTables.length === 0 && <p className={`${PANEL} text-xs text-zinc-500`}>No table is in session.</p>}
            {openTables.map((table) => {
              const orders = table.orders.filter((o) => !isVoid(o.status))
              const served = orders.filter((o) => o.status === "SERVED" || o.status === "COMPLETED").length
              return (
                <button key={table.id} onClick={() => setSelectedId(table.id)} className={`${PANEL} w-full space-y-3 text-left hover:bg-white`}>
                  <span className="flex justify-between text-sm text-zinc-900">
                    <span>Table {table.number}</span>
                    <span className="tabular-nums">{formatCurrency(tableTotal(table))}</span>
                  </span>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-white">
                    <span className="block h-full rounded-full bg-zinc-800" style={{ width: `${orders.length ? (served / orders.length) * 100 : 0}%` }} />
                  </span>
                  <span className="flex justify-between text-[11px] text-zinc-500">
                    <span>{served} of {orders.length} orders served</span>
                    <span>{elapsed(table.openedAt!)}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      </div>

      <Dialog open={selected !== null} onOpenChange={() => setSelectedId(null)}>
        <DialogContent className="sm:max-w-sm max-h-[90vh] overflow-y-auto rounded-xl p-6 border-zinc-100">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-sm font-bold text-zinc-900">Table {selected.number}</DialogTitle>
                <DialogDescription className="text-xs text-zinc-500">
                  {selected.seats} seats · {selected.openedAt ? `In session for ${elapsed(selected.openedAt)}` : "Free"}
                </DialogDescription>
              </DialogHeader>
              {selected.openedAt ? (
                <div className="space-y-3">
                  <TableOrderList
                    orders={selected.orders}
                    busy={isSaving}
                    manualAccept={manualAccept}
                    onStatus={setStatus}
                  />
                  {selected.orders.length > 0 && (
                    <p className="text-right text-sm font-bold text-zinc-900">Total {formatCurrency(tableTotal(selected))}</p>
                  )}
                  {canTakePayment && tableTotal(selected) > 0 && (
                    <button onClick={() => setBillingId(selected.id)} className={`${BUTTON} w-full`}>
                      <Receipt className="h-3.5 w-3.5" /> Bill and take payment
                    </button>
                  )}
                </div>
              ) : (
                <p className="rounded-xl bg-[#ECE9E7] p-3 text-[11px] text-zinc-500">No order. Start a session to let guests order.</p>
              )}
              <TableQr token={selected.token} tableNumber={selected.number} />
              <button
                onClick={() => printTableQrs(restaurant?.restaurant.name ?? "", [selected])}
                className={`${SOFT} !bg-[#ECE9E7]`}
              >
                <Printer className="h-3.5 w-3.5" /> Print this QR code
              </button>
              {canManage && !selected.openedAt && (
                <button
                  disabled={isSaving}
                  onClick={async () => {
                    if ((await showConfirm(`Remove table ${selected.number}?`, { danger: true })) && (await send({ action: "removeTable", id: selected.id }))) setSelectedId(null)
                  }}
                  className="justify-self-start text-[11px] font-semibold text-red-600 hover:underline"
                >
                  Remove table
                </button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {billing && (
        <BillDialog
          key={billing.id}
          restaurantName={restaurant?.restaurant.name ?? ""}
          tableId={billing.id}
          tableNumber={billing.number}
          orders={billing.orders}
          onClose={() => setBillingId(null)}
          onChanged={() => {
            setSelectedId(null)
            load(true)
          }}
        />
      )}

      <AddTableDialog open={adding} onOpenChange={setAdding} isSaving={isSaving} onAdd={(number, seats) => send({ action: "addTable", number, seats })} />
    </div>
  )
}

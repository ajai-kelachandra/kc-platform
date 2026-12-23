"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { formatCurrency } from "@/lib/utils"
import { showAlert } from "@/components/ui/app-dialogs"
import { chime } from "@/lib/chime"
import { fetchTables, forgetTables } from "@/lib/tables-feed"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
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
  total: number
  notes: string | null
  items: { name: string; quantity: number }[]
}
type NewOrder = Order & { table: string }
type Request = { id: string; table: string; kind: string }

// What a guest asked for, as a line for the staff
const REQUEST_TEXT: Record<string, string> = {
  CLEAN: "asks for cleaning",
  WAITER: "is calling a waiter",
  BILL: "asks for the bill",
}

// Orders already closed in this browser tab, so a page reload does not show them again
const SEEN_KEY = "seen-orders"
const readSeen = (): string[] => JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]")

/** Pops up whenever a diner places an order, on any admin page. */
export function OrderAlerts({ role }: { role: string }) {
  const [orders, setOrders] = useState<NewOrder[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [requests, setRequests] = useState<Request[]>([])
  // Closing the box only puts a cleaning request off for two minutes, until it is marked done
  const snoozed = useRef(new Map<string, number>())
  const [manualAccept, setManualAccept] = useState(false)
  // Sounds once for each thing that appears in the box
  const sounded = useRef(new Set<string>())
  useEffect(() => {
    const fresh = [...orders, ...requests].filter((item) => !sounded.current.has(item.id))
    fresh.forEach((item) => sounded.current.add(item.id))
    if (fresh.length) chime()
  }, [orders, requests])

  const canUpdate = ["OWNER", "ADMIN", "MANAGER", "WAITER", "CASHIER", "KITCHEN"].includes(role)

  const load = useCallback(() => {
    return fetchTables()
      .then(({ ok, body }) => {
        if (!ok || !body) return
        const seen = readSeen()
        setManualAccept(body.manualAccept)
        setRequests(((body.requests ?? []) as Request[]).filter((r) => (snoozed.current.get(r.id) ?? 0) < Date.now()))
        setOrders(
          (body.data as { number: string; orders: Order[] }[]).flatMap((t) =>
            t.orders.filter((o) => o.status === "NEW" && !seen.includes(o.id)).map((o) => ({ ...o, table: t.number }))
          )
        )
      })
      .catch(() => {}) // The next check will try again
  }, [])

  // Keeps the same pace in a background tab, so a new order still sounds while staff use another window
  const restaurantId = useRestaurant()?.restaurant.id
  const live = useLive(restaurantId ? `restaurant:${restaurantId}` : null, load)
  usePolling(load, live ? 30000 : 10000, live ? 30000 : 10000)

  const dismiss = (ids: string[]) => {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...readSeen(), ...ids]))
    setOrders((current) => current.filter((o) => !ids.includes(o.id)))
  }

  const close = () => {
    dismiss(orders.map((o) => o.id))
    requests.forEach((r) => {
      snoozed.current.set(r.id, Date.now() + 2 * 60 * 1000)
      sounded.current.delete(r.id) // Sounds again when it comes back
    })
    setRequests([])
  }

  const cleaned = async (id: string) => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "doneRequest", requestId: id }),
    }).catch(() => null)
    forgetTables()
    if (res?.ok) setRequests((current) => current.filter((r) => r.id !== id))
    else showAlert("The request could not be updated. Please try again.", "Not saved")
    setIsSaving(false)
  }

  const changeStatus = async (id: string, status: string, reason?: string) => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setOrderStatus", orderId: id, status, reason }),
    }).catch(() => null)
    forgetTables()
    if (res?.ok) dismiss([id])
    else showAlert("The order could not be updated. Please try again.", "Not saved")
    setIsSaving(false)
  }

  return (
    <Dialog open={orders.length > 0 || requests.length > 0} onOpenChange={close}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="sm:max-w-sm max-h-[90vh] overflow-y-auto rounded-xl p-6 border-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-zinc-900">
            {orders.length === 0
              ? requests.every((r) => r.kind === "CLEAN") ? "Table needs cleaning" : "Table needs attention"
              : orders.length === 1 ? "New order" : `${orders.length} new orders`}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">Sent from the table QR code.</DialogDescription>
        </DialogHeader>
        {requests.map((request) => (
          <div key={request.id} className="flex items-center justify-between gap-3 rounded-lg bg-amber-50 p-3 text-xs text-zinc-900">
            <span className="font-bold">Table {request.table} {REQUEST_TEXT[request.kind] ?? "needs help"}</span>
            <button disabled={isSaving} onClick={() => cleaned(request.id)} className="rounded-lg bg-black px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">
              Done
            </button>
          </div>
        ))}
        {orders.map((order) => (
          <div key={order.id} className="space-y-2 rounded-lg bg-zinc-50 p-3 text-xs">
            <div className="flex justify-between font-bold text-zinc-900">
              <span>Table {order.table}{order.number ? `, order ${order.number}` : ""}</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
            <ul className="space-y-1 text-zinc-700">
              {order.items.map((item, i) => (
                <li key={i}>{item.quantity} × {item.name}</li>
              ))}
            </ul>
            {order.notes && <p className="text-[11px] text-amber-700">Note: {order.notes}</p>}
            {canUpdate && role !== "KITCHEN" && (
              <OrderActions status={order.status} manualAccept={manualAccept} busy={isSaving} onChange={(status, reason) => changeStatus(order.id, status, reason)} />
            )}
          </div>
        ))}
        <button
          onClick={close}
          className="rounded-lg border border-zinc-200 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Close
        </button>
      </DialogContent>
    </Dialog>
  )
}

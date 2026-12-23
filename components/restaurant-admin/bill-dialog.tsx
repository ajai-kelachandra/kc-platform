"use client"

import { useState } from "react"
import { Printer } from "lucide-react"
import { BUTTON, FIELD, SOFT, SOFT_TINT } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { forgetTables } from "@/lib/tables-feed"
import { isVoid } from "@/lib/order-status"
import { formatCurrency } from "@/lib/utils"

export type BillOrder = {
  id: string
  status: string
  total: number
  subtotal: number
  tax: number
  serviceCharge: number
  items: { name: string; quantity: number; total: number }[]
}

const METHODS = [
  { id: "CASH", label: "Cash" },
  { id: "UPI", label: "UPI" },
  { id: "CARD", label: "Card" },
] as const
type Method = (typeof METHODS)[number]["id"]

const money = (value: number) => Math.round(value * 100) / 100

/** The bill of everything that is charged at a table: dishes added together, then tax and service charge. */
function makeBill(orders: BillOrder[]) {
  const charged = orders.filter((o) => !isVoid(o.status))
  const dishes = new Map<string, { name: string; quantity: number; total: number }>()
  for (const order of charged) {
    for (const item of order.items) {
      const line = dishes.get(item.name) ?? { name: item.name, quantity: 0, total: 0 }
      dishes.set(item.name, { name: item.name, quantity: line.quantity + item.quantity, total: money(line.total + item.total) })
    }
  }
  const sum = (key: "subtotal" | "tax" | "serviceCharge" | "total") => money(charged.reduce((s, o) => s + o[key], 0))
  return {
    lines: [...dishes.values()],
    subtotal: sum("subtotal"),
    tax: sum("tax"),
    serviceCharge: sum("serviceCharge"),
    total: sum("total"),
    waiting: charged.filter((o) => o.status !== "SERVED" && o.status !== "COMPLETED").length,
  }
}

type Bill = ReturnType<typeof makeBill>

// Bars for the decorative code at the foot of the bill, the same every time for the same table and minute
function barcodeBars(seed: string) {
  let h = 2166136261
  const bars: number[] = []
  for (let i = 0; bars.length < 46; i++) {
    h = Math.imul(h ^ (seed.charCodeAt(i % seed.length) + i), 16777619) >>> 0
    bars.push(1 + (h % 3))
  }
  return bars
}

async function printBill(restaurantName: string, tableNumber: string, bill: Bill, methodLabel: string) {
  const page = window.open("", "_blank")
  if (!page) return showAlert("Allow pop-ups for this site, then try again.", "Could not open the print page")

  const now = new Date()
  const doc = page.document
  doc.title = `Bill, table ${tableNumber}`
  const style = doc.createElement("style")
  style.textContent = `
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 12px; font-family: "Trebuchet MS", "Segoe UI", sans-serif; font-size: 13px; color: #2b2b2b; }
    .bill { max-width: 320px; margin: 0 auto; padding: 22px 18px 20px; background: #f5f1e8; border: 1px solid #ddd6c6; }
    h1 { margin: 0; text-align: center; font-size: 30px; line-height: 1.05; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; color: #d9a400; word-break: break-word; }
    .info { margin: 20px 0 12px; line-height: 1.55; font-size: 14px; }
    .row { display: flex; justify-content: space-between; gap: 12px; margin: 7px 0; font-size: 14px; }
    .row span:last-child { white-space: nowrap; }
    .muted { color: #555; font-size: 13px; }
    .total { font-size: 15px; font-weight: 700; }
    hr { border: 0; border-top: 1px dashed #555; margin: 10px 0; }
    .thanks { text-align: center; margin: 22px 0 10px; font-weight: 700; font-size: 14px; }
    .code { display: flex; justify-content: center; align-items: stretch; height: 30px; gap: 1px; }
    .code i { display: block; background: #1a1a1a; }
    @media print { body { padding: 0; } .bill { border: 0; } }
  `
  doc.head.append(style)

  const sheet = doc.createElement("div")
  sheet.className = "bill"
  doc.body.append(sheet)

  // Text is added as text, never as HTML, so a dish name cannot change the page
  const row = (left: string, right: string, className = "row") => {
    const el = doc.createElement("div")
    el.className = className
    const a = doc.createElement("span")
    const b = doc.createElement("span")
    a.textContent = left
    b.textContent = right
    el.append(a, b)
    sheet.append(el)
  }
  const line = (tag: string, text: string, className = "") => {
    const el = doc.createElement(tag)
    el.textContent = text
    if (className) el.className = className
    sheet.append(el)
    return el
  }
  const rule = () => sheet.append(doc.createElement("hr"))

  line("h1", restaurantName)

  const info = doc.createElement("div")
  info.className = "info"
  for (const text of [
    `Date: ${now.toLocaleDateString("en-GB")}`,
    `Day: ${now.toLocaleDateString("en-US", { weekday: "long" })}`,
    `Table: ${tableNumber}`,
    `Time: ${now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`,
  ]) {
    const p = doc.createElement("div")
    p.textContent = text
    info.append(p)
  }
  sheet.append(info)

  rule()
  for (const l of bill.lines) row(l.quantity > 1 ? `${l.name} × ${l.quantity}` : l.name, formatCurrency(l.total))
  rule()
  if (bill.tax > 0 || bill.serviceCharge > 0) {
    row("Dishes", formatCurrency(bill.subtotal), "row muted")
    if (bill.tax > 0) row("Tax", formatCurrency(bill.tax), "row muted")
    if (bill.serviceCharge > 0) row("Service charge", formatCurrency(bill.serviceCharge), "row muted")
  }
  row("Total", formatCurrency(bill.total), "row total")
  rule()
  row("Mode of Payment", methodLabel)
  rule()
  line("p", "Thank You!", "thanks")

  const code = doc.createElement("div")
  code.className = "code"
  barcodeBars(`${tableNumber}${now.toISOString().slice(0, 16)}`).forEach((width, i) => {
    const bar = doc.createElement("i")
    bar.style.width = `${width}px`
    bar.style.marginRight = `${i % 2 ? 2 : 1}px`
    code.append(bar)
  })
  sheet.append(code)

  page.focus()
  page.print()
}

/** Shown to the cashier: the bill, how the guest paid, and one button that takes the payment and closes the table. */
export function BillDialog({
  restaurantName,
  tableId,
  tableNumber,
  orders,
  onClose,
  onChanged,
}: {
  restaurantName: string
  tableId: string
  tableNumber: string
  orders: BillOrder[]
  onClose: () => void
  /** Called after the server answers, so the tables are read again */
  onChanged: () => void
}) {
  const bill = makeBill(orders)
  const [method, setMethod] = useState<Method>("CASH")
  const [received, setReceived] = useState("")
  const [reference, setReference] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const receivedAmount = Number(received)
  const change = method === "CASH" && received !== "" ? money(receivedAmount - bill.total) : null
  const short = change !== null && change < 0
  const canPay = bill.total > 0 && bill.waiting === 0 && !short && !isSaving

  const pay = async () => {
    setIsSaving(true)
    const res = await fetch("/api/restaurant/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableId, method, reference }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    forgetTables()
    onChanged()
    setIsSaving(false)
    if (res?.ok) onClose()
    else showAlert(body?.error || "No connection. Please try again.", "Payment not saved")
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border-zinc-100 p-6 sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-zinc-900">Bill for table {tableNumber}</DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">Take the payment here. The table is closed once it is saved.</DialogDescription>
        </DialogHeader>

        {bill.waiting > 0 && (
          <p role="alert" className="rounded-xl bg-amber-100 px-3 py-2 text-xs text-amber-900">
            {bill.waiting} {bill.waiting === 1 ? "order has" : "orders have"} not been served yet. Mark {bill.waiting === 1 ? "it" : "them"} served, or cancel, before taking payment.
          </p>
        )}

        <div className="space-y-1.5 rounded-xl bg-[#ECE9E7] p-3 text-xs text-zinc-900">
          {bill.lines.map((l) => (
            <p key={l.name} className="flex justify-between gap-3">
              <span>{l.quantity} × {l.name}</span>
              <span className="tabular-nums">{formatCurrency(l.total)}</span>
            </p>
          ))}
          <hr className="my-1 border-white" />
          <p className="flex justify-between text-zinc-600"><span>Dishes</span><span className="tabular-nums">{formatCurrency(bill.subtotal)}</span></p>
          {bill.tax > 0 && <p className="flex justify-between text-zinc-600"><span>Tax</span><span className="tabular-nums">{formatCurrency(bill.tax)}</span></p>}
          {bill.serviceCharge > 0 && (
            <p className="flex justify-between text-zinc-600"><span>Service charge</span><span className="tabular-nums">{formatCurrency(bill.serviceCharge)}</span></p>
          )}
          <p className="flex justify-between text-sm font-bold"><span>Total</span><span className="tabular-nums">{formatCurrency(bill.total)}</span></p>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-[11px] text-zinc-600">How did the guest pay?</legend>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={method === m.id}
                onClick={() => setMethod(m.id)}
                className={`rounded-xl py-2 text-xs font-medium ${method === m.id ? "bg-black text-white" : "bg-white text-zinc-700 hover:bg-zinc-100"}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </fieldset>

        {method === "CASH" ? (
          <label className="block space-y-1">
            <span className="text-[11px] text-zinc-600">Cash received (optional, to work out the change)</span>
            <input value={received} onChange={(e) => setReceived(e.target.value)} inputMode="decimal" className={FIELD} />
            {change !== null && (
              <span className={`block text-xs font-semibold ${short ? "text-red-600" : "text-emerald-700"}`}>
                {short ? `${formatCurrency(-change)} still to receive` : `Give back ${formatCurrency(change)}`}
              </span>
            )}
          </label>
        ) : (
          <label className="block space-y-1">
            <span className="text-[11px] text-zinc-600">{method === "UPI" ? "UPI transaction id" : "Card slip or approval number"} (optional)</span>
            <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} className={FIELD} />
          </label>
        )}

        <div className="flex gap-2">
          <button type="button" onClick={() => printBill(restaurantName, tableNumber, bill, METHODS.find((m) => m.id === method)!.label)} className={`${SOFT_TINT}`}>
            <Printer className="h-3.5 w-3.5" /> Print bill
          </button>
          <button type="button" disabled={!canPay} onClick={pay} className={`${BUTTON} flex-1`}>
            {isSaving ? "Saving..." : `Payment received ${formatCurrency(bill.total)}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

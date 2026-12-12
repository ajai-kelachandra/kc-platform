import { formatCurrency } from "@/lib/utils"

export type GuestOrder = {
  id: string
  // Missing until the order numbers SQL has been run
  number?: number | null
  placedAt?: string
  status: string
  total: number
  reason?: string | null
  items: { name: string; quantity: number }[]
}

const STEPS = ["Sent", "Preparing", "Ready", "Served"]
const STATE: Record<string, { step: number; message: string }> = {
  NEW: { step: 0, message: "Sent to the restaurant." },
  ACCEPTED: { step: 0, message: "Accepted. Cooking will start soon." },
  PREPARING: { step: 1, message: "Being prepared." },
  READY: { step: 2, message: "Ready. It is on its way to you." },
  SERVED: { step: 3, message: "Served. Enjoy your meal." },
  COMPLETED: { step: 3, message: "Served. Enjoy your meal." },
}

/** This table's orders, newest first, with how far each one has got. */
export function OrderTracker({ orders }: { orders: GuestOrder[] }) {
  return (
    <section aria-label="Your orders" className="space-y-2">
      <h2 className="px-1 text-xs font-bold text-zinc-900">Your orders</h2>
      {[...orders].reverse().map((order) => {
        const state = STATE[order.status]
        return (
          <article key={order.id} className="space-y-3 rounded-2xl border border-zinc-100 bg-white p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-bold text-zinc-900">{order.number ? `Order ${order.number}` : "Order"}</h3>
              {order.placedAt && (
                <span className="text-[11px] text-zinc-500">
                  {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                </span>
              )}
            </div>

            {state ? (
              <>
                <ol className="grid grid-cols-4 gap-1">
                  {STEPS.map((step, i) => (
                    <li key={step} aria-current={i === state.step ? "step" : undefined} className="space-y-1">
                      <span className={`block h-1.5 rounded-full ${i <= state.step ? "bg-[#111113]" : "bg-zinc-100"}`} />
                      <span className={`block text-[11px] ${i === state.step ? "font-bold text-zinc-900" : "text-zinc-400"}`}>{step}</span>
                    </li>
                  ))}
                </ol>
                <p role="status" className="text-[11px] text-zinc-600">{state.message}</p>
              </>
            ) : (
              <p role="status" className="rounded-xl bg-red-50 px-3 py-2 text-[11px] text-red-700">
                {order.status === "REJECTED" ? "The restaurant could not take this order." : "This order was cancelled."}
                {order.reason && ` ${order.reason}`} You are not charged for it.
              </p>
            )}

            <ul className="space-y-1 border-t border-zinc-100 pt-2 text-[11px] text-zinc-600">
              {order.items.map((item, i) => (
                <li key={i}>{item.quantity} × {item.name}</li>
              ))}
            </ul>
            <p className="flex justify-between text-[11px] font-bold text-zinc-900">
              <span>Total</span>
              <span>{formatCurrency(Number(order.total))}</span>
            </p>
          </article>
        )
      })}
    </section>
  )
}

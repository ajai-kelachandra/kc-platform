import { BellRing, Check, ChefHat, Send, Utensils, X } from "lucide-react"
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

const STEPS = [
  { label: "Sent", icon: Send },
  { label: "Preparing", icon: ChefHat },
  { label: "Ready", icon: BellRing },
  { label: "Served", icon: Utensils },
]
const STATE: Record<string, { step: number; title: string; message: string }> = {
  NEW: { step: 0, title: "Order sent", message: "Sent to the restaurant." },
  ACCEPTED: { step: 0, title: "Order accepted", message: "Cooking will start soon." },
  PREPARING: { step: 1, title: "Being prepared", message: "The kitchen is working on it." },
  READY: { step: 2, title: "Ready", message: "It is on its way to you." },
  SERVED: { step: 3, title: "Served", message: "Enjoy your meal." },
  COMPLETED: { step: 3, title: "Served", message: "Enjoy your meal." },
}

/** This table's orders, newest first, with how far each one has got. */
export function OrderTracker({ orders }: { orders: GuestOrder[] }) {
  return (
    <section aria-label="Your orders" className="space-y-3">
      <h2 className="px-1 text-sm font-extrabold text-zinc-900">Your orders</h2>
      {[...orders].reverse().map((order) => {
        const state = STATE[order.status]
        const Icon = state ? STEPS[state.step].icon : X
        return (
          <article key={order.id} className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-[0_10px_24px_-18px_rgba(0,0,0,0.45)]">
            {/* Where the order is now */}
            <div className={`flex items-center gap-3 p-4 ${state ? "bg-[#EAF2EF] text-zinc-900" : "bg-zinc-100 text-zinc-600"}`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${state ? "bg-[#1E4D3E] text-white" : "bg-zinc-200"}`}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div role="status" className="min-w-0 flex-1">
                <p className="text-base font-bold leading-tight">{state?.title ?? (order.status === "REJECTED" ? "Not accepted" : "Cancelled")}</p>
                <p className={`text-[11px] ${state ? "text-zinc-500" : ""}`}>
                  {state ? state.message : <>{order.reason && `${order.reason}. `}You are not charged for it.</>}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <h3 className={`text-xs font-bold ${state ? "text-[#1E4D3E]" : ""}`}>{order.number ? `Order ${order.number}` : "Order"}</h3>
                {order.placedAt && (
                  <p className={`text-[11px] ${state ? "text-zinc-500" : ""}`}>
                    {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                  </p>
                )}
              </div>
            </div>

            {state && (
              <ol className="grid grid-cols-4 px-2 pt-4">
                {STEPS.map((step, i) => {
                  const done = i <= state.step
                  const StepIcon = i < state.step ? Check : step.icon
                  return (
                    <li key={step.label} aria-current={i === state.step ? "step" : undefined} className="relative flex flex-col items-center gap-1">
                      {/* The line from the step before */}
                      {i > 0 && <span aria-hidden="true" className={`absolute right-[calc(50%+1.25rem)] top-4 h-0.5 w-[calc(100%-2.5rem)] -translate-y-1/2 rounded-full ${done ? "bg-[#1E4D3E]" : "bg-zinc-100"}`} />}
                      <span className={`relative flex h-8 w-8 items-center justify-center rounded-full ${done ? "bg-[#1E4D3E] text-white" : "bg-zinc-100 text-zinc-400"} ${i === state.step ? "ring-4 ring-[#1E4D3E]/25" : ""}`}>
                        <StepIcon aria-hidden="true" className="h-3.5 w-3.5" />
                      </span>
                      <span className={`text-[11px] ${i === state.step ? "font-bold text-zinc-900" : "text-zinc-500"}`}>{step.label}</span>
                    </li>
                  )
                })}
              </ol>
            )}

            <div className="p-4">
              <ul className="space-y-2">
                {order.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-zinc-700">
                    <span className="flex h-5 min-w-7 shrink-0 items-center justify-center rounded-md bg-zinc-100 px-1 text-[11px] font-bold tabular-nums text-zinc-900">{item.quantity}×</span>
                    <span className="min-w-0 pt-0.5">{item.name}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-baseline justify-between border-t border-dashed border-zinc-200 pt-3 text-zinc-900">
                <span className="text-xs">Total</span>
                <span className={`text-base font-bold tabular-nums ${state ? "" : "text-zinc-400 line-through"}`}>{formatCurrency(Number(order.total))}</span>
              </p>
            </div>
          </article>
        )
      })}
    </section>
  )
}

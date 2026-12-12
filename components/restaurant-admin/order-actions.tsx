"use client"

import { showPrompt } from "@/components/ui/app-dialogs"
import { orderActions } from "@/lib/order-status"

/** The buttons for moving an order on, or for rejecting or cancelling it. */
export function OrderActions({ status, manualAccept, busy, onChange }: {
  status: string
  manualAccept: boolean
  busy: boolean
  onChange: (status: string, reason?: string) => void
}) {
  const { next, stop } = orderActions(status, manualAccept)

  const askReason = async () => {
    if (!stop) return
    const reason = await showPrompt(`${stop.label} this order? You can tell the guest why.`)
    if (reason !== null) onChange(stop.status, reason)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {next && (
        <button disabled={busy} onClick={() => onChange(next.status)} className="rounded-lg bg-black px-3 py-1.5 text-[11px] font-medium text-white hover:bg-zinc-800 disabled:opacity-50">
          {next.label}
        </button>
      )}
      {stop && (
        <button disabled={busy} onClick={askReason} className="rounded-lg px-3 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
          {stop.label}
        </button>
      )}
    </div>
  )
}

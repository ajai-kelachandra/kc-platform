"use client"

import { useState } from "react"
import { runAction, usePlatformData } from "@/lib/platform-client"
import { formatCurrency, formatDate } from "@/lib/utils"
import { SubscriptionPlan } from "@/types/platform"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type PlanRestaurant = {
  id: string
  name: string
  registration_status: string
  subscription_status: string
  plan_name: string
  subscription_id?: string
  period_end?: string
}

const BUTTON =
  "mt-1 rounded-full border border-[#18181B]/30 bg-[#F4F4F5] px-2.5 py-1 text-[10px] font-semibold text-[#18181B] hover:bg-[#E4E4E7] whitespace-nowrap disabled:opacity-60"

/** A restaurant's journey: no plan → 14-day free trial → paid plan */
export function PlanCell({ restaurant, onChanged }: { restaurant: PlanRestaurant; onChanged: () => Promise<void> }) {
  const [choosing, setChoosing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const status = restaurant.subscription_status

  if (status === "NONE") {
    if (restaurant.registration_status !== "APPROVED") {
      return <span className="text-xs text-zinc-400 whitespace-nowrap">Trial starts on approval</span>
    }
    const startTrial = async () => {
      setIsSaving(true)
      if (await runAction("subscription.startTrial", { restaurant_id: restaurant.id })) await onChanged()
      setIsSaving(false)
    }
    return (
      <button onClick={startTrial} disabled={isSaving} className={BUTTON}>
        {isSaving ? "Starting..." : "Start 14-day trial"}
      </button>
    )
  }

  if (status === "TRIAL") {
    const end = restaurant.period_end ? new Date(restaurant.period_end).getTime() : 0
    const daysLeft = Math.ceil((end - Date.now()) / 86400000)
    return (
      <>
        <p className="text-xs font-semibold text-zinc-800">Free trial</p>
        <p className={`text-[11px] mt-0.5 whitespace-nowrap ${daysLeft > 0 ? "text-zinc-400" : "font-semibold text-red-600"}`}>
          {daysLeft > 0 ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left` : "Trial ended"}
        </p>
        <button onClick={() => setChoosing(true)} className={BUTTON}>
          Start plan
        </button>
        {choosing && <StartPlanDialog restaurant={restaurant} onClose={() => setChoosing(false)} onChanged={onChanged} />}
      </>
    )
  }

  return (
    <>
      <p className="text-xs font-semibold text-zinc-800">{restaurant.plan_name}</p>
      <p className="text-[11px] text-zinc-400 mt-0.5 whitespace-nowrap">
        {status === "ACTIVE" && restaurant.period_end
          ? `Renews ${formatDate(restaurant.period_end)}`
          : status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ")}
      </p>
    </>
  )
}

function StartPlanDialog({
  restaurant,
  onClose,
  onChanged,
}: {
  restaurant: PlanRestaurant
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const { data, loading, error } = usePlatformData<SubscriptionPlan[]>("plans", [])
  const plans = data.filter((p) => p.is_active)
  const [planId, setPlanId] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const selected = planId || plans[0]?.id || ""

  const save = async () => {
    setIsSaving(true)
    if (await runAction("subscription.start", { id: restaurant.subscription_id, plan_id: selected })) {
      await onChanged()
      onClose()
    }
    setIsSaving(false)
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md rounded-3xl p-6 border-zinc-100">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-zinc-900">Start paid plan: {restaurant.name}</DialogTitle>
          <DialogDescription className="text-xs text-zinc-500 mt-1">
            Ends the free trial and starts monthly billing from today. No payment is collected by the app.
          </DialogDescription>
        </DialogHeader>

        <label className="block space-y-1 py-1">
          <span className="text-[11px] font-semibold text-zinc-700">Plan</span>
          <select
            value={selected}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full h-9 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 px-3 text-xs"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}: {formatCurrency(p.monthly_price)}/month
              </option>
            ))}
          </select>
        </label>
        {error && <p role="alert" className="text-[11px] text-red-600">{error}</p>}
        {!loading && !error && plans.length === 0 && (
          <p className="text-[11px] text-zinc-500">There are no active plans. Create one under Subscription Plans.</p>
        )}

        <DialogFooter className="gap-2 pt-2">
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={isSaving || !selected}
            className="rounded-xl bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3F3F46] disabled:opacity-60"
          >
            {isSaving ? "Starting..." : "Start plan"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

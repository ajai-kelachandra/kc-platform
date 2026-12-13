"use client"

import { useCallback, useEffect, useState } from "react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { BUTTON, FIELD, PANEL, PanelTitle } from "@/components/restaurant-admin/ui"
import { showAlert } from "@/components/ui/app-dialogs"
import { useRestaurant } from "@/components/restaurant-admin/layout/shell"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatCurrency } from "@/lib/utils"

type Limits = { maxBranches: number; maxStaff: number; maxTables: number }
type Plan = Limits & { id: string; name: string; description: string | null; price: number }
type Data = {
  current: (Limits & { status: string; planId: string; planName: string; amount: number; periodEnd: string }) | null
  plans: Plan[]
  usage: { branches: number; staff: number; tables: number }
  pendingRequest: { subject: string; createdAt: string } | null
}

const date = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })

export default function RestaurantSubscriptionPage() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Plan | null>(null)
  const [note, setNote] = useState("")
  const [isSending, setIsSending] = useState(false)

  const load = useCallback(() => {
    return fetch("/api/restaurant/subscription", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setData(body.data)
        setError(null)
      })
      .catch((err: Error) => setError(err.message || "Your plan could not be loaded."))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const sendRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chosen) return
    setIsSending(true)
    const res = await fetch("/api/restaurant/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: chosen.id, note }),
    }).catch(() => null)
    const body = await res?.json().catch(() => null)
    await load()
    setIsSending(false)
    if (res?.ok) {
      setChosen(null)
      setNote("")
      showAlert("Your request has been sent. Your plan stays the same until it is approved.", "Request sent")
    } else {
      showAlert(body?.error || "The request could not be sent.", "Not sent")
    }
  }

  const access = useRestaurant()?.subscription
  const current = data?.current
  const isTrial = current?.status === "TRIAL"
  const usage = data
    ? [
        { label: "Branches", used: data.usage.branches, limit: current?.maxBranches },
        { label: "Staff accounts", used: data.usage.staff, limit: current?.maxStaff },
        { label: "Tables and QR codes", used: data.usage.tables, limit: current?.maxTables },
      ]
    : []

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Subscription" subtitle="Your plan, what you use and how to change it." />

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {data && (
        <>
          {access?.state === "LOCKED" && (
            <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
              Your plan has ended, so guests cannot order right now. Ask for a plan below, or contact support to renew. Ordering resumes as soon as the renewal is recorded.
            </p>
          )}
          {data.pendingRequest && (
            <p className="rounded-xl bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
              {data.pendingRequest.subject}, sent on {date(data.pendingRequest.createdAt)}. Waiting for approval.
            </p>
          )}

          <div className="grid items-start gap-3 md:grid-cols-2">
            <section className="space-y-3 rounded-2xl bg-black p-4 text-white">
              <span className="rounded-md bg-white/20 px-2 py-1 text-[11px] capitalize">
                {current ? current.status.replace(/_/g, " ").toLowerCase() : "No plan yet"}
              </span>
              <h2 className="text-base">{!current ? "No plan yet" : isTrial ? "14-day free trial" : current.planName}</h2>
              {current && !isTrial && (
                <p className="text-2xl">
                  {formatCurrency(Number(current.amount))} <span className="text-xs text-white/70">a month</span>
                </p>
              )}
              <p className="text-[11px] text-white/70">
                {current ? `${isTrial ? "Trial ends" : "Current period ends"} ${date(current.periodEnd)}` : "Choose a plan below."}
              </p>
            </section>

            <section className={PANEL}>
              <PanelTitle title="Usage" hint="What you have used of your plan" />
              <ul className="space-y-3">
                {usage.map((u) => (
                  <li key={u.label} className="space-y-1">
                    <div className="flex justify-between text-xs text-zinc-900">
                      <span>{u.label}</span>
                      <span className="tabular-nums">{u.limit ? `${u.used} of ${u.limit}` : u.used}</span>
                    </div>
                    {!!u.limit && (
                      <div className="h-1.5 overflow-hidden rounded-full bg-white">
                        <div className="h-full rounded-full bg-zinc-800" style={{ width: `${Math.min(100, (u.used / u.limit) * 100)}%` }} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section>
            <PanelTitle title="Plans" hint="Ask for a change. No payment is taken here." />
            {data.plans.length === 0 && <p className={`${PANEL} text-xs text-zinc-500`}>No plans are available yet.</p>}
            <div className="grid gap-3 md:grid-cols-3">
              {data.plans.map((plan) => {
                const isCurrent = !isTrial && current?.planId === plan.id
                return (
                  <article key={plan.id} className={`${PANEL} flex flex-col gap-3`}>
                    <div>
                      <h3 className="text-sm text-zinc-900">{plan.name}</h3>
                      <p className="text-[11px] text-zinc-500">{plan.description}</p>
                    </div>
                    <p className="text-2xl text-zinc-900">
                      {formatCurrency(Number(plan.price))} <span className="text-xs text-zinc-500">a month</span>
                    </p>
                    <p className="text-[11px] text-zinc-600">
                      Branches: {plan.maxBranches}. Staff: {plan.maxStaff}. Tables: {plan.maxTables}.
                    </p>
                    <button
                      disabled={isCurrent || !!data.pendingRequest}
                      onClick={() => setChosen(plan)}
                      className={`${BUTTON} mt-auto`}
                    >
                      {isCurrent ? "Your plan" : "Request this plan"}
                    </button>
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}

      <Dialog open={chosen !== null} onOpenChange={() => setChosen(null)}>
        <DialogContent className="sm:max-w-sm rounded-xl p-6 border-zinc-100">
          <form onSubmit={sendRequest} className="space-y-3">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-zinc-900">Request the {chosen?.name} plan</DialogTitle>
              <DialogDescription className="text-xs text-zinc-500">
                This sends a request. Your plan stays the same until it is approved.
              </DialogDescription>
            </DialogHeader>
            <label className="block space-y-1">
              <span className="text-[11px] text-zinc-600">Note (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={FIELD} />
            </label>
            <button type="submit" disabled={isSending} className={BUTTON}>
              {isSending ? "Sending..." : "Send request"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

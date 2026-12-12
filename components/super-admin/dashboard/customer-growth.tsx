"use client"

export function CustomerGrowth({ plans }: { plans: { name: string; value: number; color: string }[] }) {
  const total = plans.reduce((sum, p) => sum + p.value, 0)

  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-zinc-900 tracking-tight leading-none">Plan Distribution</h3>
        <p className="text-[11px] font-medium text-zinc-400 mt-1">Active and trial subscriptions</p>
      </div>

      <div className="space-y-3 py-1">
        {total === 0 && <p className="text-[11px] text-zinc-400">No subscriptions yet.</p>}
        {plans.map((plan) => (
          <div key={plan.name} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-zinc-700">{plan.name}</span>
              <span className="font-bold text-zinc-900">{plan.value}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${(plan.value / total) * 100}%`, backgroundColor: plan.color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

import { Restaurant, Subscription } from "@/types/platform"

const COLORS = ["#18181B", "#71717A", "#D4D4D8", "#A1A1AA", "#94A3B8"]

/** The last `count` calendar months, oldest first */
export function monthlyActivity(restaurants: Restaurant[], subscriptions: Subscription[], count = 6) {
  const now = new Date()
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1)
    const inMonth = (value?: string) => {
      if (!value) return false
      const date = new Date(value)
      return date.getFullYear() === start.getFullYear() && date.getMonth() === start.getMonth()
    }
    return {
      month: start.toLocaleDateString("en-US", { month: "short" }),
      registrations: restaurants.filter((r) => inMonth(r.created_at)).length,
      // Plans that are active today, counted from the month their paid period began.
      // Plans cancelled earlier are not included, as no billing history is stored yet.
      mrr: monthlyRecurringRevenue(
        subscriptions.filter(
          (s) => new Date(s.current_period_start) < new Date(start.getFullYear(), start.getMonth() + 1, 1)
        )
      ),
    }
  })
}

export function planDistribution(subscriptions: Subscription[]) {
  const counts = new Map<string, number>()
  for (const s of subscriptions.filter((s) => s.status === "ACTIVE" || s.status === "TRIAL")) {
    counts.set(s.plan_name, (counts.get(s.plan_name) ?? 0) + 1)
  }
  return Array.from(counts, ([name, value], i) => ({ name, value, color: COLORS[i % COLORS.length] }))
}

export function monthlyRecurringRevenue(subscriptions: Subscription[]) {
  return subscriptions.filter((s) => s.status === "ACTIVE").reduce((sum, s) => sum + s.monthly_amount, 0)
}

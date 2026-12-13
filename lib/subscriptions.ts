import type { createClient } from "@/lib/supabase/server"

type Db = Awaited<ReturnType<typeof createClient>>

export const TRIAL_DAYS = 14

/**
 * What the database says about a restaurant's access (see 20261221_subscription_enforcement.sql).
 * OK and WARN work normally, GRACE still works after the period ended, LOCKED stops guest orders.
 */
export type SubscriptionAccess = {
  state: "OK" | "WARN" | "GRACE" | "LOCKED"
  status: string | null
  endsAt: string | null
  lockAt: string | null
  daysLeft: number | null
}

/** A subscription whose paid period has ended but whose status has not been changed yet. */
export function isLapsed(sub: { status: string; current_period_end: string }) {
  return ["TRIAL", "ACTIVE", "RENEWAL_DUE", "PAYMENT_PENDING"].includes(sub.status) && new Date(sub.current_period_end) < new Date()
}

/**
 * Starts a restaurant's 14-day free trial. Returns null if it already has a subscription.
 * The record is held against the cheapest active plan until a paid plan is chosen.
 */
export async function startSubscription(db: Db, restaurantId: string) {
  const existing = await db.from("subscriptions").select("id").eq("restaurant_id", restaurantId).limit(1)
  if (existing.error) throw new Error(existing.error.message)
  if (existing.data.length) return null

  const plan = await db
    .from("subscription_plans")
    .select("*")
    .eq("is_active", true)
    .order("monthly_price")
    .limit(1)
    .maybeSingle()
  if (plan.error) throw new Error(plan.error.message)
  if (!plan.data) throw new Error("No active subscription plan was found")

  const start = new Date()
  const end = new Date(start)
  end.setDate(end.getDate() + TRIAL_DAYS)

  const { data, error } = await db
    .from("subscriptions")
    .insert({
      restaurant_id: restaurantId,
      plan_id: plan.data.id,
      status: "TRIAL",
      monthly_amount: plan.data.monthly_price,
      currency: plan.data.currency,
      started_at: start.toISOString(),
      current_period_start: start.toISOString(),
      current_period_end: end.toISOString(),
      next_renewal_at: end.toISOString(),
    })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as Record<string, unknown> & { id: string }
}

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  const { admin, response } = await requireSuperAdmin("platform.dashboard.view")
  if (!admin) return response

  const supabase = await createClient()

  // The four reads do not depend on each other, so they run together
  const [restaurantsResult, subscriptionsResult, paymentsResult, logsResult] = await Promise.all([
    supabase.from("restaurants").select("id, registration_status, operational_status, created_at"),
    supabase.from("subscriptions").select("id, status, monthly_amount"),
    supabase.from("subscription_payments").select("id, amount, status, paid_at"),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, reason, created_at, actor_user_id")
      .order("created_at", { ascending: false })
      .limit(8),
  ])

  // 1. Restaurant counts
  const { data: restaurants, error: restErr } = restaurantsResult

  if (restErr) {
    return NextResponse.json({ error: restErr.message }, { status: 500 })
  }

  const allRestaurants = restaurants || []
  const totalRestaurants = allRestaurants.length
  const activeRestaurants = allRestaurants.filter(
    (r) => r.operational_status === "ACTIVE" && r.registration_status === "APPROVED"
  ).length
  const pendingApprovals = allRestaurants.filter(
    (r) => r.registration_status === "PENDING"
  ).length
  const suspendedRestaurants = allRestaurants.filter(
    (r) => r.operational_status === "SUSPENDED"
  ).length

  // 2. Active Subscriptions & MRR
  const { data: subscriptions } = subscriptionsResult

  const allSubs = subscriptions || []
  const activeSubscriptions = allSubs.filter((s) => s.status === "ACTIVE").length
  const monthlyRecurringRevenue = allSubs
    .filter((s) => s.status === "ACTIVE")
    .reduce((sum, s) => sum + Number(s.monthly_amount || 0), 0)

  // 3. Payment metrics
  const { data: payments } = paymentsResult

  const allPayments = payments || []
  const totalCollections = allPayments
    .filter((p) => p.status === "SUCCESS")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const failedPayments = allPayments.filter((p) => p.status === "FAILED").length

  // 4. Recent audit logs / activities
  const { data: recentLogs } = logsResult

  return NextResponse.json({
    metrics: {
      totalRestaurants,
      activeRestaurants,
      pendingApprovals,
      suspendedRestaurants,
      activeSubscriptions,
      monthlyRecurringRevenue,
      totalCollections,
      failedPayments,
    },
    recentActivities: recentLogs || [],
  })
}

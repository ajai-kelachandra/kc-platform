import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  const { admin, response } = await requireSuperAdmin("platform.dashboard.view")
  if (!admin) return response

  const supabase = await createClient()

  // 1. Restaurant counts
  const { data: restaurants, error: restErr } = await supabase
    .from("restaurants")
    .select("id, registration_status, operational_status, created_at")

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
  const { data: subscriptions } = await supabase
    .from("subscriptions")
    .select("id, status, monthly_amount")

  const allSubs = subscriptions || []
  const activeSubscriptions = allSubs.filter((s) => s.status === "ACTIVE").length
  const monthlyRecurringRevenue = allSubs
    .filter((s) => s.status === "ACTIVE")
    .reduce((sum, s) => sum + Number(s.monthly_amount || 0), 0)

  // 3. Payment metrics
  const { data: payments } = await supabase
    .from("subscription_payments")
    .select("id, amount, status, paid_at")

  const allPayments = payments || []
  const totalCollections = allPayments
    .filter((p) => p.status === "SUCCESS")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const failedPayments = allPayments.filter((p) => p.status === "FAILED").length

  // 4. Recent audit logs / activities
  const { data: recentLogs } = await supabase
    .from("audit_logs")
    .select("id, action, entity_type, entity_id, reason, created_at, actor_user_id")
    .order("created_at", { ascending: false })
    .limit(8)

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

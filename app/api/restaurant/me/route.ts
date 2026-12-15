import { NextResponse } from "next/server"
import { requireRestaurant, loadAllowedPages } from "@/lib/auth/restaurant"
import type { SubscriptionAccess } from "@/lib/subscriptions"

export async function GET() {
  const { context, db, response } = await requireRestaurant()
  if (!context) return response

  // Null until the enforcement SQL has been run, which means nothing is locked
  const access = await db.rpc("restaurant_subscription_access", { p_restaurant: context.restaurant.id })
  const subscription = (access.error ? null : access.data) as SubscriptionAccess | null

  const pages = await loadAllowedPages(db, context.restaurant.id, context.role)
  return NextResponse.json({ data: { ...context, subscription, pages } })
}

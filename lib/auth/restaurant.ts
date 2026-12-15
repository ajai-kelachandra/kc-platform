import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import type { SubscriptionAccess } from "@/lib/subscriptions"
import { effectivePages } from "@/lib/auth/pages"

export const MENU_MANAGERS = ["OWNER", "ADMIN", "MANAGER"]

export type RestaurantContext = {
  userId: string
  email: string
  role: string
  restaurant: { id: string; name: string; address: string }
  /** Only filled in by /api/restaurant/me */
  pages?: string[]
  subscription?: SubscriptionAccess | null
}

/**
 * Finds the signed-in user's restaurant from their membership. The browser never
 * chooses the restaurant, so one restaurant cannot reach another's data.
 */
export async function resolveRestaurant(
  db: SupabaseClient,
  userId: string
): Promise<{ restaurant: RestaurantContext["restaurant"]; role: string } | { error: string }> {
  const { data, error } = await db
    .from("restaurant_memberships")
    .select("role, restaurants(id, name, business_address, registration_status, operational_status)")
    .eq("user_id", userId)
    .eq("status", "ACTIVE")
    .order("created_at")

  if (error) return { error: `Could not check restaurant access: ${error.message}` }

  const memberships = (data ?? []) as unknown as Array<{ role: string; restaurants: Record<string, string> | null }>
  if (!memberships.length) return { error: "This account is not linked to a restaurant." }

  const usable = memberships.find(
    (m) => m.restaurants?.registration_status === "APPROVED" && m.restaurants.operational_status === "ACTIVE"
  )
  if (!usable?.restaurants) return { error: "Your restaurant is not active. Please contact support." }

  const r = usable.restaurants
  return { role: usable.role, restaurant: { id: r.id, name: r.name, address: r.business_address } }
}

/** The pages this role may open in this restaurant. Falls back to the defaults if nothing is saved. */
export async function loadAllowedPages(db: SupabaseClient, restaurantId: string, role: string): Promise<string[]> {
  if (role === "OWNER") return effectivePages(role)
  const { data } = await db
    .from("restaurant_role_pages")
    .select("pages")
    .eq("restaurant_id", restaurantId)
    .eq("role", role)
    .maybeSingle()
  return effectivePages(role, (data as { pages: string[] } | null)?.pages)
}

export async function requireRestaurant(allowedRoles?: string[]) {
  const deny = (error: string, status: number) => ({
    context: null,
    db: null,
    response: NextResponse.json({ error }, { status }),
  })

  const db = await createClient()
  // getClaims checks the token locally instead of calling the Auth server
  const { data: claimsData } = await db.auth.getClaims()
  const claims = claimsData?.claims
  if (!claims?.sub) return deny("Please sign in.", 401)

  const found = await resolveRestaurant(db, claims.sub)
  if ("error" in found) return deny(found.error, 403)
  if (allowedRoles && !allowedRoles.includes(found.role)) return deny("Your role cannot do this.", 403)

  const context: RestaurantContext = { userId: claims.sub, email: claims.email ?? "", ...found }
  return { context, db, response: null }
}

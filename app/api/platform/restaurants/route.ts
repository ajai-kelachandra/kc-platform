import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"

export async function GET(request: Request) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.view")
  if (!admin) return response

  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status")
  const search = searchParams.get("search")

  const supabase = await createClient()

  let query = supabase
    .from("restaurants")
    .select(`
      *,
      restaurant_branches (id, name, is_active, tables_count),
      subscriptions (id, plan_id, status, monthly_amount, subscription_plans (name))
    `)
    .order("created_at", { ascending: false })

  if (status && status !== "all") {
    if (status === "PENDING") {
      query = query.eq("registration_status", "PENDING")
    } else if (status === "ACTIVE") {
      query = query.eq("operational_status", "ACTIVE").eq("registration_status", "APPROVED")
    } else if (status === "SUSPENDED") {
      query = query.eq("operational_status", "SUSPENDED")
    }
  }

  if (search) {
    query = query.or(`name.ilike.%${search}%,owner_name.ilike.%${search}%,email.ilike.%${search}%`)
  }

  const { data: restaurants, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ restaurants: restaurants || [] })
}

export async function POST(request: Request) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.approve")
  if (!admin) return response

  try {
    const body = await request.json()
    const {
      name,
      slug,
      owner_name,
      email,
      phone,
      business_address,
      gst_number,
      fssai_license,
    } = body

    if (!name || !owner_name || !email || !phone || !business_address) {
      return NextResponse.json(
        { error: "Missing required restaurant registration fields" },
        { status: 400 }
      )
    }

    const restaurantSlug =
      slug ||
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") + `-${Date.now().toString(36)}`

    const supabase = await createClient()

    const { data: newRestaurant, error: insertError } = await supabase
      .from("restaurants")
      .insert({
        name,
        slug: restaurantSlug,
        owner_name,
        email,
        phone,
        business_address,
        gst_number: gst_number || null,
        fssai_license: fssai_license || null,
        registration_status: "PENDING",
        operational_status: "ACTIVE",
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    await logPlatformAudit({
      actorUserId: admin.userId,
      restaurantId: newRestaurant.id,
      action: "RESTAURANT_CREATED",
      entityType: "RESTAURANT",
      entityId: newRestaurant.id,
      newState: newRestaurant,
      reason: "Direct creation by platform administrator",
    })

    return NextResponse.json({ restaurant: newRestaurant }, { status: 201 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

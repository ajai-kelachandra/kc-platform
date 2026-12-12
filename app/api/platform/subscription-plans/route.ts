import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"

export async function GET() {
  const { admin, response } = await requireSuperAdmin("platform.subscriptions.view")
  if (!admin) return response

  const supabase = await createClient()

  const { data: plans, error } = await supabase
    .from("subscription_plans")
    .select("*")
    .order("monthly_price", { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ plans: plans || [] })
}

export async function POST(request: Request) {
  const { admin, response } = await requireSuperAdmin("platform.subscriptions.manage")
  if (!admin) return response

  try {
    const body = await request.json()
    const {
      name,
      description,
      monthly_price,
      currency = "INR",
      max_branches = 1,
      max_staff = 5,
      max_tables = 15,
      features = [],
      trial_days = 14,
      is_active = true,
    } = body

    if (!name || monthly_price === undefined) {
      return NextResponse.json(
        { error: "Plan name and monthly price are required" },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    const { data: newPlan, error: insertError } = await supabase
      .from("subscription_plans")
      .insert({
        name,
        description: description || null,
        monthly_price,
        currency,
        max_branches,
        max_staff,
        max_tables,
        features: Array.isArray(features) ? features : [],
        trial_days,
        is_active,
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    await logPlatformAudit({
      actorUserId: admin.userId,
      action: "PLAN_CREATED",
      entityType: "PLAN",
      entityId: newPlan.id,
      newState: newPlan,
      reason: `Plan '${name}' created by platform administrator`,
    })

    return NextResponse.json({ plan: newPlan }, { status: 201 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

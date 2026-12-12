import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { admin, response } = await requireSuperAdmin("platform.subscriptions.view")
    if (!admin) return response

    const { id } = await context.params
    const supabase = await createClient()

    const { data: subscription, error } = await supabase
      .from("subscriptions")
      .select(`
        *,
        restaurant:restaurants(id, name, email, owner_name),
        plan:subscription_plans(id, name, monthly_price, currency)
      `)
      .eq("id", id)
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 404 })
    }

    return NextResponse.json({ subscription })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { admin, response } = await requireSuperAdmin("platform.subscriptions.manage")
    if (!admin) return response

    const { id } = await context.params
    const body = await request.json()
    const { status, plan_id, monthly_amount, reason } = body

    const supabase = await createClient()

    const { data: prevSub } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("id", id)
      .single()

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if (status) updateData.status = status
    if (plan_id) updateData.plan_id = plan_id
    if (monthly_amount) updateData.monthly_amount = monthly_amount

    const { data: updated, error } = await supabase
      .from("subscriptions")
      .update(updateData)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    await logPlatformAudit({
      actorUserId: admin.userId,
      restaurantId: updated.restaurant_id,
      action: "SUBSCRIPTION_UPDATED",
      entityType: "SUBSCRIPTION",
      entityId: id,
      previousState: prevSub,
      newState: updated,
      reason: reason || "Administrative subscription adjustment",
    })

    return NextResponse.json({ success: true, subscription: updated })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

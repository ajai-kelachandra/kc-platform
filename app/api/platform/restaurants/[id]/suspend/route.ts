import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.suspend")
  if (!admin) return response

  const { id } = await params
  let reason = "Suspended by platform administrator."
  try {
    const body = await request.json()
    if (body.reason) reason = body.reason
  } catch {
    // optional body
  }

  const supabase = await createClient()

  const { data: previous, error: fetchError } = await supabase
    .from("restaurants")
    .select("*")
    .eq("id", id)
    .single()

  if (fetchError || !previous) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 })
  }

  const now = new Date().toISOString()
  const { data: updated, error: updateError } = await supabase
    .from("restaurants")
    .update({
      operational_status: "SUSPENDED",
      suspension_reason: reason,
      suspended_at: now,
    })
    .eq("id", id)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  await logPlatformAudit({
    actorUserId: admin.userId,
    restaurantId: id,
    action: "RESTAURANT_SUSPENDED",
    entityType: "RESTAURANT",
    entityId: id,
    previousState: previous,
    newState: updated,
    reason,
  })

  return NextResponse.json({ restaurant: updated })
}

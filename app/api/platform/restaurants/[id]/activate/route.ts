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
  const supabase = await createClient()

  const { data: previous, error: fetchError } = await supabase
    .from("restaurants")
    .select("*")
    .eq("id", id)
    .single()

  if (fetchError || !previous) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 })
  }

  const { data: updated, error: updateError } = await supabase
    .from("restaurants")
    .update({
      operational_status: "ACTIVE",
      suspension_reason: null,
      suspended_at: null,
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
    action: "RESTAURANT_ACTIVATED",
    entityType: "RESTAURANT",
    entityId: id,
    previousState: previous,
    newState: updated,
    reason: "Reactivated by platform administrator",
  })

  return NextResponse.json({ restaurant: updated })
}

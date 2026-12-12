import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"
import { startSubscription } from "@/lib/subscriptions"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.approve")
  if (!admin) return response

  const { id } = await params
  const supabase = await createClient()

  // Fetch previous state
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
      registration_status: "APPROVED",
      operational_status: "ACTIVE",
      approved_at: now,
      rejection_reason: null,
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
    action: "RESTAURANT_APPROVED",
    entityType: "RESTAURANT",
    entityId: id,
    previousState: previous,
    newState: updated,
    reason: "Approved by platform administrator",
  })

  try {
    const trial = await startSubscription(supabase, id)
    if (trial) {
      await logPlatformAudit({
        actorUserId: admin.userId,
        restaurantId: id,
        action: "SUBSCRIPTION_TRIAL_STARTED",
        entityType: "SUBSCRIPTION",
        entityId: trial.id,
        newState: trial,
        reason: "Started automatically on approval",
      })
    }
  } catch (err) {
    console.error("Approved, but the trial could not be started:", err)
  }

  return NextResponse.json({ restaurant: updated })
}

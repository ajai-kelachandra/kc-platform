import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"
import { createAdminClient } from "@/lib/supabase/admin"

const ROLES = ["OWNER", "ADMIN"]

export async function GET() {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const { data, error } = await db.rpc("restaurant_team", { p_restaurant: context.restaurant.id })
  if (error || !data) {
    console.error("restaurant_team failed:", error?.message)
    return NextResponse.json({ error: "Your team could not be loaded." }, { status: 500 })
  }
  return NextResponse.json({ data })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  // The database functions check that the target belongs to a restaurant the user manages
  const body = (await request.json().catch(() => null)) ?? {}
  const restaurantId = context.restaurant.id
  const fail = (message: string) => NextResponse.json({ error: message }, { status: 400 })

  if (body.action === "addStaff") {
    const email = String(body.email ?? "").trim().toLowerCase()
    const password = String(body.password ?? "")
    if (password.length < 8 || password.length > 72) return fail("The password must be 8 to 72 characters.")
    const admin = createAdminClient()
    if (!admin) return fail("Adding staff is not set up yet. Add SUPABASE_SERVICE_ROLE_KEY on the server and restart.")

    // Checks the caller's permission, the role and the plan's staff limit
    const invited = await db.rpc("restaurant_invite_staff", { p_restaurant: restaurantId, p_email: email, p_role: body.role })
    if (invited.error) {
      if (invited.error.code !== "P0001") console.error("restaurant_invite_staff failed:", invited.error.message)
      return fail(invited.error.code === "P0001" ? invited.error.message : "The person could not be added.")
    }

    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (created.error) {
      // An existing account keeps its own password and joins at its next sign in
      if (created.error.code === "email_exists") return NextResponse.json({ ok: true, existing: true })
      console.error("createUser failed:", created.error.message)
      await admin.from("restaurant_invites").delete().eq("restaurant_id", restaurantId).eq("email", email)
      return fail(created.error.message)
    }

    const joined = await admin
      .from("restaurant_memberships")
      .insert({ restaurant_id: restaurantId, user_id: created.data.user.id, role: body.role, status: "ACTIVE" })
    // If this fails the invite stays, and they still join at their first sign in
    if (joined.error) console.error("membership insert failed:", joined.error.message)
    else await admin.from("restaurant_invites").delete().eq("restaurant_id", restaurantId).eq("email", email)
    return NextResponse.json({ ok: true, existing: false })
  }

  const { error } =
    body.action === "cancelInvite"
        ? await db.rpc("restaurant_cancel_invite", { p_invite: body.id })
        : await db.rpc("restaurant_change_staff", { p_member: body.id, p_action: body.action, p_role: body.role ?? null })

  if (error) {
    // P0001 is a message written for the user; anything else stays in the server log
    if (error.code !== "P0001") console.error("staff change failed:", error.message)
    return NextResponse.json({ error: error.code === "P0001" ? error.message : "The change could not be saved." }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}

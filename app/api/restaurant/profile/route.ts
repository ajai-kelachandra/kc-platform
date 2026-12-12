import { NextResponse } from "next/server"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

export async function GET() {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response

  const { data, error } = await db.rpc("restaurant_profile", { p_restaurant: context.restaurant.id })
  if (error || !data) {
    console.error("restaurant_profile failed:", error?.message)
    return NextResponse.json({ error: "The restaurant details could not be loaded." }, { status: 500 })
  }
  return NextResponse.json({ data })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(["OWNER", "ADMIN"])
  if (!context) return response

  // The database functions check that the branch belongs to a restaurant the user manages
  const body = (await request.json().catch(() => null)) ?? {}
  const restaurantId = context.restaurant.id
  const { error } =
    body.action === "saveProfile"
      ? await db.rpc("restaurant_save_profile", { p_restaurant: restaurantId, p: body.profile })
      : body.action === "saveBranch"
        ? await db.rpc("restaurant_save_branch", { p_restaurant: restaurantId, p_branch: body.id ?? null, p: body.branch })
        : body.action === "saveHours"
          ? await db.rpc("restaurant_save_hours", { p_branch: body.id, p_hours: body.hours })
          : { error: { code: "P0001", message: "Unknown action" } }

  if (error) {
    // P0001 is a message written for the user; anything else stays in the server log
    if (error.code !== "P0001") console.error("profile change failed:", error.message)
    return NextResponse.json({ error: error.code === "P0001" ? error.message : "The change could not be saved." }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}

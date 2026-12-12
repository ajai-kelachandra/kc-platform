import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"

const ROLES = ["OWNER", "ADMIN"]

export async function GET() {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const { data, error } = await db.rpc("restaurant_subscription", { p_restaurant: context.restaurant.id })
  if (error || !data) {
    console.error("restaurant_subscription failed:", error?.message)
    return NextResponse.json({ error: "Your plan could not be loaded." }, { status: 500 })
  }
  return NextResponse.json({ data })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const body = await request.json().catch(() => null)
  const { error } = await db.rpc("restaurant_request_plan", {
    p_restaurant: context.restaurant.id,
    p_plan: body?.planId,
    p_note: String(body?.note ?? ""),
  })
  if (error) {
    // P0001 is a message written for the owner; anything else stays in the server log
    if (error.code !== "P0001") console.error("restaurant_request_plan failed:", error.message)
    return NextResponse.json({ error: error.code === "P0001" ? error.message : "The request could not be sent." }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}

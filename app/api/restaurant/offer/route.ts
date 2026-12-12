import { NextResponse } from "next/server"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

export async function GET() {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response

  const [offer, dishes] = await Promise.all([
    db.from("restaurant_offers").select("message, item_id").eq("restaurant_id", context.restaurant.id).maybeSingle(),
    db.from("menu_items").select("id, name").eq("restaurant_id", context.restaurant.id).order("name"),
  ])
  const error = offer.error || dishes.error
  if (error) {
    console.error("offer load failed:", error.message)
    return NextResponse.json({ error: "The offer banner could not be loaded." }, { status: 500 })
  }
  return NextResponse.json({ data: { message: offer.data?.message ?? "", itemId: offer.data?.item_id ?? "", dishes: dishes.data } })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response

  const body = (await request.json().catch(() => null)) ?? {}
  const message = String(body.message ?? "").trim().slice(0, 80) || null
  const itemId = String(body.itemId ?? "") || null

  // Only a dish from this restaurant's own menu can be promoted
  if (itemId) {
    const own = await db.from("menu_items").select("id").eq("id", itemId).eq("restaurant_id", context.restaurant.id).maybeSingle()
    if (!own.data) return NextResponse.json({ error: "Choose a dish from your menu." }, { status: 400 })
  }

  const { error } = await db
    .from("restaurant_offers")
    .upsert({ restaurant_id: context.restaurant.id, message, item_id: itemId, updated_at: new Date().toISOString() })
  if (error) {
    console.error("offer save failed:", error.message)
    return NextResponse.json({ error: "The offer banner could not be saved." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

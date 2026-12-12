import { NextResponse } from "next/server"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

// Sizes and add-ons of one dish. The database checks that the dish belongs to the user's restaurant.
const failure = (error: { code?: string; message: string } | null) => {
  if (error && error.code !== "P0001") console.error("dish options failed:", error.message)
  return NextResponse.json({ error: error?.code === "P0001" ? error.message : "The choices could not be loaded or saved." }, { status: 400 })
}

export async function GET(request: Request) {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response
  const { data, error } = await db.rpc("restaurant_item_options", { p_item: new URL(request.url).searchParams.get("id") })
  return error || !data ? failure(error) : NextResponse.json({ data })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response
  const body = (await request.json().catch(() => null)) ?? {}
  const { error } = await db.rpc("restaurant_save_options", { p_item: body.id, p: body.options })
  return error ? failure(error) : NextResponse.json({ ok: true })
}

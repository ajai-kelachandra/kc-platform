import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"

const ROLES = ["OWNER", "ADMIN"]

export async function GET() {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const { data, error } = await db
    .from("restaurant_settings")
    .select("*")
    .eq("restaurant_id", context.restaurant.id)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Nothing is charged until the restaurant saves its own rates
  return NextResponse.json({
    data: {
      acceptingOrders: data?.accepting_orders ?? true,
      manualAccept: data?.order_acceptance_mode === "MANUAL",
      taxPercentage: Number(data?.tax_percentage ?? 0),
      serviceChargePercentage: Number(data?.service_charge_percentage ?? 0),
      maxWaitingOrders: data?.max_waiting_orders ?? 3,
      maxOrdersPer10Min: data?.max_orders_per_10_min ?? 5,
      maxDishesPerOrder: data?.max_dishes_per_order ?? 30,
    },
  })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const body = (await request.json().catch(() => null)) ?? {}
  const rate = (value: unknown) => {
    const n = value === "" || value === null ? NaN : Number(value)
    return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null
  }
  const tax = rate(body.taxPercentage)
  const service = rate(body.serviceChargePercentage)
  if (tax === null || service === null) {
    return NextResponse.json({ error: "Enter each rate as a number from 0 to 100." }, { status: 400 })
  }

  const limit = (value: unknown, max: number) => {
    const n = Number(value)
    return Number.isInteger(n) && n >= 1 && n <= max ? n : null
  }
  const waiting = limit(body.maxWaitingOrders, 20)
  const recent = limit(body.maxOrdersPer10Min, 20)
  const dishes = limit(body.maxDishesPerOrder, 500)
  if (waiting === null || recent === null || dishes === null) {
    return NextResponse.json({ error: "Enter each order limit as a whole number within its range." }, { status: 400 })
  }

  const { error } = await db.from("restaurant_settings").upsert(
    {
      restaurant_id: context.restaurant.id,
      accepting_orders: body.acceptingOrders !== false,
      order_acceptance_mode: body.manualAccept === true ? "MANUAL" : "AUTO",
      tax_percentage: tax,
      service_charge_percentage: service,
      max_waiting_orders: waiting,
      max_orders_per_10_min: recent,
      max_dishes_per_order: dishes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "restaurant_id" }
  )
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

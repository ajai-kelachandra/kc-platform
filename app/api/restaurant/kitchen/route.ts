import { NextResponse } from "next/server"
import { lineName } from "@/lib/order-line"
import { requireRestaurant } from "@/lib/auth/restaurant"

// Orders the kitchen still has to deal with. They stay here even if the table's session is stopped.
export async function GET() {
  const { context, db, response } = await requireRestaurant()
  if (!context) return response

  const settings = await db.from("restaurant_settings").select("order_acceptance_mode").eq("restaurant_id", context.restaurant.id).maybeSingle()
  const waiting = settings.data?.order_acceptance_mode === "MANUAL" ? [] : ["NEW"]
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await db
    .from("orders")
    .select("*, restaurant_tables(table_number), order_items(*)")
    .eq("restaurant_id", context.restaurant.id)
    .in("status", [...waiting, "ACCEPTED", "PREPARING", "READY"])
    .gte("created_at", since)
    .order("created_at")
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    data: (data as Record<string, any>[]).map((o) => ({
      id: o.id,
      number: o.day_number,
      status: o.status,
      createdAt: o.created_at,
      notes: o.customer_notes,
      table: o.restaurant_tables?.table_number ?? "-",
      items: (o.order_items as Record<string, any>[]).map((i) => ({ name: lineName(i), quantity: i.quantity })),
    })),
  })
}

import { NextResponse } from "next/server"
import { lineName } from "@/lib/order-line"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

const PAGE = 1000

// The last 30 days of orders. The screen groups them, so days follow the viewer's time zone.
export async function GET() {
  const { context, db, response } = await requireRestaurant([...MENU_MANAGERS, "CASHIER"])
  if (!context) return response

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const orders: Record<string, any>[] = []
  // Read in pages, because one request returns at most 1000 rows
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("orders")
      .select("id, status, total_amount, created_at, restaurant_tables(table_number), order_items(item_name_snapshot, variant_name_snapshot, addons_snapshot, quantity, line_total, menu_items(image_url))")
      .eq("restaurant_id", context.restaurant.id)
      .not("status", "in", "(CANCELLED,REJECTED)")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    orders.push(...data)
    if (data.length < PAGE) break
  }

  return NextResponse.json({
    data: orders.map((o) => ({
      id: o.id,
      status: o.status,
      total: Number(o.total_amount),
      createdAt: o.created_at,
      table: o.restaurant_tables?.table_number ?? "-",
      items: (o.order_items as Record<string, any>[]).map((i) => ({
        name: i.item_name_snapshot,
        label: lineName(i),
        quantity: i.quantity,
        total: Number(i.line_total),
        image: i.menu_items?.image_url ?? null,
      })),
    })),
  })
}

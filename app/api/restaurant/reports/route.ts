import { NextResponse } from "next/server"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

const PAGE = 1000
const DAY = 24 * 60 * 60 * 1000
// Report days follow the restaurant's clock, not the server's
const TIMEZONE = "Asia/Kolkata"
const OFFSET = "+05:30"
const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE })

type Row = Record<string, any>
const money = (value: number) => Math.round(value * 100) / 100

export async function GET(request: Request) {
  const { context, db, response } = await requireRestaurant([...MENU_MANAGERS, "CASHIER"])
  if (!context) return response
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

  const params = new URL(request.url).searchParams
  const from = params.get("from") ?? ""
  const to = params.get("to") ?? ""
  const start = new Date(`${from}T00:00:00${OFFSET}`)
  const end = new Date(new Date(`${to}T00:00:00${OFFSET}`).getTime() + DAY)
  const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
  if (!isDate(from) || !isDate(to) || !(start < end)) return fail("Choose a start date that is not after the end date.")
  if (end.getTime() - start.getTime() > 366 * DAY) return fail("Choose a period of one year or less.")

  const orders: Row[] = []
  // Read in pages, because one request returns at most 1000 rows
  for (let at = 0; ; at += PAGE) {
    const { data, error } = await db
      .from("orders")
      .select(
        "id, status, subtotal, tax_amount, service_charge, total_amount, rejection_reason, created_at, restaurant_tables(table_number), order_items(item_name_snapshot, quantity, line_total, menu_items(menu_categories(name)))"
      )
      .eq("restaurant_id", context.restaurant.id)
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString())
      .order("created_at")
      .order("id")
      .range(at, at + PAGE - 1)
    if (error) return fail(error.message, 500)
    orders.push(...data)
    if (data.length < PAGE) break
  }

  const isVoid = (o: Row) => o.status === "CANCELLED" || o.status === "REJECTED"
  const sold = orders.filter((o) => !isVoid(o))
  const sum = (list: Row[], key: string) => money(list.reduce((total, o) => total + Number(o[key]), 0))

  // Every day in the period, including days without orders
  const days = new Map<string, { date: string; orders: number; dishes: number; tax: number; serviceCharge: number; total: number }>()
  for (let t = start.getTime(); t < end.getTime(); t += DAY) {
    const date = dayOf.format(new Date(t))
    days.set(date, { date, orders: 0, dishes: 0, tax: 0, serviceCharge: 0, total: 0 })
  }
  const dishes = new Map<string, { name: string; quantity: number; total: number }>()
  const categories = new Map<string, { name: string; quantity: number; total: number }>()
  const add = (map: typeof dishes, name: string, quantity: number, total: number) => {
    const entry = map.get(name) ?? { name, quantity: 0, total: 0 }
    map.set(name, { name, quantity: entry.quantity + quantity, total: money(entry.total + total) })
  }

  for (const order of sold) {
    const day = days.get(dayOf.format(new Date(order.created_at)))
    if (day) {
      day.orders += 1
      day.tax = money(day.tax + Number(order.tax_amount))
      day.serviceCharge = money(day.serviceCharge + Number(order.service_charge))
      day.total = money(day.total + Number(order.total_amount))
    }
    for (const item of order.order_items as Row[]) {
      if (day) day.dishes = money(day.dishes + Number(item.line_total))
      add(dishes, item.item_name_snapshot, item.quantity, Number(item.line_total))
      add(categories, item.menu_items?.menu_categories?.name ?? "Removed dishes", item.quantity, Number(item.line_total))
    }
  }

  const bySales = (map: typeof dishes) => [...map.values()].sort((a, b) => b.total - a.total)
  return NextResponse.json({
    data: {
      summary: {
        orders: sold.length,
        dishes: sum(sold, "subtotal"),
        tax: sum(sold, "tax_amount"),
        serviceCharge: sum(sold, "service_charge"),
        total: sum(sold, "total_amount"),
      },
      days: [...days.values()],
      dishes: bySales(dishes),
      categories: bySales(categories),
      voided: orders.filter(isVoid).reverse().map((o) => ({
        id: o.id,
        date: o.created_at,
        table: o.restaurant_tables?.table_number ?? "-",
        status: o.status,
        total: Number(o.total_amount),
        reason: o.rejection_reason,
      })),
    },
  })
}

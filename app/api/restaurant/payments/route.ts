import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"

// Only the people who handle money
const MONEY_ROLES = ["OWNER", "ADMIN", "MANAGER", "CASHIER"]
const METHODS = ["CASH", "UPI", "CARD"]
const PAGE = 1000
const DAY = 24 * 60 * 60 * 1000
// Days follow the restaurant's clock, not the server's (same as the reports)
const OFFSET = "+05:30"
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
const money = (value: number) => Math.round(value * 100) / 100

type Row = Record<string, any>

/** One day of collections: totals for each way of paying, and every bill taken. */
export async function GET(request: Request) {
  const { context, db, response } = await requireRestaurant(MONEY_ROLES)
  if (!context) return response

  const date = new URL(request.url).searchParams.get("date") || today()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "Choose a valid date." }, { status: 400 })
  const start = new Date(`${date}T00:00:00${OFFSET}`)
  if (Number.isNaN(start.getTime())) return NextResponse.json({ error: "Choose a valid date." }, { status: 400 })
  const end = new Date(start.getTime() + DAY)

  const bills: Row[] = []
  // Read in pages, because one request returns at most 1000 rows
  for (let at = 0; ; at += PAGE) {
    const { data, error } = await db
      .from("table_bills")
      .select("id, table_number, subtotal, tax_amount, service_charge, total_amount, method, reference, created_at")
      .eq("restaurant_id", context.restaurant.id)
      .gte("created_at", start.toISOString())
      .lt("created_at", end.toISOString())
      .order("created_at", { ascending: false })
      .order("id")
      .range(at, at + PAGE - 1)
    // The table does not exist until the bill settlement SQL has been run
    if (error) return NextResponse.json({ error: "Payments are not set up yet. Run the bill settlement SQL file." }, { status: 500 })
    bills.push(...data)
    if (data.length < PAGE) break
  }

  const byMethod = Object.fromEntries(METHODS.map((m) => [m, money(bills.filter((b) => b.method === m).reduce((s, b) => s + Number(b.total_amount), 0))]))
  return NextResponse.json({
    data: {
      date,
      summary: {
        bills: bills.length,
        total: money(bills.reduce((s, b) => s + Number(b.total_amount), 0)),
        tax: money(bills.reduce((s, b) => s + Number(b.tax_amount), 0)),
        serviceCharge: money(bills.reduce((s, b) => s + Number(b.service_charge), 0)),
        byMethod,
      },
      bills: bills.map((b) => ({
        id: b.id,
        table: b.table_number,
        method: b.method,
        reference: b.reference,
        total: Number(b.total_amount),
        at: b.created_at,
      })),
    },
  })
}

/** Takes the payment for a table and closes its session. The database does it all in one step. */
export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(MONEY_ROLES)
  if (!context) return response

  const body = await request.json().catch(() => null)
  if (!body?.tableId || !METHODS.includes(body?.method)) {
    return NextResponse.json({ error: "Choose how the guest paid." }, { status: 400 })
  }

  const { data, error } = await db.rpc("settle_table_bill", {
    p_table: body.tableId,
    p_method: body.method,
    p_reference: String(body.reference ?? "").trim() || null,
  })
  if (error) {
    // P0001 is a message written for the cashier; anything else stays in the server log
    if (error.code !== "P0001") console.error("settle_table_bill failed:", error.message)
    return NextResponse.json({ error: error.code === "P0001" ? error.message : "The payment could not be saved. Please try again." }, { status: 400 })
  }
  return NextResponse.json({ ok: true, billId: data })
}

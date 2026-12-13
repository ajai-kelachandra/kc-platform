import { NextResponse } from "next/server"
import { lineName } from "@/lib/order-line"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

const SESSION_ROLES = [...MENU_MANAGERS, "WAITER", "CASHIER"]

type Row = Record<string, any>

export async function GET() {
  const { context, db, response } = await requireRestaurant([...SESSION_ROLES])
  if (!context) return response

  // Empty until the cleaning SQL has been run
  const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  const openRequests = (columns: string) =>
    db
      .from("table_requests")
      .select(columns)
      .eq("restaurant_id", context.restaurant.id)
      .eq("status", "OPEN")
      .gte("created_at", since)
      .order("created_at")
  const readRequests = async () => {
    const withKind = await openRequests("id, created_at, kind, restaurant_tables(table_number)")
    // Before the waiter-call SQL has been run there is no kind column, and every request is for cleaning
    return withKind.error ? openRequests("id, created_at, restaurant_tables(table_number)") : withKind
  }
  // The three reads do not depend on each other, so they run together
  const [tablesResult, settings, requests] = await Promise.all([
    db
      .from("restaurant_tables")
      .select("id, table_number, seating_capacity, qr_token, table_sessions(id, status, opened_at, orders(*, order_items(*)))")
      .eq("restaurant_id", context.restaurant.id)
      .eq("is_active", true)
      .eq("table_sessions.status", "OPEN"),
    db.from("restaurant_settings").select("order_acceptance_mode").eq("restaurant_id", context.restaurant.id).maybeSingle(),
    readRequests(),
  ])
  const { data, error } = tablesResult
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const tables = (data as Row[])
    .map((t) => ({
      id: t.id,
      number: t.table_number,
      seats: t.seating_capacity ?? 4,
      openedAt: t.table_sessions?.[0]?.opened_at ?? null,
      token: t.qr_token,
      orders: ((t.table_sessions?.[0]?.orders ?? []) as Row[])
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
        .map((o) => ({
          id: o.id,
          number: o.day_number,
          status: o.status,
          createdAt: o.created_at,
          total: Number(o.total_amount),
          subtotal: Number(o.subtotal),
          tax: Number(o.tax_amount),
          serviceCharge: Number(o.service_charge),
          notes: o.customer_notes,
          items: ((o.order_items ?? []) as Row[]).map((i) => ({
            name: lineName(i),
            quantity: i.quantity,
            total: Number(i.line_total),
          })),
        })),
    }))
    .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }))

  return NextResponse.json({
    data: tables,
    manualAccept: settings.data?.order_acceptance_mode === "MANUAL",
    requests: ((requests.data ?? []) as unknown as Row[]).map((r) => ({
      id: r.id,
      table: r.restaurant_tables?.table_number ?? "-",
      kind: r.kind ?? "CLEAN",
    })),
  })
}

export async function POST(request: Request) {
  const body: Row = await request.json().catch(() => ({}))
  const isSession = ["startSession", "stopSession", "setOrderStatus", "doneRequest"].includes(body.action)
  const { context, db, response } = await requireRestaurant(
    body.action === "setOrderStatus" ? [...SESSION_ROLES, "KITCHEN"] : isSession ? SESSION_ROLES : MENU_MANAGERS
  )
  if (!context) return response

  if (context.role === "KITCHEN" && ["ACCEPTED", "REJECTED", "CANCELLED"].includes(body.status)) {
    return NextResponse.json({ error: "Your role cannot do this." }, { status: 403 })
  }

  const restaurantId = context.restaurant.id
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
  const done = () => NextResponse.json({ ok: true })

  if (body.action === "setOrderStatus") {
    if (!["ACCEPTED", "PREPARING", "READY", "SERVED", "REJECTED", "CANCELLED"].includes(body.status)) return fail("Unknown status")
    const changes: Row = { status: body.status, updated_at: new Date().toISOString() }
    if (["REJECTED", "CANCELLED"].includes(body.status)) changes.rejection_reason = String(body.reason ?? "").trim().slice(0, 300) || null
    const { data, error } = await db
      .from("orders")
      .update(changes)
      .eq("id", body.orderId)
      .eq("restaurant_id", restaurantId)
      .select("id")
    // P0001 is the database refusing a step that is not allowed
    if (error) return fail(error.message, error.code === "P0001" ? 400 : 500)
    if (!data.length) return fail("Order not found", 404)
    return done()
  }

  if (body.action === "doneRequest") {
    const { error } = await db
      .from("table_requests")
      .update({ status: "DONE", done_at: new Date().toISOString() })
      .eq("id", body.requestId)
      .eq("restaurant_id", restaurantId)
    if (error) return fail(error.message, 500)
    return done()
  }

  if (body.action === "addTable") {
    const number = String(body.number ?? "").trim()
    const seats = Number(body.seats)
    if (!number || number.length > 50) return fail("Enter a table number")
    if (!Number.isInteger(seats) || seats < 1 || seats > 20) return fail("Seats must be between 1 and 20")

    // Tables belong to a branch. Create the main one the first time.
    const found = await db.from("restaurant_branches").select("id").eq("restaurant_id", restaurantId).eq("is_active", true).order("created_at").limit(1)
    if (found.error) return fail(found.error.message, 500)
    let branchId = found.data[0]?.id
    if (!branchId) {
      const created = await db
        .from("restaurant_branches")
        .insert({ restaurant_id: restaurantId, name: "Main", address: context.restaurant.address, phone: "-" })
        .select("id")
        .single()
      if (created.error) return fail(created.error.message, 500)
      branchId = created.data.id
    }

    const existing = await db.from("restaurant_tables").select("id, is_active").eq("branch_id", branchId).eq("table_number", number).maybeSingle()
    if (existing.error) return fail(existing.error.message, 500)
    if (existing.data?.is_active) return fail(`Table ${number} already exists`)

    // A removed table with the same number is brought back
    const saved = existing.data
      ? await db.from("restaurant_tables").update({ is_active: true, seating_capacity: seats }).eq("id", existing.data.id).select("id")
      : await db.from("restaurant_tables").insert({ restaurant_id: restaurantId, branch_id: branchId, table_number: number, seating_capacity: seats }).select("id")
    if (saved.error) return fail(saved.error.message, 500)
    return done()
  }

  // Starting and stopping run on the busiest screen, so they skip the extra table lookup below.
  // The database only lets staff change sessions of their own restaurant's tables, so another
  // restaurant's table id is refused there (the codes below all mean "not your table, or no such table").
  const notYourTable = ["23502", "23503", "22P02", "42501"]

  if (body.action === "startSession") {
    const { error } = await db.from("table_sessions").insert({ table_id: body.id, opened_by_user_id: context.userId })
    if (error?.code && notYourTable.includes(error.code)) return fail("Table not found", 404)
    if (error) return fail(error.code === "23505" ? "This table already has a session" : error.message)
    return done()
  }

  if (body.action === "stopSession") {
    const { data, error } = await db
      .from("table_sessions")
      .update({ status: "CLOSED", closed_at: new Date().toISOString() })
      .eq("table_id", body.id)
      .eq("status", "OPEN")
      .select("id")
    if (error?.code && notYourTable.includes(error.code)) return fail("Table not found", 404)
    if (error) return fail(error.message, 500)
    if (!data.length) return fail("This table has no open session")
    return done()
  }

  // Everything else acts on one table, which must belong to this restaurant
  const table = await db.from("restaurant_tables").select("id").eq("id", body.id).eq("restaurant_id", restaurantId).maybeSingle()
  if (!table.data) return fail("Table not found", 404)

  // A new code makes the old printed one stop working
  if (body.action === "renewQr") {
    const code = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "")
    const { data, error } = await db.from("restaurant_tables").update({ qr_token: code }).eq("id", table.data.id).select("id")
    if (error) return fail(error.message, 500)
    if (!data.length) return fail("Table not found", 404)
    return done()
  }

  if (body.action === "removeTable") {
    const open = await db.from("table_sessions").select("id").eq("table_id", table.data.id).eq("status", "OPEN").limit(1)
    if (open.error) return fail(open.error.message, 500)
    if (open.data.length) return fail("Stop the session before removing this table")
    const { error } = await db.from("restaurant_tables").update({ is_active: false }).eq("id", table.data.id)
    if (error) return fail(error.message, 500)
    return done()
  }

  return fail("Unknown action")
}

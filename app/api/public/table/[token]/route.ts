import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { billReady } from "@/lib/order-status"

// Public: diners are not signed in. The database functions check the table code.
type Params = { params: Promise<{ token: string }> }

export async function GET(request: Request, { params }: Params) {
  const { token } = await params
  const db = await createClient()
  const inactive = () => NextResponse.json({ error: "This QR code is not active. Please ask the staff." }, { status: 404 })
  // Routine updates ask only for what changes during a meal
  if (new URL(request.url).searchParams.get("only") === "status") {
    const status = await db.rpc("qr_status", { p_token: token })
    // Also the answer until the guest status SQL has been run; the page then loads everything instead
    if (status.error) return NextResponse.json({ error: "Status is not available." }, { status: 501 })
    return status.data ? NextResponse.json({ data: status.data }) : inactive()
  }
  const { data, error } = await db.rpc("qr_menu", { p_token: token })
  if (error) {
    console.error("qr_menu failed:", error.message)
    return NextResponse.json({ error: "The menu could not be loaded. Please ask the staff." }, { status: 500 })
  }
  if (!data) return inactive()
  // Extra details only; the menu still works without them. They do not depend on each other, so they run together.
  // The cleaning and lock answers are null until their SQL files have been run, which hides the button / locks nothing.
  const [info, cleaning, highlights, locked, requests] = await Promise.all([
    db.rpc("qr_info", { p_token: token }),
    db.rpc("qr_cleaning", { p_token: token }),
    db.rpc("qr_highlights", { p_token: token }),
    db.rpc("qr_subscription_locked", { p_token: token }),
    db.rpc("qr_requests", { p_token: token }),
  ])
  // A restaurant whose plan has lapsed shows the menu but takes no orders (the database refuses them too)
  const lock = locked.data === true ? { accepting: false } : {}
  // Null until the waiter-call SQL has been run, which hides those two buttons
  const open = requests.error ? null : requests.data
  return NextResponse.json({ data: { ...data, ...lock, info: info.data, cleaning: cleaning.data, highlights: highlights.data, requests: open } })
}

export async function POST(request: Request, { params }: Params) {
  const { token } = await params
  const body = await request.json().catch(() => null)
  if (body?.action === "clean" || body?.action === "help") {
    const db = await createClient()
    const kind = String(body.kind ?? "")
    if (body.action === "help" && !["WAITER", "BILL"].includes(kind)) return NextResponse.json({ error: "Please ask the staff." }, { status: 400 })
    if (body.action === "help" && kind === "BILL") {
      const menu = await db.rpc("qr_menu", { p_token: token })
      if (!billReady(menu.data?.orders ?? [])) return NextResponse.json({ error: "You can ask for the bill once your food has been served." }, { status: 400 })
    }
    const { error } =
      body.action === "clean"
        ? await db.rpc("qr_request_cleaning", { p_token: token })
        : await db.rpc("qr_request_help", { p_token: token, p_kind: kind })
    if (!error) return NextResponse.json({ ok: true })
    if (error.code !== "P0001") console.error("table request failed:", error.message)
    return NextResponse.json({ error: error.code === "P0001" ? error.message : "Please ask the staff." }, { status: 400 })
  }
  if (!body || !Array.isArray(body.items)) return NextResponse.json({ error: "Invalid order" }, { status: 400 })

  const db = await createClient()
  const { error } = await db.rpc("qr_place_order", {
    p_token: token,
    p_items: body.items,
    p_notes: String(body.notes ?? "").trim() || null,
    p_key: typeof body.key === "string" ? body.key : null,
  })
  if (error) {
    // P0001 is a message written for the diner; anything else stays in the server log
    if (error.code !== "P0001") console.error("qr_place_order failed:", error.message)
    const message = error.code === "P0001" ? error.message : "Your order could not be placed. Please ask the staff."
    return NextResponse.json({ error: message }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}

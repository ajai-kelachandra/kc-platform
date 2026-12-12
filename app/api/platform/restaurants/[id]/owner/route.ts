import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.view")
  if (!admin) return response

  const { id } = await params
  const db = await createClient()
  const { data, error } = await db.rpc("restaurant_member_list", { p_restaurant: id })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ members: data ?? [] })
}

export async function POST(request: Request, { params }: Params) {
  const { admin, response } = await requireSuperAdmin("platform.restaurants.approve")
  if (!admin) return response

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const email = String(body.email ?? "").trim()
  if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 })

  const db = await createClient()
  const { error } = await db.rpc("link_restaurant_owner", { p_restaurant: id, p_email: email })
  if (error) return NextResponse.json({ error: error.message }, { status: 400 })

  await logPlatformAudit({
    actorUserId: admin.userId,
    restaurantId: id,
    action: "RESTAURANT_OWNER_LINKED",
    entityType: "RESTAURANT",
    entityId: id,
    newState: { owner_email: email },
  })
  return NextResponse.json({ ok: true })
}

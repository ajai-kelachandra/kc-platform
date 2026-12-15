import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"
import { CONFIGURABLE_ROLES, effectivePages, pagesWithinCeiling } from "@/lib/auth/pages"

const ROLES = ["OWNER", "ADMIN"]

// Every configurable role with its saved pages (or default) and the pages it may be given
export async function GET() {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const { data, error } = await db
    .from("restaurant_role_pages")
    .select("role, pages")
    .eq("restaurant_id", context.restaurant.id)
  // Before the SQL has been run everything simply uses the defaults
  const saved = new Map(((error ? [] : data) ?? []).map((r: { role: string; pages: string[] }) => [r.role, r.pages]))

  return NextResponse.json({
    data: CONFIGURABLE_ROLES.map((role) => ({
      role,
      allowed: pagesWithinCeiling(role),
      pages: effectivePages(role, saved.get(role)),
    })),
  })
}

export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(ROLES)
  if (!context) return response

  const body = (await request.json().catch(() => null)) ?? {}
  const rows: { restaurant_id: string; role: string; pages: string[]; updated_at: string }[] = []

  for (const role of CONFIGURABLE_ROLES) {
    const chosen: unknown = body.roles?.[role]
    if (!Array.isArray(chosen)) continue
    // Anything outside what the role may ever open is dropped
    const pages = pagesWithinCeiling(role).filter((id) => chosen.includes(id))
    if (!pages.length) {
      return NextResponse.json({ error: `Give ${role.toLowerCase()} at least one page.` }, { status: 400 })
    }
    // Only the owner decides what an admin can open
    if (role === "ADMIN" && context.role !== "OWNER") continue
    rows.push({ restaurant_id: context.restaurant.id, role, pages, updated_at: new Date().toISOString() })
  }

  if (!rows.length) return NextResponse.json({ error: "Nothing to save." }, { status: 400 })
  const { error } = await db.from("restaurant_role_pages").upsert(rows, { onConflict: "restaurant_id,role" })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  try {
    const { admin, response } = await requireSuperAdmin("platform.support.manage")
    if (!admin) return response

    const supabase = await createClient()

    const { data: tickets, error } = await supabase
      .from("support_tickets")
      .select(`
        *,
        restaurant:restaurants(id, name, email, phone)
      `)
      .order("created_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ tickets: tickets || [] })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

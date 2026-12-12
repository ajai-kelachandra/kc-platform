import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  try {
    const { admin, response } = await requireSuperAdmin("platform.audit.view")
    if (!admin) return response

    const supabase = await createClient()

    const { data: logs, error } = await supabase
      .from("audit_logs")
      .select(`
        *,
        restaurant:restaurants(id, name)
      `)
      .order("created_at", { ascending: false })
      .limit(200)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ logs: logs || [] })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

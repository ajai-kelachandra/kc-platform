import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  try {
    const { admin, response } = await requireSuperAdmin("platform.subscriptions.view")
    if (!admin) return response

    const supabase = await createClient()

    const { data: subscriptions, error } = await supabase
      .from("subscriptions")
      .select(`
        *,
        restaurant:restaurants(id, name, email, owner_name),
        plan:subscription_plans(id, name, monthly_price, currency)
      `)
      .order("created_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ subscriptions: subscriptions || [] })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

export async function GET() {
  try {
    const { admin, response } = await requireSuperAdmin("platform.payments.view")
    if (!admin) return response

    const supabase = await createClient()

    const { data: payments, error } = await supabase
      .from("subscription_payments")
      .select(`
        *,
        restaurant:restaurants(id, name, email, owner_name),
        subscription:subscriptions(id, status, plan:subscription_plans(name))
      `)
      .order("created_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ payments: payments || [] })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

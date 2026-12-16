import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin } from "@/lib/auth/super-admin"

/* Read-only data for the Super Admin screens, mapped to the shapes in types/platform.ts */

type Row = Record<string, any>
type Db = Awaited<ReturnType<typeof createClient>>

async function rows(query: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as Row[]
}

const num = (value: unknown) => Number(value ?? 0)

async function restaurants(db: Db) {
  const list = await rows(
    db
      .from("restaurants")
      .select("*, restaurant_branches(*), subscriptions(*, subscription_plans(name))")
      .order("created_at", { ascending: false })
  )
  return list.map((r) => {
    const branches: Row[] = r.restaurant_branches ?? []
    const sub: Row | undefined = [...(r.subscriptions ?? [])].sort((a, b) =>
      String(b.created_at).localeCompare(String(a.created_at))
    )[0]
    return {
      ...r,
      documents: r.documents ?? [],
      branches,
      branches_count: branches.length,
      tables_count: branches.reduce((sum, b) => sum + num(b.tables_count), 0),
      plan_id: sub?.plan_id ?? "",
      plan_name: sub?.subscription_plans?.name ?? "No plan",
      subscription_status: sub?.status ?? "NONE",
      subscription_id: sub?.id,
      period_end: sub?.current_period_end,
      monthly_amount: num(sub?.monthly_amount),
    }
  })
}

async function plans(db: Db) {
  const list = await rows(db.from("subscription_plans").select("*").order("monthly_price"))
  return list.map((p) => ({
    ...p,
    description: p.description ?? "",
    features: p.features ?? [],
    monthly_price: num(p.monthly_price),
  }))
}

async function subscriptions(db: Db) {
  const list = await rows(
    db
      .from("subscriptions")
      .select("*, restaurants(name, owner_name), subscription_plans(name)")
      .order("created_at", { ascending: false })
  )
  return list.map((s) => ({
    ...s,
    monthly_amount: num(s.monthly_amount),
    restaurant_name: s.restaurants?.name ?? "Unknown restaurant",
    restaurant_owner: s.restaurants?.owner_name ?? "",
    plan_name: s.subscription_plans?.name ?? "Unknown plan",
  }))
}

async function payments(db: Db) {
  const list = await rows(
    db
      .from("subscription_payments")
      .select("*, restaurants(name), subscriptions(subscription_plans(name))")
      .order("created_at", { ascending: false })
  )
  return list.map((p) => ({
    ...p,
    amount: num(p.amount),
    refund_amount: p.refund_amount == null ? undefined : num(p.refund_amount),
    restaurant_name: p.restaurants?.name ?? "Unknown restaurant",
    plan_name: p.subscriptions?.subscription_plans?.name ?? "Unknown plan",
  }))
}

async function admins(db: Db, currentUser: { userId: string; email: string }) {
  const [list, userRoles, roles] = await Promise.all([
    rows(db.from("platform_admins").select("*").order("created_at")),
    rows(db.from("platform_user_roles").select("user_id, platform_roles(name)")),
    rows(db.from("platform_roles").select("id, name").order("name")),
  ])
  return {
    roles,
    users: list.map((a) => {
      const isSelf = a.user_id === currentUser.userId
      return {
        id: a.user_id,
        // Other users' emails live in auth.users, which needs the service role key
        name: isSelf ? currentUser.email.split("@")[0] : `Admin ${String(a.user_id).slice(0, 8)}`,
        email: isSelf ? currentUser.email : a.user_id,
        role: userRoles.find((r) => r.user_id === a.user_id)?.platform_roles?.name ?? "No role",
        status: a.status,
        created_at: a.created_at,
        isSelf,
      }
    }),
  }
}

async function tickets(db: Db, currentUser: { userId: string; email: string }) {
  const list = await rows(
    db
      .from("support_tickets")
      .select("*, restaurants(name, owner_name, email), support_ticket_messages(*)")
      .order("updated_at", { ascending: false })
  )
  return list.map((t) => {
    const messages: Row[] = [...(t.support_ticket_messages ?? [])].sort((a, b) =>
      String(a.created_at).localeCompare(String(b.created_at))
    )
    return {
      ...t,
      messages,
      messages_count: messages.length,
      restaurant_name: t.restaurants?.name ?? "Unknown restaurant",
      created_by_name: t.restaurants?.owner_name ?? "Restaurant user",
      created_by_email: t.restaurants?.email ?? "",
      assigned_to: t.assigned_to_user_id ?? "",
      assigned_admin_name: !t.assigned_to_user_id
        ? undefined
        : t.assigned_to_user_id === currentUser.userId
          ? currentUser.email
          : `Admin ${String(t.assigned_to_user_id).slice(0, 8)}`,
    }
  })
}

async function auditLogs(db: Db) {
  const list = await rows(
    db
      .from("audit_logs")
      .select("*, restaurants(name)")
      .order("created_at", { ascending: false })
      .limit(500)
  )
  return list.map((l) => ({ ...l, restaurant_name: l.restaurants?.name ?? undefined }))
}

async function notifications(db: Db) {
  return rows(
    db.from("platform_notifications").select("*").order("created_at", { ascending: false }).limit(200)
  )
}

async function settings(db: Db) {
  const list = await rows(db.from("platform_settings").select("key, value"))
  return Object.fromEntries(list.map((r) => [r.key, r.value]))
}

const RESOURCES: Record<string, { permission?: string; load: (db: Db, user: { userId: string; email: string }) => Promise<unknown> }> = {
  restaurants: { permission: "platform.restaurants.view", load: restaurants },
  plans: { permission: "platform.subscriptions.view", load: plans },
  subscriptions: { permission: "platform.subscriptions.view", load: subscriptions },
  payments: { permission: "platform.payments.view", load: payments },
  admins: { permission: "platform.users.manage", load: admins },
  tickets: { permission: "platform.support.manage", load: tickets },
  "audit-logs": { permission: "platform.audit.view", load: auditLogs },
  notifications: { load: notifications },
  settings: { permission: "platform.settings.manage", load: settings },
  overview: { load: overview },
}

type Part = { data: unknown; error: string | null }
type User = { userId: string; email: string }

const settle = (load: Promise<unknown>): Promise<Part> =>
  load.then(
    (data) => ({ data, error: null }),
    (err: unknown) => ({ data: null, error: err instanceof Error ? err.message : "Could not load data" })
  )

// Everything the dashboard shows, in one request. Each part keeps its own permission and its own error.
const OVERVIEW = ["restaurants", "subscriptions", "tickets", "notifications"]

async function overview(db: Db, user: User) {
  const parts = await Promise.all(OVERVIEW.map(async (name) => [name, await settle(RESOURCES[name].load(db, user))] as const))
  return Object.fromEntries(parts)
}

export async function GET(_request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params
  const entry = Object.hasOwn(RESOURCES, resource) ? RESOURCES[resource] : undefined
  if (!entry) return NextResponse.json({ error: "Unknown resource" }, { status: 404 })

  const db = await createClient()
  // Read from the token without a database request. Nobody signed in means nothing is fetched.
  const { data: claims } = await db.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return NextResponse.json({ error: "Unauthorized: Authentication required" }, { status: 401 })

  // The data is fetched while access is checked, to save a wait. It is only sent if the check passes,
  // and row-level security limits what the query can read in any case.
  const [{ admin, response }, result] = await Promise.all([
    requireSuperAdmin(entry.permission),
    settle(entry.load(db, { userId, email: claims.claims.email ?? "" })),
  ])
  if (!admin) return response
  if (result.error) return NextResponse.json({ error: result.error }, { status: 500 })

  // Parts of the overview this admin's role may not read are left out
  if (resource === "overview") {
    const parts = result.data as Record<string, Part>
    for (const name of OVERVIEW) {
      const needed = RESOURCES[name].permission
      if (needed && !admin.roles.includes("Super Admin") && !admin.permissions.includes(needed)) {
        parts[name] = { data: null, error: `Forbidden: Missing required permission '${needed}'` }
      }
    }
  }
  return NextResponse.json({ data: result.data })
}

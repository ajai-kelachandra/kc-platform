import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { requireSuperAdmin, logPlatformAudit } from "@/lib/auth/super-admin"
import { startSubscription } from "@/lib/subscriptions"

/* Every Super Admin write other than approve / reject / suspend / activate */

type Row = Record<string, any>
type Db = Awaited<ReturnType<typeof createClient>>
type Context = { db: Db; admin: { userId: string; email: string; roles: string[] }; body: Row }
type Audit = { entityType: string; entityId: string; restaurantId?: string | null; previousState?: Row | null; newState?: Row | null }

class ActionError extends Error {}

function required(body: Row, ...keys: string[]) {
  for (const key of keys) {
    if (body[key] === undefined || body[key] === null || String(body[key]).trim() === "") {
      throw new ActionError(`${key.replace(/_/g, " ")} is required`)
    }
  }
}

async function findOne(db: Db, table: string, id: string, column = "id") {
  const { data, error } = await db.from(table).select("*").eq(column, id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new ActionError("Record not found")
  return data as Row
}

// Row-level security blocks writes silently, so an update that changes no rows is a failure
async function updateOne(db: Db, table: string, id: string, values: Row, column = "id") {
  const { data, error } = await db.from(table).update(values).eq(column, id).select()
  if (error) throw new Error(error.message)
  if (!data?.length) throw new ActionError("Nothing was changed. Check the database permissions.")
  return data[0] as Row
}

async function changeRecord(db: Db, table: string, entityType: string, id: string, values: Row): Promise<Audit> {
  const previous = await findOne(db, table, id)
  const next = await updateOne(db, table, id, { ...values, updated_at: new Date().toISOString() })
  return { entityType, entityId: id, restaurantId: previous.restaurant_id, previousState: previous, newState: next }
}

const ACTIONS: Record<string, { permission?: string; audit?: string; run: (ctx: Context) => Promise<Audit> }> = {
  "restaurant.close": {
    permission: "platform.restaurants.suspend",
    audit: "RESTAURANT_CLOSED",
    run: async ({ db, body }) => {
      required(body, "id", "reason")
      const result = await changeRecord(db, "restaurants", "RESTAURANT", body.id, {
        operational_status: "CLOSED",
        suspension_reason: body.reason,
      })
      return { ...result, restaurantId: body.id }
    },
  },
  "subscription.startTrial": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_TRIAL_STARTED",
    run: async ({ db, body }) => {
      required(body, "restaurant_id")
      const restaurant = await findOne(db, "restaurants", body.restaurant_id)
      if (restaurant.registration_status !== "APPROVED") throw new ActionError("Approve the restaurant first")
      const created = await startSubscription(db, restaurant.id)
      if (!created) throw new ActionError("This restaurant already has a trial or plan")
      return { entityType: "SUBSCRIPTION", entityId: created.id, restaurantId: restaurant.id, newState: created }
    },
  },
  "subscription.start": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_STARTED",
    run: async ({ db, body }) => {
      required(body, "id", "plan_id")
      const current = await findOne(db, "subscriptions", body.id)
      if (current.status !== "TRIAL") throw new ActionError("Only a trial can be started as a paid plan")
      const plan = await findOne(db, "subscription_plans", body.plan_id)
      const start = new Date()
      const end = new Date(start)
      end.setMonth(end.getMonth() + 1)
      return changeRecord(db, "subscriptions", "SUBSCRIPTION", body.id, {
        status: "ACTIVE",
        plan_id: plan.id,
        monthly_amount: plan.monthly_price,
        current_period_start: start.toISOString(),
        current_period_end: end.toISOString(),
        next_renewal_at: end.toISOString(),
      })
    },
  },
  "subscription.renew": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_RENEWED",
    run: async ({ db, body }) => {
      required(body, "id")
      const months = Number(body.months ?? 1)
      if (!Number.isInteger(months) || months < 1 || months > 12) throw new ActionError("Months must be a whole number from 1 to 12")

      const current = await findOne(db, "subscriptions", body.id)
      if (current.status === "TRIAL") throw new ActionError("This is a trial. Start a paid plan for it instead")

      // Paying before the period ends adds to it; paying after it lapsed starts a new period today
      const now = new Date()
      const oldEnd = new Date(current.current_period_end)
      const early = oldEnd > now
      const end = new Date(early ? oldEnd : now)
      end.setMonth(end.getMonth() + months)

      // The payment is written first, so a failure leaves nothing half done
      const payment = await db.from("subscription_payments").insert({
        subscription_id: current.id,
        restaurant_id: current.restaurant_id,
        // Price always comes from the database, never from the browser
        amount: Number(current.monthly_amount) * months,
        currency: current.currency,
        provider: "MANUAL",
        provider_payment_id: String(body.reference ?? "").trim().slice(0, 255) || null,
        status: "SUCCESS",
        paid_at: now.toISOString(),
      })
      if (payment.error) throw new Error(payment.error.message)

      return changeRecord(db, "subscriptions", "SUBSCRIPTION", body.id, {
        status: "ACTIVE",
        current_period_start: early ? current.current_period_start : now.toISOString(),
        current_period_end: end.toISOString(),
        next_renewal_at: end.toISOString(),
        grace_period_end: null,
      })
    },
  },
  "subscription.changePlan": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_PLAN_CHANGED",
    run: async ({ db, body }) => {
      required(body, "id", "plan_id", "reason")
      const plan = await findOne(db, "subscription_plans", body.plan_id)
      // Price always comes from the database, never from the browser
      return changeRecord(db, "subscriptions", "SUBSCRIPTION", body.id, {
        plan_id: plan.id,
        monthly_amount: plan.monthly_price,
      })
    },
  },
  "subscription.extendGrace": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_GRACE_EXTENDED",
    run: async ({ db, body }) => {
      required(body, "id", "reason")
      return changeRecord(db, "subscriptions", "SUBSCRIPTION", body.id, {
        status: "GRACE_PERIOD",
        grace_period_end: new Date(Date.now() + 7 * 86400000).toISOString(),
      })
    },
  },
  "subscription.suspend": {
    permission: "platform.subscriptions.manage",
    audit: "SUBSCRIPTION_SUSPENDED",
    run: async ({ db, body }) => {
      required(body, "id", "reason")
      return changeRecord(db, "subscriptions", "SUBSCRIPTION", body.id, { status: "SUSPENDED" })
    },
  },
  "plan.save": {
    permission: "platform.subscriptions.manage",
    audit: "PLAN_SAVED",
    run: async ({ db, body }) => {
      required(body, "name", "monthly_price")
      const whole = (key: string) => {
        const value = Number(body[key])
        if (!Number.isInteger(value) || value < 0) throw new ActionError(`${key.replace(/_/g, " ")} must be 0 or more`)
        return value
      }
      const price = Number(body.monthly_price)
      if (!Number.isFinite(price) || price < 0) throw new ActionError("Monthly price must be 0 or more")

      const values = {
        name: String(body.name).trim(),
        description: String(body.description ?? ""),
        monthly_price: price,
        max_branches: whole("max_branches"),
        max_staff: whole("max_staff"),
        max_tables: whole("max_tables"),
        trial_days: whole("trial_days"),
        is_active: Boolean(body.is_active),
        features: Array.isArray(body.features) ? body.features.map(String) : [],
      }

      if (body.id) return changeRecord(db, "subscription_plans", "PLAN", body.id, values)

      const { data, error } = await db.from("subscription_plans").insert(values).select().single()
      if (error) throw new Error(error.message)
      return { entityType: "PLAN", entityId: data.id, newState: data }
    },
  },
  "ticket.reply": {
    permission: "platform.support.manage",
    run: async ({ db, admin, body }) => {
      required(body, "id", "message")
      const { error } = await db.from("support_ticket_messages").insert({
        ticket_id: body.id,
        sender_user_id: admin.userId,
        sender_name: admin.email,
        sender_role: "SUPER_ADMIN",
        message: String(body.message).trim(),
        is_internal_note: Boolean(body.is_internal_note),
      })
      if (error) throw new Error(error.message)
      await updateOne(db, "support_tickets", body.id, { updated_at: new Date().toISOString() })
      return { entityType: "SUPPORT", entityId: body.id }
    },
  },
  "ticket.update": {
    permission: "platform.support.manage",
    audit: "TICKET_UPDATED",
    run: async ({ db, body }) => {
      required(body, "id")
      const values: Row = {}
      if (body.status) values.status = body.status
      if (body.priority) values.priority = body.priority
      if (body.assigned_to !== undefined) values.assigned_to_user_id = body.assigned_to || null
      return changeRecord(db, "support_tickets", "SUPPORT", body.id, values)
    },
  },
  "notification.read": {
    run: async ({ db, body }) => {
      required(body, "id")
      await updateOne(db, "platform_notifications", body.id, { is_read: true })
      return { entityType: "NOTIFICATION", entityId: body.id }
    },
  },
  "notification.readAll": {
    run: async ({ db }) => {
      const { error } = await db.from("platform_notifications").update({ is_read: true }).eq("is_read", false)
      if (error) throw new Error(error.message)
      return { entityType: "NOTIFICATION", entityId: "all" }
    },
  },
  "settings.save": {
    permission: "platform.settings.manage",
    audit: "SETTINGS_UPDATED",
    run: async ({ db, admin, body }) => {
      const sections = ["general", "registration", "subscription", "notifications", "security"]
      const records = sections
        .filter((key) => body.settings?.[key])
        .map((key) => ({ key, value: body.settings[key], updated_by: admin.userId, updated_at: new Date().toISOString() }))
      if (!records.length) throw new ActionError("No settings to save")
      const { data, error } = await db.from("platform_settings").upsert(records, { onConflict: "key" }).select()
      if (error) throw new Error(error.message)
      if (!data?.length) throw new ActionError("Settings were not saved. Check the database permissions.")
      return { entityType: "SETTING", entityId: "platform", newState: body.settings }
    },
  },
  "admin.setStatus": {
    permission: "platform.users.manage",
    audit: "ADMIN_STATUS_CHANGED",
    run: async ({ db, admin, body }) => {
      required(body, "id", "status")
      if (!admin.roles.includes("Super Admin")) throw new ActionError("Only a Super Admin can do this")
      if (body.id === admin.userId) throw new ActionError("You cannot change your own account")
      const previous = await findOne(db, "platform_admins", body.id, "user_id")
      const next = await updateOne(db, "platform_admins", body.id, { status: body.status }, "user_id")
      return { entityType: "USER", entityId: body.id, previousState: previous, newState: next }
    },
  },
  "admin.setRole": {
    permission: "platform.users.manage",
    audit: "ADMIN_ROLE_CHANGED",
    run: async ({ db, admin, body }) => {
      required(body, "id", "role_id")
      if (!admin.roles.includes("Super Admin")) throw new ActionError("Only a Super Admin can do this")
      if (body.id === admin.userId) throw new ActionError("You cannot change your own role")
      const role = await findOne(db, "platform_roles", body.role_id)
      const added = await db
        .from("platform_user_roles")
        .upsert({ user_id: body.id, role_id: role.id }, { onConflict: "user_id,role_id" })
      if (added.error) throw new Error(added.error.message)
      const removed = await db.from("platform_user_roles").delete().eq("user_id", body.id).neq("role_id", role.id)
      if (removed.error) throw new Error(removed.error.message)
      return { entityType: "USER", entityId: body.id, newState: { role: role.name } }
    },
  },
}

export async function POST(request: Request) {
  let body: Row
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  const action = Object.hasOwn(ACTIONS, body.action) ? ACTIONS[body.action] : undefined
  if (!action) return NextResponse.json({ error: "Unknown action" }, { status: 400 })

  const { admin, response } = await requireSuperAdmin(action.permission)
  if (!admin) return response

  try {
    const db = await createClient()
    const result = await action.run({ db, admin, body })
    if (action.audit) {
      await logPlatformAudit({
        actorUserId: admin.userId,
        action: action.audit,
        reason: body.reason ?? null,
        ...result,
      })
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : "The action failed"
    return NextResponse.json({ error: message }, { status: err instanceof ActionError ? 400 : 500 })
  }
}

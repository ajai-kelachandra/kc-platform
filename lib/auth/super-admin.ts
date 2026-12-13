import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export interface AuthenticatedAdmin {
  userId: string
  email: string
  status: "ACTIVE" | "SUSPENDED"
  roles: string[]
  permissions: string[]
}

export async function getAuthenticatedSuperAdmin(): Promise<{
  admin: AuthenticatedAdmin | null
  error: string | null
  statusCode: number
}> {
  const supabase = await createClient()

  // getClaims checks the token locally instead of calling the Auth server
  const { data: claimsData, error: authError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  const user = claims?.sub ? { id: claims.sub, email: claims.email } : null

  if (authError || !user) {
    return {
      admin: null,
      error: "Unauthorized: Authentication required",
      statusCode: 401,
    }
  }

  // The admin check and the roles lookup do not depend on each other, so they run together
  const [adminResult, rolesResult] = await Promise.all([
    supabase.from("platform_admins").select("user_id, status").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("platform_user_roles")
      .select(`
      role_id,
      platform_roles (
        name,
        platform_role_permissions (
          platform_permissions (
            permission_key
          )
        )
      )
    `)
      .eq("user_id", user.id),
  ])
  const { data: adminRecord, error: adminError } = adminResult

  if (adminError) {
    return {
      admin: null,
      error: `Database authorization error: ${adminError.message}`,
      statusCode: 500,
    }
  }

  if (!adminRecord) {
    return {
      admin: null,
      error: "Forbidden: Not a platform administrator",
      statusCode: 403,
    }
  }

  if (adminRecord.status !== "ACTIVE") {
    return {
      admin: null,
      error: "Forbidden: Platform administrator account is suspended",
      statusCode: 403,
    }
  }

  // Fetch roles & permissions
  const { data: userRoles } = rolesResult

  const roles: string[] = []
  const permissionsSet = new Set<string>()

  if (userRoles) {
    for (const ur of userRoles as unknown as Array<{
      platform_roles: {
        name: string
        platform_role_permissions: Array<{
          platform_permissions: { permission_key: string } | null
        }>
      } | null
    }>) {
      if (ur.platform_roles?.name) {
        roles.push(ur.platform_roles.name)
      }
      for (const rp of ur.platform_roles?.platform_role_permissions || []) {
        if (rp.platform_permissions?.permission_key) {
          permissionsSet.add(rp.platform_permissions.permission_key)
        }
      }
    }
  }

  return {
    admin: {
      userId: user.id,
      email: user.email || "",
      status: adminRecord.status as "ACTIVE" | "SUSPENDED",
      roles,
      permissions: Array.from(permissionsSet),
    },
    error: null,
    statusCode: 200,
  }
}

export async function requireSuperAdmin(requiredPermission?: string) {
  const { admin, error, statusCode } = await getAuthenticatedSuperAdmin()

  if (!admin) {
    return {
      admin: null,
      response: NextResponse.json({ error }, { status: statusCode }),
    }
  }

  // Super Admin role has implicit full access; otherwise check explicit permission
  if (
    requiredPermission &&
    !admin.roles.includes("Super Admin") &&
    !admin.permissions.includes(requiredPermission)
  ) {
    return {
      admin: null,
      response: NextResponse.json(
        { error: `Forbidden: Missing required permission '${requiredPermission}'` },
        { status: 403 }
      ),
    }
  }

  return { admin, response: null }
}

export async function logPlatformAudit(params: {
  actorUserId: string
  restaurantId?: string | null
  action: string
  entityType: string
  entityId: string
  previousState?: Record<string, unknown> | null
  newState?: Record<string, unknown> | null
  reason?: string | null
}) {
  const supabase = await createClient()
  const { admin } = await getAuthenticatedSuperAdmin()
  const { error } = await supabase.from("audit_logs").insert({
    actor_user_id: params.actorUserId,
    actor_name: admin?.email || params.actorUserId,
    actor_role: admin?.roles[0] || "Platform Admin",
    restaurant_id: params.restaurantId ?? null,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId,
    previous_state: params.previousState ?? null,
    new_state: params.newState ?? null,
    reason: params.reason ?? null,
  })

  if (error) {
    console.error("Failed to write audit log:", error.message)
  }
}

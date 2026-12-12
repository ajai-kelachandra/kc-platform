import "server-only"
import { createClient } from "@supabase/supabase-js"

/**
 * Full-access client for the few things a signed-in user's own client cannot do.
 * It skips row-level security, so check the caller's permission before using it.
 * Returns null when the secret key has not been configured.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) return null
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

import type { SupabaseClient } from "@supabase/supabase-js"

export const IMAGE_BUCKET = "menu-images"

/** Deletes a stored picture. A failure only leaves an unused file, so it is logged and ignored. */
export async function removeImage(db: SupabaseClient, url: string | null | undefined) {
  const path = url?.split(`/${IMAGE_BUCKET}/`)[1]
  if (!path) return
  const { error } = await db.storage.from(IMAGE_BUCKET).remove([path])
  if (error) console.error("Could not delete picture:", error.message)
}

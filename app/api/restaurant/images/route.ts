import { NextResponse } from "next/server"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"
import { IMAGE_BUCKET, removeImage } from "@/lib/images"

const MAX_BYTES = 2 * 1024 * 1024

// Reads the file's first bytes, so a renamed file cannot pass as a picture
function imageType(bytes: Uint8Array) {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to))
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" }
  if (bytes[0] === 0x89 && text(1, 4) === "PNG") return { ext: "png", mime: "image/png" }
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" }
  return null
}

// The restaurant logo, for the profile screen
export async function GET() {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response
  const { data } = await db.from("restaurants").select("logo_url").eq("id", context.restaurant.id).maybeSingle()
  return NextResponse.json({ data: { logo: data?.logo_url ?? null } })
}

/** Form fields: target "logo" or "item", id (for a dish), and file. Without a file the picture is removed. */
export async function POST(request: Request) {
  const { context, db, response } = await requireRestaurant(MENU_MANAGERS)
  if (!context) return response
  const restaurantId = context.restaurant.id
  const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

  const form = await request.formData().catch(() => null)
  if (!form) return fail("Choose a picture")
  const isLogo = form.get("target") === "logo"
  if (isLogo && context.role === "MANAGER") return fail("Only the owner or an admin can change the logo.", 403)
  const id = String(form.get("id") ?? "")

  const current = isLogo
    ? await db.from("restaurants").select("url:logo_url").eq("id", restaurantId).maybeSingle()
    : await db.from("menu_items").select("url:image_url").eq("id", id).eq("restaurant_id", restaurantId).maybeSingle()
  if (current.error) return fail(current.error.message, 500)
  if (!current.data) return fail("Not found", 404)

  let url: string | null = null
  const file = form.get("file")
  if (file instanceof File) {
    if (file.size > MAX_BYTES) return fail("The picture must be 2 MB or smaller.")
    const bytes = new Uint8Array(await file.arrayBuffer())
    const type = imageType(bytes)
    if (!type) return fail("Use a JPG, PNG or WebP picture.")
    const path = `${restaurantId}/${crypto.randomUUID()}.${type.ext}`
    const uploaded = await db.storage.from(IMAGE_BUCKET).upload(path, bytes, { contentType: type.mime })
    if (uploaded.error) return fail(uploaded.error.message, 500)
    url = db.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
  }

  const saved = isLogo
    ? await db.rpc("restaurant_set_logo", { p_restaurant: restaurantId, p_url: url })
    : await db.from("menu_items").update({ image_url: url }).eq("id", id).eq("restaurant_id", restaurantId)
  if (saved.error) {
    await removeImage(db, url)
    return fail(saved.error.message, 500)
  }
  await removeImage(db, (current.data as { url: string | null }).url)
  return NextResponse.json({ data: { url } })
}

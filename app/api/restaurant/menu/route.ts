import { NextResponse } from "next/server"
import { removeImage } from "@/lib/images"
import { requireRestaurant, MENU_MANAGERS } from "@/lib/auth/restaurant"

type Row = Record<string, any>

const STAFF_ROLES = [...MENU_MANAGERS, "WAITER", "CASHIER", "KITCHEN"]

export async function GET() {
  const { context, db, response } = await requireRestaurant(STAFF_ROLES)
  if (!context) return response

  const [categories, items] = await Promise.all([
    db.from("menu_categories").select("*").eq("restaurant_id", context.restaurant.id).order("display_order").order("name"),
    db.from("menu_items").select("*").eq("restaurant_id", context.restaurant.id).order("display_order").order("name"),
  ])
  const error = categories.error || items.error
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ data: { categories: categories.data, items: items.data } })
}

class InputError extends Error {}

function text(value: unknown, label: string, max: number, required = true) {
  const result = String(value ?? "").trim()
  if (required && !result) throw new InputError(`${label} is required`)
  if (result.length > max) throw new InputError(`${label} is too long`)
  return result
}

export async function POST(request: Request) {
  const body: Row = await request.json().catch(() => ({}))
  // Any floor or kitchen staff can mark a dish sold out; everything else on the menu is for managers
  const { context, db, response } = await requireRestaurant(body.action === "setAvailability" ? STAFF_ROLES : MENU_MANAGERS)
  if (!context) return response

  const restaurantId = context.restaurant.id
  const now = () => new Date().toISOString()

  // Every update and delete is limited to this restaurant, and must actually change a row
  const changed = (result: { data: unknown[] | null; error: { message: string } | null }) => {
    if (result.error) throw new Error(result.error.message)
    if (!result.data?.length) throw new InputError("Nothing was changed. The record was not found.")
  }

  try {
    switch (body.action) {
      case "saveCategory": {
        const values = { name: text(body.name, "Category name", 150) }
        if (body.id) {
          changed(await db.from("menu_categories").update({ ...values, updated_at: now() }).eq("id", body.id).eq("restaurant_id", restaurantId).select("id"))
        } else {
          changed(await db.from("menu_categories").insert({ ...values, restaurant_id: restaurantId }).select("id"))
        }
        break
      }
      case "deleteCategory": {
        // Deleting a category would also delete its dishes, so it must be empty
        const used = await db.from("menu_items").select("id").eq("category_id", body.id).eq("restaurant_id", restaurantId).limit(1)
        if (used.error) throw new Error(used.error.message)
        if (used.data.length) throw new InputError("Move or delete the dishes in this category first.")
        changed(await db.from("menu_categories").delete().eq("id", body.id).eq("restaurant_id", restaurantId).select("id"))
        break
      }
      case "saveItem": {
        const price = Number(body.price)
        if (!Number.isFinite(price) || price < 0 || price > 1_000_000) throw new InputError("Enter a valid price")

        const category = await db.from("menu_categories").select("id").eq("id", body.category_id).eq("restaurant_id", restaurantId).maybeSingle()
        if (!category.data) throw new InputError("Choose a category")

        const values = {
          category_id: category.data.id,
          name: text(body.name, "Dish name", 255),
          description: text(body.description, "Description", 1000, false),
          base_price: price,
          dietary_labels: body.veg ? ["veg"] : [],
          is_available: Boolean(body.is_available),
        }
        if (body.id) {
          changed(await db.from("menu_items").update({ ...values, updated_at: now() }).eq("id", body.id).eq("restaurant_id", restaurantId).select("id"))
        } else {
          changed(await db.from("menu_items").insert({ ...values, restaurant_id: restaurantId }).select("id"))
        }
        break
      }
      case "setAvailability":
        changed(await db.from("menu_items").update({ is_available: Boolean(body.is_available), updated_at: now() }).eq("id", body.id).eq("restaurant_id", restaurantId).select("id"))
        break
      case "deleteItem": {
        const old = await db.from("menu_items").select("image_url").eq("id", body.id).eq("restaurant_id", restaurantId).maybeSingle()
        changed(await db.from("menu_items").delete().eq("id", body.id).eq("restaurant_id", restaurantId).select("id"))
        await removeImage(db, old.data?.image_url)
        break
      }
      default:
        throw new InputError("Unknown action")
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : "The action failed"
    return NextResponse.json({ error: message }, { status: err instanceof InputError ? 400 : 500 })
  }
}

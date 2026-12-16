// Integration test: the running app + the Supabase project in .env.local.
// It creates two temporary restaurants ("ZZ Test ...") and users, and deletes them at the end.
//   npm run build && npx next start -p 3100      (one terminal)
//   npm run test:integration                     (another)
import { readFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "@supabase/ssr"

const BASE = process.env.TEST_URL ?? "http://localhost:3100"
const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")])
)
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL
const KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const service = createClient(URL_, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const run = Date.now().toString(36)
const made = { restaurants: [], users: [], emails: [] }
const results = []
let group = ""

const section = (name) => { group = name; console.log(`\n${name}`) }
function check(name, ok, detail) {
  results.push({ group, name, ok: Boolean(ok) })
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${ok || detail === undefined ? "" : `  -> ${JSON.stringify(detail).slice(0, 300)}`}`)
}
const must = (result, what) => {
  if (result.error) throw new Error(`${what}: ${result.error.message}`)
  return result.data
}

async function call(path, { who, body, form, method } = {}) {
  const headers = {}
  if (who) headers.cookie = who.cookie
  if (body) headers["content-type"] = "application/json"
  const res = await fetch(BASE + path, {
    method: method ?? (body || form ? "POST" : "GET"),
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined),
    redirect: "manual",
  })
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, json, data: json?.data, error: json?.error, location: res.headers.get("location") }
}

async function signIn(email, password) {
  const jar = new Map()
  const client = createServerClient(URL_, KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  })
  must(await client.auth.signInWithPassword({ email, password }), `sign in ${email}`)
  await new Promise((r) => setTimeout(r, 200))
  return { client, cookie: [...jar].map(([n, v]) => `${n}=${v}`).join("; ") }
}

async function makeRestaurant(label) {
  const r = must(
    await service.from("restaurants").insert({
      name: `ZZ Test ${label} ${run}`, slug: `zz-test-${label.toLowerCase()}-${run}`, owner_name: "Test Owner",
      email: `itest-${run}-${label}@example.com`, phone: "0000000000", business_address: "Test address",
      registration_status: "APPROVED", operational_status: "ACTIVE",
    }).select("id").single(),
    "create restaurant"
  )
  made.restaurants.push(r.id)
  return r.id
}

async function makeUser(restaurantId, role, tag) {
  const email = `itest-${run}-${tag}@example.com`
  const password = randomUUID()
  const { user } = must(await service.auth.admin.createUser({ email, password, email_confirm: true }), "create user")
  made.users.push(user.id)
  must(await service.from("restaurant_memberships").insert({ restaurant_id: restaurantId, user_id: user.id, role, status: "ACTIVE" }), "membership")
  return signIn(email, password)
}

async function main() {
  await fetch(BASE + "/admin/login").catch(() => { throw new Error(`No app at ${BASE}. Start it first.`) })

  const A = await makeRestaurant("A")
  const B = await makeRestaurant("B")
  const owner = await makeUser(A, "OWNER", "owner-a")
  const waiter = await makeUser(A, "WAITER", "waiter-a")
  const kitchen = await makeUser(A, "KITCHEN", "kitchen-a")
  const other = await makeUser(B, "OWNER", "owner-b")
  const admin = (path, body, who = owner) => call(path, { who, body })
  const tablesApi = (body, who = owner) => admin("/api/restaurant/tables", body, who)
  const menuApi = (body, who = owner) => admin("/api/restaurant/menu", body, who)

  section("Sign-in and access")
  for (const p of ["me", "menu", "tables", "kitchen", "dashboard", "settings", "staff", "offer", "profile", "subscription"]) {
    const r = await call(`/api/restaurant/${p}`)
    check(`Signed out is refused: ${p}`, r.status === 401, r.status)
  }
  const page = await call("/admin")
  check("Signed out is sent to the login page", page.status === 307 && page.location?.includes("/admin/login"), page.status)
  const me = await admin("/api/restaurant/me")
  check("Owner is linked to their own restaurant", me.data?.restaurant.id === A && me.data?.role === "OWNER", me.json)
  const platform = await call("/api/platform/restaurants", { who: owner })
  check("Restaurant owner cannot use Super Admin API", platform.status === 403, platform.status)
  const sa = await call("/super-admin", { who: owner })
  check("Restaurant owner cannot open Super Admin pages", sa.status === 307, sa.status)
  const kp = await call("/admin/menu", { who: kitchen })
  check("Kitchen login is kept on the kitchen screen", kp.status === 307 && kp.location?.endsWith("/admin/kitchen"), kp)

  section("Settings")
  const settings = { acceptingOrders: true, manualAccept: false, taxPercentage: 5, serviceChargePercentage: 10, maxWaitingOrders: 20, maxOrdersPer10Min: 20, maxDishesPerOrder: 30 }
  check("Owner saves tax, service charge and limits", (await admin("/api/restaurant/settings", settings)).status === 200)
  const saved = await admin("/api/restaurant/settings")
  check("Saved settings are read back", saved.data?.taxPercentage === 5 && saved.data?.serviceChargePercentage === 10, saved.json)
  check("A tax rate over 100 is refused", (await admin("/api/restaurant/settings", { ...settings, taxPercentage: 500 })).status === 400)

  section("Menu")
  check("Owner adds a category", (await menuApi({ action: "saveCategory", name: "Mains" })).status === 200)
  let menu = (await admin("/api/restaurant/menu")).data
  const category = menu.categories[0]?.id
  for (const [name, price] of [["Rice", 100], ["Curry", 200]]) {
    const r = await menuApi({ action: "saveItem", category_id: category, name, price, veg: true, is_available: true })
    check(`Owner adds the dish ${name}`, r.status === 200, r.json)
  }
  check("A negative price is refused", (await menuApi({ action: "saveItem", category_id: category, name: "Bad", price: -1 })).status === 400)
  check("A category with dishes cannot be deleted", (await menuApi({ action: "deleteCategory", id: category })).status === 400)
  menu = (await admin("/api/restaurant/menu")).data
  const rice = menu.items.find((i) => i.name === "Rice")?.id
  const curry = menu.items.find((i) => i.name === "Curry")?.id
  const options = { variants: [{ name: "Half", extra: 0 }, { name: "Full", extra: 50 }], groups: [{ name: "Extras", min: 0, max: 1, addons: [{ name: "Ghee", price: 20 }] }] }
  const opt = await admin("/api/restaurant/menu/options", { id: curry, options })
  check("Owner saves sizes and add-ons", opt.status === 200, opt.json)
  const loaded = (await admin(`/api/restaurant/menu/options?id=${curry}`)).data
  check("Sizes and add-ons are read back", loaded?.variants?.length === 2 && loaded?.groups?.length === 1, loaded)
  check("Waiter cannot change the menu", (await menuApi({ action: "saveCategory", name: "No" }, waiter)).status === 403)

  section("Pictures")
  const upload = (who, bytes, id) => {
    const form = new FormData()
    form.set("target", "item")
    form.set("id", id)
    if (bytes) form.set("file", new Blob([bytes]), "x.png")
    return call("/api/restaurant/images", { who, form })
  }
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
  const up = await upload(owner, png, rice)
  check("Owner uploads a dish photo", up.status === 200 && up.data?.url, up.json)
  check("A file that is not a picture is refused", (await upload(owner, Buffer.from("not a picture"), rice)).status === 400)
  check("Another restaurant cannot change that photo", (await upload(other, png, rice)).status === 404)
  check("Owner removes the photo", (await upload(owner, null, rice)).status === 200)

  section("Tables and sessions")
  check("Owner adds table 1", (await tablesApi({ action: "addTable", number: "1", seats: 4 })).status === 200)
  check("The same table number is refused", (await tablesApi({ action: "addTable", number: "1", seats: 4 })).status === 400)
  check("Waiter cannot add a table", (await tablesApi({ action: "addTable", number: "9", seats: 2 }, waiter)).status === 403)
  const table = async () => (await admin("/api/restaurant/tables")).data[0]
  const { id: tableId, token } = await table()
  const guest = (body, t = token) => call(`/api/public/table/${t}`, { body })
  const guestMenu = async (t = token) => (await call(`/api/public/table/${t}`)).data
  const order = (items, extra = {}) => guest({ items, key: randomUUID(), ...extra })

  section("Guest QR ordering")
  let seen = await guestMenu()
  check("Guest sees the menu without signing in", seen?.items?.length === 2 && seen.table === "1" && seen.open === false, seen)
  check("A wrong QR code shows nothing", (await call(`/api/public/table/${"0".repeat(64)}`)).status === 404)
  const closed = await order([{ id: rice, quantity: 1 }])
  check("Ordering is refused before the session starts", closed.status === 400, closed.json)
  check("Waiter starts the session", (await tablesApi({ action: "startSession", id: tableId }, waiter)).status === 200)
  check("A second session is refused", (await tablesApi({ action: "startSession", id: tableId })).status === 400)
  check("A table in use cannot be removed", (await tablesApi({ action: "removeTable", id: tableId })).status === 400)

  const full = loaded.variants.find((v) => v.name === "Full")
  const ghee = loaded.groups[0].addons[0]
  const variantId = full.id ?? (await guestMenu()).items.find((i) => i.id === curry).options.variants.find((v) => v.name === "Full").id
  const addonId = ghee.id ?? (await guestMenu()).items.find((i) => i.id === curry).options.groups[0].addons[0].id
  check("A dish with sizes needs a size", (await order([{ id: curry, quantity: 1 }])).status === 400)
  check("Zero quantity is refused", (await order([{ id: rice, quantity: 0 }])).status === 400)
  const key = randomUUID()
  const items = [
    { id: rice, quantity: 2, price: 1, note: "less salt" },
    { id: curry, quantity: 1, variantId, addonIds: [addonId] },
  ]
  const first = await guest({ items, key, notes: "No onion", total: 1 })
  check("Guest places an order", first.status === 200, first.json)
  await guest({ items, key })
  seen = await guestMenu()
  check("Sending the same basket again makes one order", seen.orders.length === 1, seen.orders.length)
  // 2 x 100 + (200 + 50 + 20) = 470, plus 5% tax and 10% service
  check("Total uses menu prices, not the browser's (540.50)", Number(seen.orders[0]?.total) === 540.5, seen.orders[0]?.total)
  check("Order is number 1 today", seen.orders[0]?.number === 1, seen.orders[0]?.number)
  check("Dish note, size and add-on are kept", /less salt/.test(JSON.stringify(seen.orders[0])) && /Full, Ghee/.test(JSON.stringify(seen.orders[0])), seen.orders[0]?.items)

  section("Order flow")
  const kitchenList = async () => (await call("/api/restaurant/kitchen", { who: kitchen })).data ?? []
  let queue = await kitchenList()
  const orderId = queue[0]?.id
  check("Kitchen sees the new order", queue.length === 1 && queue[0].table === "1", queue)
  const status = (s, who = kitchen, id = orderId) => tablesApi({ action: "setOrderStatus", orderId: id, status: s }, who)
  check("Kitchen cannot cancel an order", (await status("CANCELLED")).status === 403)
  check("Steps cannot be skipped", (await status("SERVED")).status === 400)
  for (const s of ["PREPARING", "READY", "SERVED"]) {
    const r = await status(s)
    check(`Order moves to ${s}`, r.status === 200, r.json)
  }
  seen = await guestMenu()
  check("Guest sees the order as served", seen.orders[0].status === "SERVED", seen.orders[0].status)

  await admin("/api/restaurant/settings", { ...settings, manualAccept: true })
  await order([{ id: rice, quantity: 1 }])
  seen = await guestMenu()
  const second = seen.orders[1]
  check("Second order is number 2", second?.number === 2, second?.number)
  check("With manual accept, kitchen waits for approval", (await kitchenList()).every((o) => o.id !== second.id))
  check("Owner rejects it with a reason", (await tablesApi({ action: "setOrderStatus", orderId: second.id, status: "REJECTED", reason: "Sold out" })).status === 200)
  seen = await guestMenu()
  check("Guest sees the reason", seen.orders[1].reason === "Sold out", seen.orders[1])
  await admin("/api/restaurant/settings", settings)

  section("Order limits")
  await admin("/api/restaurant/settings", { ...settings, maxWaitingOrders: 1, maxDishesPerOrder: 3 })
  check("Too many dishes in one order is refused", (await order([{ id: rice, quantity: 4 }])).status === 400)
  check("One waiting order is allowed", (await order([{ id: rice, quantity: 1 }])).status === 200)
  const blocked = await order([{ id: rice, quantity: 1 }])
  check("Another waiting order is refused", blocked.status === 400 && /waiting/i.test(blocked.error), blocked.json)
  await admin("/api/restaurant/settings", { ...settings, maxOrdersPer10Min: 1 })
  check("Too many orders in 10 minutes is refused", (await order([{ id: rice, quantity: 1 }])).status === 400)
  await admin("/api/restaurant/settings", { ...settings, acceptingOrders: false })
  check("Pausing orders stops the guest", (await order([{ id: rice, quantity: 1 }])).status === 400)
  await admin("/api/restaurant/settings", settings)
  await menuApi({ action: "setAvailability", id: rice, is_available: false })
  check("An unavailable dish is hidden", (await guestMenu()).items.every((i) => i.id !== rice))
  check("An unavailable dish cannot be ordered", (await order([{ id: rice, quantity: 1 }])).status === 400)
  await menuApi({ action: "setAvailability", id: rice, is_available: true })

  section("Cleaning requests, offer and bestsellers")
  const clean = await guest({ action: "clean" })
  check("Guest asks for the table to be cleaned", clean.status === 200, clean.json)
  await guest({ action: "clean" })
  let floor = await call("/api/restaurant/tables", { who: waiter })
  check("Staff see one request", floor.json?.requests?.length === 1, floor.json?.requests)
  check("Waiter marks it done", (await tablesApi({ action: "doneRequest", requestId: floor.json?.requests?.[0]?.id }, waiter)).status === 200)
  floor = await call("/api/restaurant/tables", { who: waiter })
  check("The request is gone", floor.json?.requests?.length === 0, floor.json?.requests)
  const offer = await admin("/api/restaurant/offer", { message: "Try our curry", itemId: curry })
  check("Owner saves an offer banner", offer.status === 200, offer.json)
  seen = await guestMenu()
  check("Guest sees the offer", seen.highlights?.offer?.message === "Try our curry", seen.highlights)
  check("Guest sees bestsellers", seen.highlights?.bestsellers?.includes(rice), seen.highlights)

  section("Dashboard and reports")
  const dash = await admin("/api/restaurant/dashboard")
  check("Dashboard lists the two orders that count", dash.data?.length === 2, dash.data?.length)
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
  const report = await admin(`/api/restaurant/reports?from=${today}&to=${today}`)
  const sum = Math.round((dash.data ?? []).reduce((t, o) => t + o.total, 0) * 100) / 100
  check("Report total matches the orders", report.data?.summary.total === sum, [report.data?.summary, sum])
  check("Rejected order is listed as voided", report.data?.voided.length === 1, report.data?.voided)

  section("One restaurant cannot reach another")
  await admin("/api/restaurant/offer", { message: "x", itemId: curry })
  const theirs = await call("/api/restaurant/menu", { who: other })
  check("Other owner sees none of our menu", theirs.data?.items.length === 0 && theirs.data?.categories.length === 0, theirs.data)
  check("Other owner sees none of our tables", (await call("/api/restaurant/tables", { who: other })).data?.length === 0)
  check("Other owner sees none of our orders", (await call("/api/restaurant/dashboard", { who: other })).data?.length === 0)
  check("Cannot rename our category", (await menuApi({ action: "saveCategory", id: category, name: "Hacked" }, other)).status === 400)
  check("Cannot change our dish", (await menuApi({ action: "setAvailability", id: rice, is_available: false }, other)).status === 400)
  check("Cannot delete our dish", (await menuApi({ action: "deleteItem", id: curry }, other)).status === 400)
  check("Cannot change our dish options", (await admin("/api/restaurant/menu/options", { id: curry, options }, other)).status === 400)
  check("Cannot promote our dish", (await admin("/api/restaurant/offer", { itemId: curry }, other)).status === 400)
  check("Cannot stop our table session", (await tablesApi({ action: "stopSession", id: tableId }, other)).status === 404)
  check("Cannot renew our QR code", (await tablesApi({ action: "renewQr", id: tableId }, other)).status === 404)
  check("Cannot change our order", (await tablesApi({ action: "setOrderStatus", orderId, status: "COMPLETED" }, other)).status === 404)
  for (const t of ["menu_items", "menu_categories", "restaurant_tables", "orders", "restaurant_settings", "table_requests", "restaurant_offers"]) {
    const r = await other.client.from(t).select("*").eq("restaurant_id", A)
    check(`Direct database read of ${t} returns nothing`, !r.data?.length, r.data?.length)
  }
  const lines = await other.client.from("order_items").select("*")
  check("Direct database read of order lines returns nothing", !lines.data?.length, lines.data?.length)
  const total = await owner.client.from("orders").update({ total_amount: 0 }).eq("id", orderId).select()
  check("Even the owner cannot rewrite an order total", total.error, total.data)
  const anon = createClient(URL_, KEY, { auth: { persistSession: false } })
  check("Signed-out visitor cannot read orders", (await anon.from("orders").select("*")).error)

  section("Staff")
  const staffEmail = `itest-${run}-cashier@example.com`
  made.emails.push(staffEmail)
  const add = await admin("/api/restaurant/staff", { action: "addStaff", email: staffEmail, password: randomUUID(), role: "CASHIER" })
  check("Owner adds a cashier", add.status === 200, add.json)
  let team = (await admin("/api/restaurant/staff")).data
  const cashier = team?.members.find((m) => m.email === staffEmail)
  check("Cashier appears in the team", cashier?.role === "CASHIER", team)
  check("Another restaurant cannot suspend them", (await admin("/api/restaurant/staff", { action: "suspend", id: cashier?.id }, other)).status === 400)
  check("Owner suspends them", (await admin("/api/restaurant/staff", { action: "suspend", id: cashier?.id })).status === 200)
  check("Waiter cannot see the team", (await call("/api/restaurant/staff", { who: waiter })).status === 403)

  section("Page access")
  const access = (roles, who = owner) => admin("/api/restaurant/access", { roles }, who)
  const pagesOf = async (who) => (await admin("/api/restaurant/me", undefined, who)).data?.pages ?? []
  const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
  const accessRows = await admin("/api/restaurant/access")
  check("Owner reads the access for every configurable role", accessRows.data?.length === 5, accessRows.json)
  check("Waiter cannot read or change page access",
    (await call("/api/restaurant/access", { who: waiter })).status === 403 && (await access({ WAITER: ["orders"] }, waiter)).status === 403)
  const waiterBefore = await pagesOf(waiter)
  check("Waiter starts with the default pages", waiterBefore?.includes("orders") && waiterBefore.includes("tables") && !waiterBefore.includes("staff"), waiterBefore)
  const ownerPages = await pagesOf(owner)
  check("Owner always has every page", ownerPages?.includes("settings") && ownerPages.includes("staff"), ownerPages)
  const staffPage = await call("/admin/staff", { who: waiter })
  check("Waiter is sent away from the staff page", staffPage.status === 307, staffPage.status)

  check("Owner limits the waiter to tables and menu", (await access({ WAITER: ["tables", "menu"] })).status === 200)
  const waiterAfter = await pagesOf(waiter)
  check("The waiter's pages change", sameSet(waiterAfter, ["menu", "tables"]), waiterAfter)
  const offPage = await call("/admin/orders", { who: waiter })
  check("A page that was switched off redirects to one that is allowed", offPage.status === 307 && offPage.location?.endsWith("/admin/tables"), offPage)
  check("A page that is still on opens", (await call("/admin/tables", { who: waiter })).status === 200)
  check("Another restaurant's owner cannot change this restaurant", (await access({ WAITER: ["orders"] }, other)).status === 200 && sameSet(await pagesOf(waiter), ["menu", "tables"]))

  check("A page the role may never open is ignored", (await access({ WAITER: ["tables", "staff", "settings"] })).status === 200)
  const clipped = await pagesOf(waiter)
  check("Waiter still cannot get the staff page", clipped?.length === 1 && clipped[0] === "tables", clipped)
  check("A role cannot be left with no pages", (await access({ WAITER: [] })).status === 400)
  check("Giving a role only forbidden pages is refused", (await access({ WAITER: ["staff"] })).status === 400)

  check("Owner gives the kitchen the menu page", (await access({ KITCHEN: ["kitchen", "menu"] })).status === 200)
  check("Kitchen can now open the menu page", (await call("/admin/menu", { who: kitchen })).status === 200)
  check("Kitchen still cannot open orders", (await call("/admin/orders", { who: kitchen })).status === 307)

  const adminUser = await makeUser(A, "ADMIN", "admin-a")
  check("An admin cannot change what admins can open", (await access({ ADMIN: ["settings"] }, adminUser)).error === "Nothing to save.")
  check("An admin can change a waiter's pages", (await access({ WAITER: ["orders", "tables"] }, adminUser)).status === 200)
  check("An admin who sends only their own role gets 'nothing to save'", (await access({ ADMIN: ["settings", "staff"] }, adminUser)).error === "Nothing to save.")
  const restored = await access({ WAITER: waiterBefore, KITCHEN: ["kitchen"] })
  check("Waiter is restored to the starting pages", restored.status === 200 && sameSet(await pagesOf(waiter), waiterBefore), await pagesOf(waiter))

  section("Closing up")
  check("Waiter stops the session", (await tablesApi({ action: "stopSession", id: tableId }, waiter)).status === 200)
  check("Guest cannot order after it stops", (await order([{ id: rice, quantity: 1 }])).status === 400)
  check("Owner renews the QR code", (await tablesApi({ action: "renewQr", id: tableId })).status === 200)
  check("The old code stops working", (await call(`/api/public/table/${token}`)).status === 404)
  const newToken = (await table()).token
  must(await service.from("restaurants").update({ operational_status: "SUSPENDED" }).eq("id", A), "suspend")
  check("Suspended restaurant: guest menu is off", (await call(`/api/public/table/${newToken}`)).status === 404)
  check("Suspended restaurant: owner is blocked", (await admin("/api/restaurant/menu")).status === 403)
}

async function cleanup() {
  console.log("\nCleaning up test data")
  for (const id of made.restaurants) {
    const files = (await service.storage.from("menu-images").list(id)).data ?? []
    if (files.length) await service.storage.from("menu-images").remove(files.map((f) => `${id}/${f.name}`))
    const r = await service.from("restaurants").delete().eq("id", id)
    if (r.error) console.log(`  Could not delete restaurant ${id}: ${r.error.message}`)
  }
  if (made.emails.length) {
    const list = (await service.auth.admin.listUsers({ perPage: 1000 })).data?.users ?? []
    made.users.push(...list.filter((u) => made.emails.includes(u.email)).map((u) => u.id))
  }
  for (const id of made.users) {
    const r = await service.auth.admin.deleteUser(id)
    if (r.error) console.log(`  Could not delete user ${id}: ${r.error.message}`)
  }
  const left = await service.from("restaurants").select("name").like("name", "ZZ Test %")
  console.log(left.data?.length ? `  Still there: ${left.data.map((x) => x.name).join(", ")}` : "  No test restaurants left")
}

try {
  await main()
} catch (err) {
  check("Test run finished", false, err.message)
} finally {
  await cleanup()
}
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`)
for (const f of failed) console.log(`  FAIL  ${f.group}: ${f.name}`)
process.exit(failed.length ? 1 : 0)

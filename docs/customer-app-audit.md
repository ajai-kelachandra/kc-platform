# Customer QR Ordering App: Phase 1 audit

Date: 11 December 2026. Checked: the code, the SQL files, and the live Supabase database (read-only). No feature code was changed.

## Summary

A basic customer ordering flow already exists at `/t/[token]` and works through the same orders the kitchen screen reads. It should be extended, not rebuilt.

Three things the specification expects do **not** exist:

1. **A separate Kitchen App or Waiter/Staff App.** In this repository, the kitchen screen is `/admin/kitchen` and waiters use `/admin/orders`, with their role limiting what they see.
2. **Waiter-call and bill requests.** There is no table, screen or alert for them.
3. **Any payment workflow.** No payment provider, and no way for staff to mark an order as paid.

## Existing architecture

- Next.js 16.5.1 (App Router, `cacheComponents`), React 19, Tailwind 4, one Supabase project.
- `proxy.ts` protects `/admin` and `/super-admin`. Guests are not signed in.
- Writes by guests go through database functions that check the table code.

## QR and table sessions

- Each table has one permanent random code in `restaurant_tables.qr_token`. Staff can replace it ("New code") or remove the table.
- Staff open and close a session in `table_sessions`. Only one can be open per table. Ordering needs an open session.
- Several phones can order in the same session.
- There is **no customer session**: nothing tells one phone from another.
- The `qr_tokens` table (hashed codes) exists but is unused.

## Menu and orders

- Menu: `menu_categories`, `menu_items`, `menu_variants`, `menu_addons`, `menu_item_addons`, images in the `menu-images` bucket.
- Orders: `orders` and `order_items`, with name, size, add-on and price snapshots, tax and service charge.
- `qr_menu`, `qr_info` and `qr_place_order` are the guest functions. Prices and totals are calculated in the database. A repeated submit with the same key returns the first order.
- Statuses: `NEW → ACCEPTED → PREPARING → READY → SERVED`, plus `REJECTED` and `CANCELLED`. `ACCEPTED` is required only if the restaurant turns on manual acceptance. A database trigger enforces the steps. `COMPLETED` exists but no screen sets it.
- `orders.order_number` exists but is not shown. It is one sequence across all restaurants, so showing it would reveal platform order volume.

## How kitchen and staff receive orders

- No Realtime. Screens poll: kitchen every 5 s, new-order popup every 10 s, guest page every 15 s.
- Kitchen reads `/api/restaurant/kitchen`. Status changes go through `/api/restaurant/tables` (`setOrderStatus`). The guest page picks up the new status on its next poll.

## Waiter and bill requests

Nothing exists. This needs a new table, a guest function, and an alert on the existing staff screen.

## Payments

- `orders.payment_status` and `payment_method` exist and stay at `PENDING` / `COUNTER`. Staff have no permission or button to change them.
- `subscription_payments` is for the platform's own subscriptions, not guest orders.
- No Razorpay, Stripe or webhook code.

## Security and tenant isolation

Confirmed on the live database:

- A signed-out visitor is refused on all 31 tables.
- Staff functions tested (`restaurant_team`, `restaurant_profile`) refuse signed-out visitors.

From the SQL:

- Row-level security limits staff to their own restaurant.
- Order limits per table session are in place (waiting orders, orders per 10 minutes, dishes per order). The settings columns are in the live database; the limits themselves have not been tried.

**Not tested:** whether a signed-in user of one restaurant can reach another's data.

### Gaps found

| Gap | Effect | Fix |
|---|---|---|
| `qr_place_order` does not check that the dish's category is active | A dish in a hidden category can still be ordered by a direct request | SQL change |
| Guest functions do not check the branch is active | Relies only on the rule that tables are removed before a branch is turned off | SQL change |
| Opening hours and subscription status are not checked | Orders are accepted outside hours if a session is open | SQL change, after you confirm the rule |
| Every phone at a table sees all that session's orders | The specification says guests see their own | Customer session (decision 3) |
| `is_platform_admin` and `has_platform_permission` can be called by anyone | Someone holding a user ID could learn whether it is a platform admin | Remove public execute, keeping signed-in access |
| No limit on menu loads, no log of blocked attempts | Weaker abuse detection | New rate-limit and event storage |
| Table codes are stored readable, and any staff member can read them | A staff member could copy a code | Low risk; leave unless you want it changed |

## Missing customer features

- Menu search.
- Cart kept after a page refresh.
- A note for each dish (only one note per order today).
- Warning when a price changed between adding and ordering (the new price is used silently).
- Order confirmation with an order number, and a tracking view.
- Waiter call and bill request.
- Payment choice and payment status.
- English and Malayalam, including translated dish names (no fields for them).
- Restaurant announcement and brand colour (only logo and description exist).
- Feedback (the admin screen is sample data only; the specification makes it optional).

## Reuse

- Page and components: `app/t/[token]`, `components/customer/order-menu.tsx`, `dish-chooser.tsx`.
- API: `app/api/public/table/[token]`.
- Shared: `lib/order-status.ts`, `lib/order-line.ts`, `formatCurrency`, the dialog components.
- Database: the three guest functions and the existing order tables.

Keep the `/t/[token]` address. Any QR code already printed points to it, and a longer address adds no security because the server resolves the restaurant from the code.

## Project health

- Type check and production build pass.
- Lint fails: 35 errors and 88 warnings.
- There are no automated tests.

## Proposed order of work

1. Close the security gaps (SQL).
2. Customer app layout, language switch, loading and error states.
3. Customer session per phone, and own-order privacy.
4. Menu: search, dish details, per-dish notes.
5. Cart kept after refresh, with server check and price-change warning.
6. Order confirmation, number and tracking.
7. Pay at counter, with a "Mark paid" action for staff.
8. Waiter call and bill request, with an alert on the staff screen.
9. Malayalam text and dish translations.
10. Automated tests, tenant isolation test, lint fixes.
11. Online payment, once a provider is chosen.

## Decisions needed

1. **Payments:** pay at counter only for now, or also online (which provider)?
2. **Waiter and bill requests:** may a request alert be added to the existing staff screens?
3. **Order privacy:** should each phone see only its own orders, or the whole table's?
4. **Malayalam:** screen text only, or dish names and descriptions too (this adds fields to the Restaurant Admin menu)?

## Database changes expected

None made yet. Expected: customer session reference on orders, a table-requests table, a payment-recording function, translation fields (if chosen), and rate-limit and security-event storage.

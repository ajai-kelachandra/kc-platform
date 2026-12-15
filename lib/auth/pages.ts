// Admin pages and which roles may ever open them. Pure data, so the browser,
// the proxy and the API all agree. The owner and the people the API already
// allows are the ceiling: the settings screen can only narrow it, never widen it.

export type PageId =
  | "dashboard" | "orders" | "kitchen" | "payments" | "tables" | "menu"
  | "staff" | "branches" | "reports" | "feedback" | "profile" | "subscription" | "settings"

const MANAGERS = ["OWNER", "ADMIN", "MANAGER"]
const ALL = [...MANAGERS, "WAITER", "CASHIER", "KITCHEN"]

export const PAGES: { id: PageId; title: string; href: string; ceiling: string[] }[] = [
  { id: "dashboard", title: "Dashboard", href: "/admin/dashboard", ceiling: [...MANAGERS, "CASHIER"] },
  { id: "orders", title: "Orders", href: "/admin/orders", ceiling: [...MANAGERS, "WAITER", "CASHIER"] },
  { id: "kitchen", title: "Kitchen", href: "/admin/kitchen", ceiling: ALL },
  { id: "payments", title: "Payments", href: "/admin/payments", ceiling: [...MANAGERS, "CASHIER"] },
  { id: "tables", title: "Tables & QR", href: "/admin/tables", ceiling: [...MANAGERS, "WAITER", "CASHIER"] },
  { id: "menu", title: "Menu", href: "/admin/menu", ceiling: ALL },
  { id: "staff", title: "Staff & roles", href: "/admin/staff", ceiling: ["OWNER", "ADMIN"] },
  { id: "branches", title: "Restaurant", href: "/admin/branches", ceiling: MANAGERS },
  { id: "reports", title: "Reports", href: "/admin/reports", ceiling: [...MANAGERS, "CASHIER"] },
  { id: "feedback", title: "Feedback", href: "/admin/feedback", ceiling: MANAGERS },
  { id: "profile", title: "Profile", href: "/admin/profile", ceiling: MANAGERS },
  { id: "subscription", title: "Subscription", href: "/admin/subscription", ceiling: ["OWNER", "ADMIN"] },
  { id: "settings", title: "Settings", href: "/admin/settings", ceiling: ["OWNER", "ADMIN"] },
]

/** Roles whose pages can be changed. The owner always keeps everything. */
export const CONFIGURABLE_ROLES = ["ADMIN", "MANAGER", "CASHIER", "WAITER", "KITCHEN"]

/** Pages a role may be given at all */
export const pagesWithinCeiling = (role: string): PageId[] => PAGES.filter((p) => p.ceiling.includes(role)).map((p) => p.id)

/** What a role gets until the owner changes it */
export const defaultPages = (role: string): PageId[] => (role === "KITCHEN" ? ["kitchen"] : pagesWithinCeiling(role))

/** Saved choice limited to the ceiling, or the default when nothing valid was saved */
export function effectivePages(role: string, saved?: string[] | null): PageId[] {
  if (role === "OWNER") return pagesWithinCeiling(role)
  const allowed = pagesWithinCeiling(role)
  const kept = saved ? allowed.filter((id) => saved.includes(id)) : []
  return kept.length ? kept : defaultPages(role)
}

export const pageForPath = (pathname: string) =>
  PAGES.find((p) => pathname === p.href || pathname.startsWith(`${p.href}/`))

/** Where a person lands: the first allowed page, in menu order */
export const homeHref = (pages: string[]) => PAGES.find((p) => pages.includes(p.id))?.href ?? "/admin/login"

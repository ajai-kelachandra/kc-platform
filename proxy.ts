import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { resolveRestaurant, loadAllowedPages } from "@/lib/auth/restaurant"
import { homeHref, pageForPath } from "@/lib/auth/pages"

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  const { pathname } = request.nextUrl
  const isSuperAdminPage =
    pathname.startsWith("/super-admin") && pathname !== "/super-admin/login"
  const isRestaurantPage =
    (pathname === "/admin" || pathname.startsWith("/admin/")) && pathname !== "/admin/login" && pathname !== "/admin/staff-login"
  const isProtectedPage = isSuperAdminPage || isRestaurantPage

  const redirectToLogin = () => {
    const loginUrl = new URL(isRestaurantPage ? "/admin/login" : "/super-admin/login", request.url)
    loginUrl.searchParams.set("redirect", pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Without configuration nobody can be verified, so protected pages stay closed
  if (!supabaseUrl || !supabaseKey) {
    return isProtectedPage ? redirectToLogin() : supabaseResponse
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        )
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  // getClaims checks the token here instead of asking the Auth server on every request
  const { data: claimsData } = await supabase.auth.getClaims()
  const user = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null

  // Protected pages require a signed-in user who is an ACTIVE platform admin.
  // /api/platform routes do their own check with requireSuperAdmin().
  if (isProtectedPage) {
    let allowed = false
    let pages: string[] | null = null

    if (user && isRestaurantPage) {
      // Restaurant pages need an active membership of an approved, active restaurant
      const found = await resolveRestaurant(supabase, user.id)
      allowed = !("error" in found)
      if (!("error" in found)) pages = await loadAllowedPages(supabase, found.restaurant.id, found.role)
    } else if (user) {
      const { data: adminRecord } = await supabase
        .from("platform_admins")
        .select("status")
        .eq("user_id", user.id)
        .maybeSingle()
      allowed = adminRecord?.status === "ACTIVE"
    }

    if (!allowed) {
      const redirect = redirectToLogin()
      // Keep any session cookies Supabase refreshed during this request
      supabaseResponse.cookies
        .getAll()
        .forEach((cookie) => redirect.cookies.set(cookie))
      return redirect
    }

    // Each role only opens the pages the owner has switched on for it
    const page = pageForPath(pathname)
    const blocked = page ? !pages?.includes(page.id) : pathname === "/admin" && pages && !pages.includes("orders")
    if (pages && blocked) {
      const redirect = NextResponse.redirect(new URL(homeHref(pages), request.url))
      supabaseResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
      return redirect
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    "/super-admin/:path*",
    "/admin/:path*",
    "/api/platform/:path*",
  ],
}

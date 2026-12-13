import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { resolveRestaurant } from "@/lib/auth/restaurant"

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
    (pathname === "/admin" || pathname.startsWith("/admin/")) && pathname !== "/admin/login"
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
    let isKitchenUser = false

    if (user && isRestaurantPage) {
      // Restaurant pages need an active membership of an approved, active restaurant
      const found = await resolveRestaurant(supabase, user.id)
      allowed = !("error" in found)
      isKitchenUser = "role" in found && found.role === "KITCHEN"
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

    // Kitchen staff only ever see the kitchen screen
    if (isKitchenUser && pathname !== "/admin/kitchen") {
      const redirect = NextResponse.redirect(new URL("/admin/kitchen", request.url))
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

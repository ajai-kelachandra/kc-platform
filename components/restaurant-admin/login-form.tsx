"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChefHat, Eye, EyeOff, Loader2, Store } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { homeHref } from "@/lib/auth/pages"

// Owners and admins sign in on one page, everyone else on the other. This keeps
// the two groups apart; what each person can do is still decided by their role.
const OWNER_ROLES = ["OWNER", "ADMIN"]

const COPY = {
  owner: {
    title: "Owner and admin login",
    hint: "Sign in to manage your restaurant.",
    icon: Store,
  },
  staff: {
    title: "Staff login",
    hint: "Managers, cashiers, waiters and kitchen sign in here.",
    icon: ChefHat,
  },
}

export function RestaurantLoginForm({ kind }: { kind: "owner" | "staff" }) {
  const copy = COPY[kind]
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const fail = async (message: string) => {
    await createClient().auth.signOut()
    setError(message)
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (authError) {
      setError(authError.message)
      setIsLoading(false)
      return
    }

    // Joins any restaurant that has invited this email
    await supabase.rpc("claim_restaurant_invites")

    const res = await fetch("/api/restaurant/me", { cache: "no-store" })
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      return fail(body?.error || "Could not open your restaurant.")
    }

    const me = await res.json().catch(() => null)
    const role: string = me?.data?.role ?? ""
    if (OWNER_ROLES.includes(role) !== (kind === "owner")) {
      return fail(kind === "owner" ? "This account is a staff account. Use the staff login." : "This account is an owner or admin account. Use the owner and admin login.")
    }

    let next = homeHref(me?.data?.pages ?? [])
    // An owner who cannot take orders yet (no dish or no table) continues the setup
    if (role === "OWNER") {
      const profile = await fetch("/api/restaurant/profile", { cache: "no-store" }).catch(() => null)
      const setup = profile?.ok ? (await profile.json().catch(() => null))?.data.setup : null
      if (setup && (!setup.dish || !setup.table)) next = "/admin/onboarding"
    }
    router.push(next)
    router.refresh()
  }

  const field =
    "h-11 w-full rounded-xl border border-transparent bg-white/80 px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900/20 focus:bg-white focus:outline-none focus:ring-4 focus:ring-zinc-900/5"
  const tab = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-center text-xs font-medium transition ${active ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900"}`

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-transparent px-4 py-10">
      <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="mb-8 h-auto w-32" />

      <div className="w-full max-w-md rounded-3xl border border-white/70 bg-white/45 p-6 sm:p-8">
        {/* Switch between the two logins */}
        <nav aria-label="Login type" className="mb-6 flex gap-1 rounded-xl bg-zinc-900/5 p-1">
          <Link href="/admin/login" aria-current={kind === "owner" ? "page" : undefined} className={tab(kind === "owner")}>
            Owner &amp; admin
          </Link>
          <Link href="/admin/staff-login" aria-current={kind === "staff" ? "page" : undefined} className={tab(kind === "staff")}>
            Staff
          </Link>
        </nav>

        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-white">
            <copy.icon className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="text-lg font-semibold leading-tight text-zinc-900">{copy.title}</h1>
            <p className="text-xs text-zinc-500">{copy.hint}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p role="alert" className="rounded-xl bg-red-100 px-3 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs text-zinc-600">Email</label>
            <input id="email" type="email" required autoComplete="email" placeholder="name@restaurant.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs text-zinc-600">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${field} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-black text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {isLoading ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</> : "Sign in"}
          </button>
        </form>
      </div>

      <p className="mt-6 text-[11px] text-zinc-500">Trouble signing in? Ask the restaurant owner.</p>
    </div>
  )
}

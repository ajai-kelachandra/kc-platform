"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"

export default function RestaurantLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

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
      await supabase.auth.signOut()
      setError(body?.error || "Could not open your restaurant.")
      setIsLoading(false)
      return
    }

    const me = await res.json().catch(() => null)
    let next = me?.data?.role === "KITCHEN" ? "/admin/kitchen" : "/admin/orders"
    // An owner who cannot take orders yet (no dish or no table) continues the setup
    if (me?.data?.role === "OWNER") {
      const profile = await fetch("/api/restaurant/profile", { cache: "no-store" }).catch(() => null)
      const setup = profile?.ok ? (await profile.json().catch(() => null))?.data.setup : null
      if (setup && (!setup.dish || !setup.table)) next = "/admin/onboarding"
    }
    router.push(next)
    router.refresh()
  }

  const field =
    "w-full h-10 rounded-lg border border-white bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900/20"

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4">
        <div className="flex flex-col items-center text-center">
          <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-36" />
          <h1 className="mt-3 text-base font-bold text-zinc-900">Restaurant Login</h1>
          <p className="text-[11px] text-zinc-400">For restaurant owners and staff</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-[11px] text-red-700">
              {error}
            </p>
          )}
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-zinc-700">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-zinc-700">Password</span>
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
          </label>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-10 rounded-lg bg-black text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-60"
          >
            {isLoading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  )
}

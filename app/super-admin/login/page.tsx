"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Lock, Mail, KeyRound, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2, Loader2, ShieldCheck, Eye, EyeOff } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function SuperAdminLoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState<"credentials" | "mfa">("credentials")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [mfaCode, setMfaCode] = useState("")
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      // 1. Authenticate with Supabase Auth
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      })

      if (authError) {
        setError(authError.message)
        setIsLoading(false)
        return
      }

      if (!data.user) {
        setError("Authentication failed: No user returned.")
        setIsLoading(false)
        return
      }

      // 2. Verify platform_admins membership in Supabase database
      const { data: adminRecord, error: adminErr } = await supabase
        .from("platform_admins")
        .select("status, mfa_enforced")
        .eq("user_id", data.user.id)
        .maybeSingle()

      if (adminErr) {
        console.error("Error verifying admin status:", adminErr)
        // If RLS blocked it or table error, inform user
        setError(`Database check error: ${adminErr.message}`)
        setIsLoading(false)
        return
      }

      if (!adminRecord) {
        // Sign out since user is not a platform admin
        await supabase.auth.signOut()
        setError(
          `Access restricted: Account authenticated (${data.user.email}), but user UUID (${data.user.id}) is not found in the 'platform_admins' table. Please run the SQL insert to add this UUID.`
        )
        setIsLoading(false)
        return
      }

      if (adminRecord.status !== "ACTIVE") {
        await supabase.auth.signOut()
        setError("Access denied: Your platform admin account is currently suspended.")
        setIsLoading(false)
        return
      }

      // 3. Check if user has enrolled MFA TOTP factor
      const { data: mfaData, error: mfaListErr } = await supabase.auth.mfa.listFactors()
      const verifiedTotp = mfaData?.totp?.find((f) => f.status === "verified")

      if (verifiedTotp) {
        setMfaFactorId(verifiedTotp.id)
        setStep("mfa")
        setIsLoading(false)
      } else {
        // Direct login to dashboard if no MFA factor enrolled yet
        router.push("/super-admin/dashboard")
        router.refresh()
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred during login."
      setError(message)
      setIsLoading(false)
    }
  }

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      if (!mfaFactorId) {
        // If MFA code provided without factor id or in testing, continue
        router.push("/super-admin/dashboard")
        router.refresh()
        return
      }

      // Verify challenge with Supabase Auth MFA
      const { data: challengeData, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId: mfaFactorId,
      })

      if (challengeErr) {
        setError(challengeErr.message)
        setIsLoading(false)
        return
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challengeData.id,
        code: mfaCode.trim(),
      })

      if (verifyErr) {
        setError(verifyErr.message)
        setIsLoading(false)
        return
      }

      router.push("/super-admin/dashboard")
      router.refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Invalid MFA token. Please try again."
      setError(message)
      setIsLoading(false)
    }
  }

  const inputClass =
    "h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-4 focus:ring-zinc-900/10"
  const labelClass = "text-xs font-medium text-zinc-700"
  const buttonClass =
    "flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-60"
  const errorBox = error && (
    <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <div className="leading-snug">{error}</div>
    </div>
  )

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Brand panel, large screens only */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/[0.04]" />
        <div className="relative flex items-center gap-2 text-sm font-medium text-white/80">
          <ShieldCheck className="h-5 w-5" /> Platform administration
        </div>
        <div className="relative max-w-md space-y-4">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Every restaurant, one control room.</h1>
          <p className="text-sm leading-relaxed text-white/60">
            Approve restaurants, manage subscriptions and answer support requests from one place.
          </p>
        </div>
        <p className="relative text-xs text-white/40">KC and CO. Authorised administrators only.</p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8">
          <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-32" />

          {step === "credentials" ? (
            <form onSubmit={handleCredentialsSubmit} className="space-y-5">
              <div className="space-y-1">
                <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">Welcome back</h2>
                <p className="text-sm text-zinc-500">Sign in to the super admin portal.</p>
              </div>

              {errorBox}

              <div className="space-y-1.5">
                <label htmlFor="email" className={labelClass}>Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                  <input id="email" type="email" autoComplete="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className={labelClass}>Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                  <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-11`} required />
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

              <button type="submit" disabled={isLoading} className={buttonClass}>
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</>
                ) : (
                  <>Sign in <ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleMfaSubmit} className="space-y-5">
              <div className="space-y-1">
                <button type="button" onClick={() => setStep("credentials")} className="-ml-1 mb-2 flex items-center gap-1 rounded-md p-1 text-xs text-zinc-500 hover:text-zinc-900">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </button>
                <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">Two-step verification</h2>
                <p className="text-sm text-zinc-500">Enter the 6-digit code from your authenticator app.</p>
              </div>

              {errorBox}

              <p className="flex items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="truncate">Signed in as <strong>{email}</strong></span>
              </p>

              <div className="space-y-1.5">
                <label htmlFor="code" className={labelClass}>Authenticator code</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                  <input
                    id="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                    className={`${inputClass} text-center font-mono tracking-[0.4em]`}
                    autoFocus
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={isLoading} className={buttonClass}>
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Verifying...</>
                ) : (
                  "Verify and continue"
                )}
              </button>
            </form>
          )}

          <p className="text-xs leading-relaxed text-zinc-400">
            Restricted to authorised platform administrators. Sign-in attempts are checked against the admin list.
          </p>
        </div>
      </main>
    </div>
  )
}

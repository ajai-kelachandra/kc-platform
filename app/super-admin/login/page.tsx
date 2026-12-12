"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Lock, Mail, KeyRound, ArrowRight, ArrowLeft, AlertCircle, CheckCircle2, Loader2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function SuperAdminLoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState<"credentials" | "mfa">("credentials")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 bg-[#f1f3f7]">
      <div className="w-full max-w-sm space-y-4">
        {/* Header Branding */}
        <div className="flex flex-col items-center space-y-2 text-center">
          <div className="flex flex-col items-center">
            <h1>
              <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-36" />
            </h1>
            <p className="text-[11px] font-medium text-zinc-400 mt-2">
              Multi-Tenant SaaS Administration
            </p>
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="rounded-full bg-white border border-zinc-200/80 px-2 py-0.5 text-[9px] font-bold text-zinc-600">
              Supabase Connected
            </span>
            <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D]">
              Auth Active
            </span>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-3xl bg-white p-6 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-4">
          {step === "credentials" ? (
            <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
              <div className="space-y-0.5">
                <h2 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Administrator Login</h2>
                <p className="text-[11px] text-zinc-400">Sign in with your registered Supabase Admin credentials</p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div className="leading-snug">{error}</div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Official Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="email"
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 text-xs text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 text-xs text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
                    required
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-8 rounded-xl bg-[#18181B] text-white text-xs font-semibold hover:bg-[#3F3F46] shadow-md shadow-[#18181B]/25 flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Authenticating...
                    </>
                  ) : (
                    <>
                      Sign In with Supabase <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleMfaSubmit} className="space-y-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep("credentials")}
                  className="p-1 -ml-1 text-zinc-400 hover:text-zinc-900 rounded-md"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h2 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Two-Factor Authentication</h2>
                  <p className="text-[10px] text-zinc-400">Enter the 6-digit TOTP code</p>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div className="leading-snug">{error}</div>
                </div>
              )}

              <div className="rounded-xl bg-zinc-50 p-2 border border-zinc-100 text-[10px] text-zinc-600 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Verified: <strong>{email}</strong></span>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">6-Digit Authenticator Token</label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full h-8 pl-8 pr-3 text-center tracking-widest text-sm font-mono rounded-xl border border-zinc-200/80 bg-zinc-50/50 text-zinc-800 focus:outline-none focus:ring-2 focus:ring-[#18181B]/30"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-8 rounded-xl bg-[#18181B] text-white text-xs font-semibold hover:bg-[#3F3F46] shadow-md shadow-[#18181B]/25 flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Authorizing...
                    </>
                  ) : (
                    "Verify & Access Super Admin"
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Security Notice */}
        <p className="text-center text-[10px] text-zinc-400 leading-normal">
          Restricted platform for authorized Super Administrators. Authenticated directly via Supabase Auth & PostgreSQL.
        </p>
      </div>
    </div>
  )
}

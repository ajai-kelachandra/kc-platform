"use client"

import { showAlert } from "@/components/ui/app-dialogs"
import { useEffect, useState } from "react"
import { Topbar } from "@/components/super-admin/layout/topbar"
import {
  User,
  ShieldCheck,
  KeyRound,
  Lock,
  Mail,
  Save,
  CheckCircle2,
  LogOut
} from "lucide-react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"

export default function SuperAdminProfilePage() {
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [userId, setUserId] = useState("")
  const [hasMfa, setHasMfa] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return
      setEmail(data.user.email ?? "")
      setUserId(data.user.id)
      setName(data.user.user_metadata?.full_name ?? "")
      setHasMfa(!!data.user.factors?.some((f) => f.status === "verified"))
    })
  }, [supabase])
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [isSaved, setIsSaved] = useState(false)

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ data: { full_name: name } })
    if (error) return showAlert(error.message)
    setIsSaved(true)
    setTimeout(() => setIsSaved(false), 3000)
  }

  const handlePasswordChange = async () => {
    const check = await supabase.auth.signInWithPassword({ email, password: currentPassword })
    if (check.error) return showAlert("Current password is not correct.")
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return showAlert(error.message)
    showAlert("Password updated.", "Done")
    setCurrentPassword("")
    setNewPassword("")
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/super-admin/login")
    router.refresh()
  }

  return (
    <div className="space-y-4 pb-6 max-w-4xl">
      <Topbar
        title="Admin Profile"
        breadcrumb={[
          { label: "Super Admin", href: "/super-admin/dashboard" },
          { label: "Profile" }
        ]}
      />

      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 tracking-tight">
            Administrator Profile & Session
          </h2>
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5">
            Personal identity credentials, MFA authenticator status, and password updates
          </p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-full bg-red-50 text-red-600 px-3.5 py-1.5 text-xs font-semibold hover:bg-red-100 flex items-center gap-1.5"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {isSaved && (
        <div className="flex items-center gap-2 p-3 text-xs text-[#15803D] bg-[#DCFCE7] rounded-2xl">
          <CheckCircle2 className="h-4 w-4" />
          Profile updated successfully.
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        {/* Left Profile Avatar Card */}
        <div className="rounded-3xl bg-white p-6 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 flex flex-col items-center text-center space-y-3">
          <div className="h-16 w-16 rounded-full bg-[#18181B] text-white flex items-center justify-center font-black text-lg shadow-md shadow-[#18181B]/30">
            {(name || email).slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h3 className="font-bold text-zinc-900 text-sm">{name}</h3>
            <p className="text-[10px] text-zinc-400 mt-0.5">{email}</p>
          </div>
          <div className="flex flex-col gap-1 w-full pt-2">
            <span className="rounded-full bg-[#F4F4F5] text-[#18181B] text-[9px] font-bold py-1 text-center">
              Platform Administrator
            </span>
            <span className="rounded-full bg-[#DCFCE7] text-[#15803D] text-[9px] font-bold py-1 text-center flex items-center justify-center gap-1">
              <ShieldCheck className="h-3 w-3" />
              {hasMfa ? "MFA Active" : "MFA Not Set Up"}
            </span>
          </div>
          <p className="text-[9px] text-zinc-400 pt-3 border-t border-zinc-100 w-full font-mono">
            ID: {userId}
          </p>
        </div>

        {/* Right Forms */}
        <div className="md:col-span-2 space-y-4">
          <form onSubmit={handleUpdate}>
            <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
              <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Account Information</h3>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Full Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-700">Official Email (Immutable)</label>
                  <input
                    value={email}
                    disabled
                    className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-100/70 text-xs text-zinc-400 cursor-not-allowed"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="rounded-full bg-[#18181B] px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#3F3F46]"
                >
                  Save Profile
                </button>
              </div>
            </div>
          </form>

          {/* Password */}
          <div className="rounded-3xl bg-white p-5 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] border border-zinc-100/80 space-y-3">
            <h3 className="text-xs font-bold text-zinc-900 uppercase tracking-wider">Update Password</h3>
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-700">Current Password</label>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-zinc-700">New Password</label>
                <input
                  type="password"
                  placeholder="Minimum 12 characters..."
                    minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-8 rounded-xl border border-zinc-200/80 px-3 bg-zinc-50/50 text-xs"
                />
              </div>
            </div>
            <div className="pt-2 flex justify-end">
              <button
                disabled={!currentPassword || !newPassword}
                onClick={handlePasswordChange}
                className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 hover:bg-zinc-800"
              >
                Update Password
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

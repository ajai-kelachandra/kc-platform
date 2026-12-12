"use client"

import { useCallback, useEffect, useState } from "react"

type Member = { email: string; role: string; status: string }

export function OwnerAccess({ restaurantId, ownerEmail }: { restaurantId: string; ownerEmail: string }) {
  const [members, setMembers] = useState<Member[]>([])
  const [email, setEmail] = useState(ownerEmail)
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const load = useCallback(() => {
    return fetch(`/api/platform/restaurants/${restaurantId}/owner`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json()
        if (!res.ok) throw new Error(body.error)
        setMembers(body.members)
      })
      .catch((err: Error) => setMessage({ text: err.message, ok: false }))
  }, [restaurantId])

  useEffect(() => {
    load()
  }, [load])

  const link = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setMessage(null)
    const res = await fetch(`/api/platform/restaurants/${restaurantId}/owner`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
    const body = await res.json().catch(() => ({}))
    if (res.ok) {
      await load()
      setMessage({ text: "Owner can now sign in at /admin/login.", ok: true })
    } else {
      setMessage({ text: body.error || "Could not add the owner", ok: false })
    }
    setIsSaving(false)
  }

  return (
    <div className="rounded-3xl bg-white p-5 border border-zinc-100/80 shadow-[0_4px_25px_-4px_rgba(0,0,0,0.03)] space-y-3">
      <div>
        <h3 className="text-sm font-bold text-zinc-900">Owner Login</h3>
        <p className="text-[11px] text-zinc-400 mt-0.5">
          First create the user in Supabase under Authentication → Users, then link the email here.
        </p>
      </div>

      {members.map((m) => (
        <p key={m.email} className="text-xs text-zinc-700">
          {m.email} <span className="text-zinc-400">· {m.role} · {m.status}</span>
        </p>
      ))}

      <form onSubmit={link} className="flex flex-wrap gap-2">
        <input
          type="email"
          required
          aria-label="Owner email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-9 w-full sm:w-72 rounded-full border border-zinc-200/80 bg-zinc-50/50 px-3 text-xs"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="h-9 rounded-full bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#3F3F46] disabled:opacity-60"
        >
          {isSaving ? "Linking..." : "Link owner"}
        </button>
      </form>

      {message && (
        <p role="status" className={`text-[11px] ${message.ok ? "text-emerald-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  )
}

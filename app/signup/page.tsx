"use client"

import { useState } from "react"
import Link from "next/link"
import { Check } from "lucide-react"

// Where new signups are sent, with the country code and no "+"
const WHATSAPP_NUMBER = "917034173107"

const NEXT_STEPS = [
  "Send us your details on WhatsApp",
  "Our team contacts you",
  "We set up your restaurant and login",
]

const FIELDS = [
  { name: "restaurant", label: "Restaurant name", type: "text", autoComplete: "organization" },
  { name: "owner", label: "Your name", type: "text", autoComplete: "name" },
  { name: "phone", label: "Phone number", type: "tel", autoComplete: "tel" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "address", label: "Restaurant address", type: "text", autoComplete: "street-address" },
]

/** What is wrong with a value, or an empty string when it is fine. */
function check(name: string, value: string) {
  if (!value) return "This field is required."
  if (name === "restaurant" && (value.length < 2 || !/\p{L}/u.test(value))) return "Enter your restaurant's name."
  if (name === "owner" && !/^\p{L}[\p{L}\p{M} .'-]+$/u.test(value)) return "Enter your name using letters only."
  if (name === "phone" && digits(value).length !== 10) return "Enter a 10-digit phone number."
  if (name === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(value)) return "Enter a valid email, like name@example.com."
  if (name === "address" && value.length < 10) return "Enter the full address, with area and city."
  return ""
}

/** Keeps only the 10 digits, also when a number is pasted with +91 or a leading 0. */
function digits(value: string) {
  let d = value.replace(/\D/g, "")
  if (d.length >= 12 && d.startsWith("91")) d = d.slice(2)
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1)
  return d.slice(0, 10)
}

export default function SignUpPage() {
  const [link, setLink] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const value = (name: string) => String(form.get(name) ?? "").trim()
    const found = Object.fromEntries(FIELDS.map((f) => [f.name, check(f.name, value(f.name))]))
    setErrors(found)
    const firstWrong = FIELDS.find((f) => found[f.name])
    if (firstWrong) {
      setLink(null)
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${firstWrong.name}"]`)?.focus()
      return
    }
    const lines = FIELDS.map((f) => `${f.label}: ${f.name === "phone" ? "+91 " + value(f.name).replace(/\D/g, "").slice(-10) : value(f.name)}`)
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(["New signup for KC and CO", "", ...lines].join("\n"))}`
    setLink(url)
    window.open(url, "_blank", "noopener,noreferrer")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#F6F5F2] p-3 text-[#111113]">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white lg:grid-cols-[0.9fr_1.1fr]">
        {/* What happens after signing up, over the same photo as the home page */}
        <aside className="relative hidden lg:flex flex-col justify-end overflow-hidden bg-[#111113] px-6 py-10 text-white sm:px-10">
          <img src="/hero-dining.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-bottom opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/70 to-[#111113]/20" />
          <div className="relative">
            <h2 className="text-3xl font-medium leading-tight tracking-tight">Bring table ordering to your restaurant</h2>
            <ol className="mt-6 space-y-3">
              {NEXT_STEPS.map((step) => (
                <li key={step} className="flex items-center gap-3 text-sm text-white/80">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#C8A96A] text-[#111113]">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </aside>

        <main className="px-5 py-5 sm:px-10 sm:py-6">
          <Link href="/" className="inline-block">
            <img src="/kc-and-co-logo.png" alt="KC and CO" width={800} height={204} className="h-auto w-24" />
          </Link>
          <h1 className="mt-3 text-xl font-medium tracking-tight">Sign up your restaurant</h1>
          <p className="mt-1 text-sm text-[#111113]/60">It takes less than a minute.</p>

          {link && (
            <div role="status" className="mt-3 space-y-0.5 rounded-2xl border border-[#C8A96A] bg-[#C8A96A]/15 px-4 py-2 text-xs">
              <p className="text-sm font-semibold">One more step: press Send in WhatsApp</p>
              <p>Once your message is sent, our team will contact you soon.</p>
              <p>
                WhatsApp did not open?{" "}
                <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                  Open it here
                </a>
              </p>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} onChange={() => setLink(null)} className="mt-4 grid gap-3 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <label key={f.name} className={`block space-y-1 ${f.name !== "owner" && f.name !== "phone" ? "sm:col-span-2" : ""}`}>
                <span className="text-xs text-[#111113]/70">{f.label}</span>
                {/* The border is on this box, so that +91 sits inside it */}
                <span className={`flex items-center overflow-hidden rounded-xl border bg-white ${errors[f.name] ? "border-red-500" : "border-[#111113]/20 focus-within:border-[#C8A96A]"}`}>
                  {f.type === "tel" && <span className="border-r border-[#111113]/15 pl-3.5 pr-2.5 text-sm text-[#111113]/70">+91</span>}
                  <input
                    name={f.name}
                    type={f.type}
                    inputMode={f.type === "tel" ? "tel" : undefined}
                    autoComplete={f.autoComplete}
                    required
                    maxLength={f.name === "address" ? 300 : f.type === "tel" ? 16 : 100}
                    aria-invalid={!!errors[f.name]}
                    aria-describedby={errors[f.name] ? `${f.name}-error` : undefined}
                    // Checked when leaving the field
                    onBlur={(e) => e.target.value && setErrors((old) => ({ ...old, [f.name]: check(f.name, e.target.value.trim()) }))}
                    onChange={(e) => {
                      if (f.type === "tel") e.target.value = digits(e.target.value)
                      // The error goes away as soon as they start correcting it
                      if (errors[f.name]) setErrors((old) => ({ ...old, [f.name]: "" }))
                    }}
                    className={`h-10 w-full min-w-0 bg-transparent px-3.5 text-sm focus:outline-none ${f.type === "tel" ? "pl-2.5" : ""}`}
                  />
                </span>
                {errors[f.name] && (
                  <span id={`${f.name}-error`} className="block text-xs text-red-600">
                    {errors[f.name]}
                  </span>
                )}
              </label>
            ))}
            <button type="submit" className="h-11 rounded-full bg-[#111113] text-sm font-medium text-white transition-colors hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8A96A] sm:col-span-2">
              Sign up
            </button>
          </form>

          <p className="mt-3 text-center text-xs text-[#111113]/60">
            Already have an account?{" "}
            <Link href="/admin/login" className="font-medium text-[#111113] underline">
              Restaurant login
            </Link>
          </p>
        </main>
      </div>
    </div>
  )
}

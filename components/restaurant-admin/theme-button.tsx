"use client"

import { Moon, Sun } from "lucide-react"

/** Switches the admin between light and dark. */
export function ThemeButton({ theme, onToggle }: { theme: "light" | "dark"; onToggle: () => void }) {
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  return (
    <button onClick={onToggle} title={label} aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/55 text-zinc-700 hover:bg-white">
      {theme === "dark" ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
    </button>
  )
}

"use client"

import { useCallback, useEffect, useState } from "react"

export type AdminTheme = "light" | "dark"
const KEY = "admin-theme"

const read = (): AdminTheme => {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light"
  } catch {
    return "light"
  }
}

const apply = (theme: AdminTheme) => {
  if (theme === "dark") document.documentElement.dataset.adminTheme = "dark"
  else delete document.documentElement.dataset.adminTheme
}

/** Light or dark for the restaurant admin only. The choice is kept in this browser. */
export function useAdminTheme() {
  const [theme, setTheme] = useState<AdminTheme>("light")

  useEffect(() => {
    const saved = read()
    setTheme(saved)
    apply(saved)
    // Other pages (the guest menu, the super admin) keep their own look
    return () => apply("light")
  }, [])

  const toggle = useCallback(() => {
    const next: AdminTheme = theme === "dark" ? "light" : "dark"
    setTheme(next)
    apply(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {}
  }, [theme])

  return { theme, toggle }
}

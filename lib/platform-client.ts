"use client"

import { showAlert } from "@/components/ui/app-dialogs"
import { createClient } from "@/lib/supabase/client"
import { useCallback, useEffect, useState } from "react"

async function readJson(res: Response) {
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) throw new Error(body?.error || `Request failed (${res.status})`)
  return body
}

// The last answer for each resource, kept in this tab's memory so a screen opened again shows it at once
const cache = new Map<string, unknown>()

// Forgotten on sign-out or when someone else signs in, so one admin never sees another's copy
if (typeof window !== "undefined") {
  let owner: string | undefined
  createClient().auth.onAuthStateChange((_event, session) => {
    const user = session?.user.id
    if (user !== owner) cache.clear()
    owner = user
  })
}

/**
 * Loads one Super Admin resource. The last answer, or else `initial`, is shown while it is fetched again.
 * A null resource loads nothing, for a screen that was already given the data.
 */
export function usePlatformData<T>(resource: string | null, initial: T) {
  const [data, setData] = useState<T>(() => (resource && cache.has(resource) ? (cache.get(resource) as T) : initial))
  const [loading, setLoading] = useState(() => !!resource && !cache.has(resource))
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!resource) return
    try {
      const res = await fetch(`/api/platform/data/${resource}`, { cache: "no-store" })
      // Access was lost, so the saved copy must not be shown again
      if (res.status === 401 || res.status === 403) cache.delete(resource)
      const body = await readJson(res)
      cache.set(resource, body.data)
      // The overview holds other screens' lists too, so they open with data already there
      if (resource === "overview") {
        for (const [name, part] of Object.entries(body.data as Record<string, { data: unknown }>)) {
          if (part.data) cache.set(name, part.data)
        }
      }
      setData(body.data as T)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load data")
    } finally {
      setLoading(false)
    }
  }, [resource])

  useEffect(() => {
    reload()
  }, [reload])

  return { data, loading, error, reload }
}

async function post(url: string, payload: Record<string, unknown>) {
  await readJson(
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  )
}

/** Resolves to true only when the server confirms the change; otherwise shows the reason. */
async function confirmWrite(write: () => Promise<void>) {
  try {
    await write()
    return true
  } catch (err) {
    showAlert(err instanceof Error ? err.message : "The action failed", "Not saved")
    return false
  }
}

export function runAction(action: string, payload: Record<string, unknown> = {}) {
  return confirmWrite(() => post("/api/platform/actions", { ...payload, action }))
}

export function runRestaurantAction(id: string, action: string, reason: string) {
  if (action === "close") return runAction("restaurant.close", { id, reason })
  return confirmWrite(() => post(`/api/platform/restaurants/${id}/${action}`, { reason }))
}

export function downloadCsv(filename: string, records: Record<string, unknown>[]) {
  if (!records.length) return void showAlert("There is nothing to export yet.")
  const headers = Object.keys(records[0])
  const cell = (value: unknown) => {
    let text = String(value ?? "")
    // Stop spreadsheet apps from running a value as a formula
    if (/^[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replace(/"/g, '""')}"`
  }
  const csv = [headers.join(","), ...records.map((r) => headers.map((h) => cell(r[h])).join(","))].join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

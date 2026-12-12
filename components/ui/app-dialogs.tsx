"use client"

// In-app replacements for the browser's alert, confirm and prompt boxes.
// Call showAlert / showConfirm / showPrompt anywhere; <AppDialogs /> draws them.

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type Request = {
  type: "alert" | "confirm" | "prompt"
  title: string
  message: string
  value?: string
  danger?: boolean
  resolve: (result: string | null) => void
}

let show: ((request: Request) => void) | null = null
const queue: Request[] = []

function open(request: Omit<Request, "resolve">) {
  return new Promise<string | null>((resolve) => {
    const full = { ...request, resolve }
    if (show) show(full)
    else queue.push(full)
  })
}

export async function showAlert(message: string, title = "Notice") {
  await open({ type: "alert", title, message })
}

export async function showConfirm(message: string, options: { title?: string; danger?: boolean } = {}) {
  const result = await open({ type: "confirm", title: options.title ?? "Please confirm", message, danger: options.danger })
  return result !== null
}

/** Resolves to the typed text, or null if cancelled */
export function showPrompt(message: string, value = "") {
  return open({ type: "prompt", title: message, message: "", value })
}

export function AppDialogs() {
  const [requests, setRequests] = useState<Request[]>([])
  const [text, setText] = useState("")
  const current = requests[0]

  useEffect(() => {
    show = (request) => setRequests((list) => [...list, request])
    queue.splice(0).forEach(show)
    return () => {
      show = null
    }
  }, [])

  useEffect(() => {
    setText(current?.value ?? "")
  }, [current])

  if (!current) return null

  const close = (result: string | null) => {
    current.resolve(result)
    setRequests((list) => list.slice(1))
  }

  return (
    <Dialog open onOpenChange={() => close(null)}>
      <DialogContent className="sm:max-w-sm rounded-3xl p-6 border-zinc-100">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            close(current.type === "prompt" ? text : "ok")
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">{current.title}</DialogTitle>
            <DialogDescription className={current.message ? "text-xs text-zinc-500" : "sr-only"}>
              {current.message || current.title}
            </DialogDescription>
          </DialogHeader>

          {current.type === "prompt" && (
            <input
              autoFocus
              required
              aria-label={current.title}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full h-9 rounded-xl border border-zinc-200/80 bg-zinc-50/50 px-3 text-xs"
            />
          )}

          <div className="flex justify-end gap-2">
            {current.type !== "alert" && (
              <button type="button" onClick={() => close(null)} className="rounded-full px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
                Cancel
              </button>
            )}
            <button
              type="submit"
              className={`rounded-full px-5 py-2 text-xs font-semibold text-white ${current.danger ? "bg-red-600 hover:bg-red-700" : "bg-[#2E3459] hover:bg-[#232846]"}`}
            >
              {current.type === "confirm" ? "Confirm" : current.type === "prompt" ? "Save" : "OK"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

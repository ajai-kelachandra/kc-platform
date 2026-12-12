"use client"

import { useState } from "react"
import { BUTTON, FIELD } from "@/components/restaurant-admin/ui"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

/** onAdd returns true when the table was saved. */
export function AddTableDialog({ open, onOpenChange, isSaving, onAdd }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSaving: boolean
  onAdd: (number: string, seats: number) => Promise<boolean>
}) {
  const [number, setNumber] = useState("")
  const [seats, setSeats] = useState("4")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await onAdd(number, Number(seats))) {
      setNumber("")
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm rounded-xl p-6 border-zinc-100">
        <form onSubmit={submit} className="space-y-3">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-zinc-900">Add table</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500">Give each table its own number.</DialogDescription>
          </DialogHeader>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-zinc-700">Table number</span>
            <input required maxLength={50} value={number} onChange={(e) => setNumber(e.target.value)} className={FIELD} />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-zinc-700">Seats</span>
            <input type="number" required min={1} max={20} value={seats} onChange={(e) => setSeats(e.target.value)} className={FIELD} />
          </label>
          <button type="submit" disabled={isSaving} className={BUTTON}>{isSaving ? "Adding..." : "Add table"}</button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

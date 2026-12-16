"use client"

import { fetchTables } from "@/lib/tables-feed"
import { usePolling } from "@/lib/use-polling"
import { useLive } from "@/lib/use-live"
import { useCallback, useEffect, useState } from "react"
import { Armchair, Download, Plus, Printer, QrCode, RefreshCw, Trash2, Users, UserCheck } from "lucide-react"
import QRCode from "qrcode"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { useRestaurant, useSearch } from "@/components/restaurant-admin/layout/shell"
import { AddTableDialog } from "@/components/restaurant-admin/add-table-dialog"
import { printTableQrs, tableLink } from "@/components/restaurant-admin/table-qr"
import { BUTTON, PANEL, SOFT, Stats } from "@/components/restaurant-admin/ui"
import { showAlert, showConfirm } from "@/components/ui/app-dialogs"

type Table = { id: string; number: string; seats: number; openedAt: string | null; token: string }

const ICON = "flex h-8 w-8 items-center justify-center rounded-lg bg-white/70 text-zinc-600 hover:bg-white disabled:opacity-50"

function QrImage({ token, number }: { token: string; number: string }) {
  const [image, setImage] = useState("")
  useEffect(() => {
    QRCode.toDataURL(tableLink(token), { width: 320, margin: 1 }).then(setImage)
  }, [token])
  return (
    <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-white p-2">
      {image && <img src={image} alt={`QR code for table ${number}`} className="h-full w-full" />}
    </div>
  )
}

async function download(table: Table) {
  const link = document.createElement("a")
  link.href = await QRCode.toDataURL(tableLink(table.token), { width: 1000, margin: 2 })
  link.download = `table-${table.number}-qr.png`
  link.click()
}

export default function RestaurantTablesPage() {
  const restaurant = useRestaurant()
  const canManage = ["OWNER", "ADMIN", "MANAGER"].includes(restaurant?.role ?? "")
  const search = useSearch().trim().toLowerCase()

  const [tables, setTables] = useState<Table[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const load = useCallback((force = false) => {
    return fetchTables(force)
      .then(({ ok, body }) => {
        if (!ok) throw new Error(body?.error)
        setTables(body.data)
        setError(null)
        setLoaded(true)
      })
      .catch((err: Error) => setError(err.message || "Could not load tables"))
  }, [])

  // Only while the page is on screen; the order alerts keep watching in the background
  const live = useLive(restaurant ? `restaurant:${restaurant.restaurant.id}` : null, () => load())
  usePolling(() => load(), live ? 30000 : 15000)

  const send = async (payload: Record<string, unknown>) => {
    setIsSaving(true)
    try {
      const res = await fetch("/api/restaurant/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const body = await res.json().catch(() => null)
      await load(true)
      if (!res.ok) showAlert(body?.error || "The change could not be saved", "Not saved")
      return res.ok
    } finally {
      setIsSaving(false)
    }
  }

  const renewCode = async (table: Table) => {
    const sure = await showConfirm(
      `Make a new code for table ${table.number}? The printed code will stop working and you will need to print the new one.`,
      { danger: true }
    )
    if (sure) send({ action: "renewQr", id: table.id })
  }

  const remove = async (table: Table) => {
    if (await showConfirm(`Remove table ${table.number}?`, { danger: true })) send({ action: "removeTable", id: table.id })
  }

  const print = (list: Table[]) => printTableQrs(restaurant?.restaurant.name ?? "", list)
  const visible = tables.filter((t) => !search || `table ${t.number}`.toLowerCase().includes(search))
  const inSession = tables.filter((t) => t.openedAt).length

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Tables & QR" subtitle="Print a code for each table. Guests scan it to see the menu and order.">
        {tables.length > 0 && (
          <button onClick={() => print(tables)} className={SOFT}>
            <Printer className="h-3.5 w-3.5" /> Print all codes
          </button>
        )}
        {canManage && (
          <button onClick={() => setAdding(true)} className={BUTTON}>
            <Plus className="h-3.5 w-3.5" /> Add table
          </button>
        )}
      </RestaurantTopbar>

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-3 py-2 text-xs text-red-700">
          Could not load tables: {error}
        </p>
      )}

      <Stats
        items={[
          { label: "Total tables", value: tables.length, icon: QrCode },
          { label: "Total seats", value: tables.reduce((sum, t) => sum + t.seats, 0), icon: Armchair },
          { label: "In session", value: inSession, icon: Users },
          { label: "Free", value: tables.length - inSession, icon: UserCheck },
        ]}
      />

      {loaded && visible.length === 0 && (
        <p className={`${PANEL} py-10 text-center text-xs text-zinc-500`}>
          {tables.length === 0 ? "No tables yet. Click Add table to create your first one." : "No tables match your search."}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {visible.map((table) => (
          <article key={table.id} className={`${PANEL} !p-3 space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm text-zinc-900">Table {table.number}</h2>
                <p className="text-[11px] text-zinc-500">{table.seats} seats</p>
              </div>
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${table.openedAt ? "bg-emerald-100 text-emerald-700" : "bg-white text-zinc-500"}`}>
                {table.openedAt ? "In session" : "Free"}
              </span>
            </div>

            <a href={`/t/${table.token}`} target="_blank" rel="noreferrer" title="Open the guest menu" className="block">
              <QrImage token={table.token} number={table.number} />
            </a>

            <div className="flex gap-1.5">
              <button onClick={() => print([table])} className={`${BUTTON} flex-1 !px-2`}>
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button onClick={() => download(table)} title="Download" aria-label={`Download the code for table ${table.number}`} className={ICON}>
                <Download className="h-3.5 w-3.5" />
              </button>
              {canManage && (
                <>
                  <button disabled={isSaving} onClick={() => renewCode(table)} title="New code" aria-label={`Make a new code for table ${table.number}`} className={ICON}>
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button disabled={isSaving} onClick={() => remove(table)} title="Remove table" aria-label={`Remove table ${table.number}`} className={`${ICON} hover:text-red-600`}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      <AddTableDialog open={adding} onOpenChange={setAdding} isSaving={isSaving} onAdd={(number, seats) => send({ action: "addTable", number, seats })} />
    </div>
  )
}

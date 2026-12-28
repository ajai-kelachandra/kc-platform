"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { Check, Copy, ExternalLink } from "lucide-react"
import { showAlert, showConfirm } from "@/components/ui/app-dialogs"

// Printed codes are permanent, so they should use the site's public address
const baseUrl = () => process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || window.location.origin
export const tableLink = (token: string) => `${baseUrl()}/t/${token}`
// Addresses that only work on this computer or this network
const isPrivate = () =>
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(new URL(baseUrl()).hostname)

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

// One card per table: restaurant logo on top, the code in the middle, the KC and CO logo small at the bottom
const PRINT_CSS = `
  @page { margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "Google Sans", "Segoe UI", Roboto, sans-serif; margin: 0; padding: 12px; color: #18181b; }
  main { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
  .card { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 22px 20px 16px; border: 1px solid #d4d4d8; border-radius: 18px; break-inside: avoid; background: #fff; }
  .top { height: 56px; display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
  .logo { max-height: 56px; max-width: 170px; object-fit: contain; }
  .name { margin: 0; font-size: 22px; font-weight: 700; }
  h1 { margin: 0; font-size: 21px; line-height: 1.2; font-weight: 700; }
  .sub { margin: 6px 0 16px; font-size: 12px; color: #52525b; }
  .frame { position: relative; padding: 12px; }
  .qr { display: block; width: 190px; height: 190px; }
  .c { position: absolute; width: 22px; height: 22px; border: 0 solid #18181b; }
  .tl { top: 0; left: 0; border-top-width: 3px; border-left-width: 3px; border-top-left-radius: 8px; }
  .tr { top: 0; right: 0; border-top-width: 3px; border-right-width: 3px; border-top-right-radius: 8px; }
  .bl { bottom: 0; left: 0; border-bottom-width: 3px; border-left-width: 3px; border-bottom-left-radius: 8px; }
  .br { bottom: 0; right: 0; border-bottom-width: 3px; border-right-width: 3px; border-bottom-right-radius: 8px; }
  .table { margin: 12px 0 0; padding: 5px 18px; border-radius: 999px; background: #18181b; color: #fff; font-size: 15px; font-weight: 600; }
  .how { margin: 12px 8px 0; font-size: 11px; line-height: 1.5; color: #52525b; }
  .foot { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; margin-top: 16px; padding-top: 10px; border-top: 1px dashed #d4d4d8; font-size: 9px; color: #71717a; }
  .brand { height: 16px; width: auto; }
`

export async function printTableQrs(restaurantName: string, tables: { number: string; token: string }[]) {
  if (
    isPrivate() &&
    !(await showConfirm(
      `These codes will point to ${baseUrl()}, which only works on your own computer or network. Print them for testing only?`
    ))
  ) return

  const page = window.open("", "_blank")
  if (!page) return showAlert("Allow pop-ups for this site, then try again.", "Could not open the print page")

  const doc = page.document
  doc.title = "Table QR codes"
  const style = doc.createElement("style")
  style.textContent = PRINT_CSS
  doc.head.append(style)

  // The restaurant logo, if it has one. Without it the name is printed instead.
  const logo = await fetch("/api/restaurant/images", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => (body?.data?.logo as string | null) ?? null)
    .catch(() => null)
  const brand = `${window.location.origin}/kc-and-co-logo.png`

  const sheet = doc.createElement("main")
  const loading: Promise<unknown>[] = []
  for (const table of tables) {
    const qr = await QRCode.toDataURL(tableLink(table.token), { width: 660, margin: 1 })
    const card = doc.createElement("section")
    card.className = "card"
    card.innerHTML = `
      <div class="top">${logo ? `<img class="logo" src="${esc(logo)}" alt="" />` : `<p class="name">${esc(restaurantName)}</p>`}</div>
      <h1>Scan, order and enjoy</h1>
      <p class="sub">Browse our menu and order right from your table</p>
      <div class="frame">
        <i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>
        <img class="qr" src="${qr}" alt="" />
      </div>
      <p class="table">Table ${esc(table.number)}</p>
      <p class="how">Open your phone camera, point it at the code and tap the link. Pick your dishes and place your order. We will bring it to your table.</p>
      <div class="foot"><img class="brand" src="${esc(brand)}" alt="KC and CO" /></div>`
    sheet.append(card)
  }
  doc.body.append(sheet)
  for (const image of Array.from(doc.images)) loading.push(image.decode().catch(() => null))
  await Promise.all(loading)
  page.focus()
  page.print()
}

export function TableQr({ token, tableNumber }: { token: string; tableNumber: string }) {
  const [image, setImage] = useState("")
  const [link, setLink] = useState("")
  const [copiedLink, setCopiedLink] = useState("")

  useEffect(() => {
    setLink(tableLink(token))
    QRCode.toDataURL(tableLink(token), { width: 440, margin: 1 }).then(setImage)
  }, [token])

  const copy = () =>
    navigator.clipboard
      .writeText(link)
      .then(() => setCopiedLink(link))
      .catch(() => showAlert(link, "Copy this link"))
  const copied = !!link && copiedLink === link

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-[#ECE9E7] p-3">
      {/* The frame stays white in dark mode too, so phones can read the code */}
      <div className="flex h-[148px] w-[148px] shrink-0 items-center justify-center rounded-xl bg-[#fff] shadow-sm">
        {image && <img src={image} alt={`QR code for table ${tableNumber}`} width={135} height={135} />}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-sm font-bold text-zinc-900">Scan to order</p>
          <p className="text-[11px] text-zinc-500">Table {tableNumber}&apos;s permanent code.</p>
        </div>
        <a href={link} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-black px-3 py-2 text-[11px] font-semibold text-white">
          <ExternalLink className="h-3.5 w-3.5" /> Open menu
        </a>
        <button type="button" onClick={copy} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-[11px] font-semibold text-zinc-700">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  )
}

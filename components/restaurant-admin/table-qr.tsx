"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { showAlert, showConfirm } from "@/components/ui/app-dialogs"

// Printed codes are permanent, so they should use the site's public address
const baseUrl = () => process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || window.location.origin
export const tableLink = (token: string) => `${baseUrl()}/t/${token}`
// Addresses that only work on this computer or this network
const isPrivate = () =>
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(new URL(baseUrl()).hostname)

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
  style.textContent = `
    body { font-family: sans-serif; margin: 0; padding: 16px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    figure { margin: 0; padding: 20px; border: 1px dashed #999; border-radius: 12px; text-align: center; break-inside: avoid; }
    img { width: 220px; height: 220px; }
    h1 { font-size: 18px; margin: 0 0 8px; } h2 { font-size: 26px; margin: 8px 0 2px; } p { font-size: 12px; margin: 0; }
  `
  doc.head.append(style)

  const loading: Promise<unknown>[] = []
  for (const table of tables) {
    const card = doc.createElement("figure")
    const add = (tag: string, text: string) => {
      const el = doc.createElement(tag)
      el.textContent = text
      card.append(el)
    }
    add("h1", restaurantName)
    const image = doc.createElement("img")
    image.src = await QRCode.toDataURL(tableLink(table.token), { width: 660, margin: 1 })
    loading.push(image.decode().catch(() => null))
    card.append(image)
    add("h2", `Table ${table.number}`)
    add("p", "Scan to see the menu and order")
    doc.body.append(card)
  }
  await Promise.all(loading)
  page.focus()
  page.print()
}

export function TableQr({ token, tableNumber }: { token: string; tableNumber: string }) {
  const [image, setImage] = useState("")
  const [link, setLink] = useState("")

  useEffect(() => {
    setLink(tableLink(token))
    QRCode.toDataURL(tableLink(token), { width: 440, margin: 1 }).then(setImage)
  }, [token])

  return (
    <div className="flex flex-col items-center gap-1 text-center">
      {image && <img src={image} alt={`QR code for table ${tableNumber}`} width={180} height={180} />}
      <p className="text-[11px] text-zinc-500">This table&apos;s permanent code.</p>
      <a href={link} target="_blank" rel="noreferrer" className="break-all text-[10px] text-zinc-700 underline">
        {link}
      </a>
    </div>
  )
}

export type Kot = {
  restaurant: string
  table: string
  number?: number | null
  createdAt?: string | null
  notes?: string | null
  items: { name: string; quantity: number }[]
}

/**
 * Prints a kitchen order ticket for one order, sized for a narrow receipt printer but fine on A4.
 * It prints from a hidden frame, so it is not stopped by pop-up blockers and opens no extra tab.
 */
export function printKot(kot: Kot) {
  const frame = document.createElement("iframe")
  frame.setAttribute("aria-hidden", "true")
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"
  document.body.append(frame)

  const doc = frame.contentDocument
  const win = frame.contentWindow
  if (!doc || !win) return frame.remove()

  doc.title = `Kitchen ticket, table ${kot.table}`
  const style = doc.createElement("style")
  style.textContent = `
    @page { margin: 3mm; }
    body { font-family: sans-serif; margin: 0; padding: 2mm; width: 72mm; color: #000; }
    .small { font-size: 11px; color: #444; margin: 0; }
    .head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .table { font-size: 30px; font-weight: bold; margin: 2px 0; }
    hr { border: 0; border-top: 2px dashed #000; margin: 6px 0; }
    .item { display: flex; gap: 8px; font-size: 18px; margin: 5px 0; line-height: 1.2; }
    .qty { font-weight: bold; min-width: 34px; }
    .note { border: 2px solid #000; padding: 4px 6px; margin-top: 6px; font-size: 14px; font-weight: bold; }
  `
  doc.head.append(style)

  // Text is added as text, never as HTML, so a dish name or note cannot change the page
  const add = (tag: string, text: string, className = "", parent: HTMLElement = doc.body) => {
    const el = doc.createElement(tag)
    el.textContent = text
    if (className) el.className = className
    parent.append(el)
    return el
  }

  const time = kot.createdAt ? new Date(kot.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : ""
  add("p", kot.restaurant, "small")
  const head = doc.createElement("div")
  head.className = "head"
  add("div", `Table ${kot.table}`, "table", head)
  add("div", [kot.number ? `Order ${kot.number}` : "", time].filter(Boolean).join("  "), "small", head)
  doc.body.append(head)
  doc.body.append(doc.createElement("hr"))

  for (const item of kot.items) {
    const row = doc.createElement("div")
    row.className = "item"
    add("span", `${item.quantity} ×`, "qty", row)
    add("span", item.name, "", row)
    doc.body.append(row)
  }
  if (kot.notes) add("div", `NOTE: ${kot.notes}`, "note")
  doc.body.append(doc.createElement("hr"))
  add("p", `Printed ${new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`, "small")

  const cleanUp = () => setTimeout(() => frame.remove(), 500)
  win.addEventListener("afterprint", cleanUp)
  // Some browsers never report afterprint, so the frame is removed after a while in any case
  setTimeout(() => frame.remove(), 5 * 60 * 1000)
  win.focus()
  win.print()
}

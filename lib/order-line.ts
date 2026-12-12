/** An ordered dish with its size and add-ons, such as "Pizza (Large, Extra cheese). Note: less spicy". */
export function lineName(item: Record<string, any>) {
  const extras = [item.variant_name_snapshot, ...((item.addons_snapshot ?? []) as { name: string }[]).map((a) => a.name)].filter(Boolean)
  const name = extras.length ? `${item.item_name_snapshot} (${extras.join(", ")})` : String(item.item_name_snapshot)
  return item.note ? `${name}. Note: ${item.note}` : name
}

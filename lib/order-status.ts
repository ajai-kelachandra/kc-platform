// The steps an order goes through. The database checks the same rules.
export function orderActions(status: string, manualAccept: boolean) {
  const next: Record<string, { status: string; label: string }> = {
    NEW: manualAccept ? { status: "ACCEPTED", label: "Accept" } : { status: "PREPARING", label: "Start preparing" },
    ACCEPTED: { status: "PREPARING", label: "Start preparing" },
    PREPARING: { status: "READY", label: "Mark ready" },
    READY: { status: "SERVED", label: "Mark served" },
  }
  const stop =
    status === "NEW"
      ? { status: "REJECTED", label: "Reject" }
      : next[status]
        ? { status: "CANCELLED", label: "Cancel" }
        : null
  return { next: next[status] ?? null, stop }
}

/** Orders that are not charged */
export const isVoid = (status: string) => status === "CANCELLED" || status === "REJECTED"

/** A table can ask for the bill once something has been served and nothing is still on the way. */
export function billReady(orders: { status: string }[]) {
  const charged = orders.filter((o) => !isVoid(o.status))
  return charged.length > 0 && charged.every((o) => o.status === "SERVED" || o.status === "COMPLETED")
}

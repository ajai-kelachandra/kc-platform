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

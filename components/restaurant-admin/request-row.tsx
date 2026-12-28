import { BellRing, Receipt, Sparkles } from "lucide-react"

// Requests are all red because they need attention. The icon tells the kinds apart.
const KINDS = {
  WAITER: { icon: BellRing, box: "border-rose-400 bg-rose-50", tile: "bg-rose-500", button: "bg-rose-600 hover:bg-rose-700", action: "Done" },
  BILL: { icon: Receipt, box: "border-rose-400 bg-rose-50", tile: "bg-rose-500", button: "bg-rose-600 hover:bg-rose-700", action: "Done" },
  CLEAN: { icon: Sparkles, box: "border-rose-400 bg-rose-50", tile: "bg-rose-500", button: "bg-rose-600 hover:bg-rose-700", action: "Cleaned" },
}

/** One thing a table is asking for, with the button that clears it. */
export function RequestRow({ kind, label, busy, onDone }: { kind: string; label: string; busy: boolean; onDone: () => void }) {
  const style = KINDS[kind as keyof typeof KINDS] ?? KINDS.WAITER
  const Icon = style.icon
  return (
    <div className={`flex items-center gap-3 rounded-xl border border-l-4 p-3 text-xs ${style.box}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#fff] ${style.tile}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 font-bold text-zinc-900">{label}</span>
      <button disabled={busy} onClick={onDone} className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-[#fff] disabled:opacity-50 ${style.button}`}>
        {style.action}
      </button>
    </div>
  )
}

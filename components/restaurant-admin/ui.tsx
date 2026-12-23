import type { LucideIcon } from "lucide-react"

// Shared look of the restaurant admin
export const PANEL = "rounded-2xl border border-white/70 bg-white/45 p-4"
export const BUTTON = "flex items-center justify-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
export const SOFT = "flex items-center justify-center gap-1.5 rounded-xl bg-white/70 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-white disabled:opacity-50"
export const FIELD = "w-full h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm"

// Grey pulsing placeholder; size it with className
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-white/80 ${className}`} />
}

export function PanelTitle({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base text-zinc-900">{title}</h2>
        <p className="text-[11px] text-zinc-500">{hint}</p>
      </div>
      {children}
    </div>
  )
}

export function Stats({ items }: { items: { label: string; value: React.ReactNode; icon: LucideIcon }[] }) {
  return (
    <dl className="grid grid-cols-4 gap-2 sm:gap-4">
      {items.map((s) => (
        <div key={s.label} className="flex min-w-0 flex-col">
          <dt className="order-2 truncate text-[10px] text-zinc-500 sm:text-[11px]">{s.label}</dt>
          <dd className="flex min-w-0 items-center gap-1 text-base tabular-nums text-zinc-900 sm:gap-1.5 sm:text-2xl">
            <s.icon className="hidden h-3.5 w-3.5 shrink-0 text-zinc-400 min-[420px]:block" strokeWidth={1.75} />
            <span className="truncate">{s.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

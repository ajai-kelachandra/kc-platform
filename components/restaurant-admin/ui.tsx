import type { LucideIcon } from "lucide-react"

// Shared look of the restaurant admin
export const PANEL = "rounded-2xl border border-white/70 bg-white/45 p-4"
export const BUTTON = "flex items-center justify-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
export const SOFT = "flex items-center justify-center gap-1.5 rounded-xl bg-white/70 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-white disabled:opacity-50"
// SOFT on a tinted fill, for buttons that sit on a white panel (a plain class, so dark mode can re-colour it)
export const SOFT_TINT = SOFT.replace("bg-white/70", "bg-[#ECE9E7]")
export const FIELD = "w-full h-9 rounded-xl border border-zinc-200 bg-white px-3 text-sm"

// A table that turns into stacked rows on phones: the header hides and each row wraps.
// Give the first cell `CELL_FIRST` so it takes the full row, and the last `CELL_END` to push it right.
export const STACK = {
  table: "block w-full text-left text-xs sm:table sm:min-w-[32rem]",
  head: "hidden text-zinc-500 sm:table-header-group",
  body: "block divide-y divide-white sm:table-row-group",
  row: "flex flex-wrap items-center gap-2 py-3 sm:table-row sm:py-0",
  cell: "sm:px-2",
  first: "w-full sm:w-auto sm:px-2 sm:py-3",
  end: "ml-auto sm:ml-0 sm:px-2",
}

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
    // Phones: one slim strip that swipes sideways so every label and figure shows in full.
    // From tablet width up: the plain row with icons.
    <dl className="flex divide-x divide-white overflow-x-auto rounded-2xl border border-white/70 bg-white/45 py-2.5 [scrollbar-width:none] sm:grid sm:grid-cols-4 sm:gap-x-4 sm:divide-x-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:py-0">
      {items.map((s) => (
        <div key={s.label} className="flex min-w-[6.5rem] shrink-0 grow flex-col px-3 text-center sm:min-w-0 sm:px-0 sm:text-left">
          <dt className="order-2 whitespace-nowrap text-[11px] leading-tight text-zinc-500 sm:truncate">{s.label}</dt>
          <dd className="flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap text-base tabular-nums text-zinc-900 sm:justify-start sm:text-2xl">
            <s.icon className="hidden h-3.5 w-3.5 shrink-0 text-zinc-400 sm:block" strokeWidth={1.75} />
            <span className="sm:truncate">{s.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

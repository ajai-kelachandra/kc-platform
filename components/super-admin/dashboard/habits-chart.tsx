"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { formatCurrency } from "@/lib/utils"

export function HabitsChart({ data }: { data: { month: string; mrr: number }[] }) {
  return (
    <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.12)]">
      <div className="mb-4">
        <h3 className="text-sm font-bold text-zinc-900 tracking-tight leading-none">Monthly Recurring Revenue</h3>
        <p className="text-[11px] font-medium text-zinc-400 mt-1">
          {data.some((d) => d.mrr > 0)
            ? "Expected monthly billing from active plans, last 6 months"
            : "No active paid plans yet. Free trials are not counted."}
        </p>
      </div>

      <div className="w-full h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#F1F5F9" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#94A3B8", fontSize: 10 }} dy={6} />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{ fill: "#94A3B8", fontSize: 10 }}
              tickFormatter={(v: number) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
            />
            <Tooltip
              cursor={{ fill: "rgba(241, 245, 249, 0.5)" }}
              contentStyle={{ backgroundColor: "#0F1117", border: "none", borderRadius: "14px", fontSize: "11px" }}
              labelStyle={{ color: "white" }}
              itemStyle={{ color: "white" }}
              formatter={(value: any) => [formatCurrency(Number(value)), "MRR"]}
            />
            <Bar dataKey="mrr" fill="#18181B" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

// Mock data - will be replaced with real database queries
const data = [
  { month: "Jan", revenue: 450000 },
  { month: "Feb", revenue: 520000 },
  { month: "Mar", revenue: 680000 },
  { month: "Apr", revenue: 750000 },
  { month: "May", revenue: 820000 },
  { month: "Jun", revenue: 920000 },
  { month: "Jul", revenue: 1065000 },
]

export function RevenueChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Recurring Revenue</CardTitle>
        <p className="text-sm text-zinc-500">Track your subscription revenue growth</p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
            <XAxis
              dataKey="month"
              stroke="#71717a"
              fontSize={12}
            />
            <YAxis
              stroke="#71717a"
              fontSize={12}
              tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "white",
                border: "1px solid #e4e4e7",
                borderRadius: "6px"
              }}
              formatter={(value: any) => [
                `₹${Number(value || 0).toLocaleString("en-IN")}`,
                "Revenue"
              ]}
            />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke="#18181b"
              strokeWidth={2}
              dot={{ fill: "#18181b", r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

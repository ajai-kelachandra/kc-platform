"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

// Mock data - will be replaced with real database queries
const data = [
  { month: "Jan", restaurants: 85 },
  { month: "Feb", restaurants: 95 },
  { month: "Mar", restaurants: 108 },
  { month: "Apr", restaurants: 118 },
  { month: "May", restaurants: 132 },
  { month: "Jun", restaurants: 145 },
  { month: "Jul", restaurants: 156 },
]

export function RestaurantGrowthChart() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Restaurant Growth</CardTitle>
        <p className="text-sm text-zinc-500">Total registered restaurants over time</p>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
            <XAxis
              dataKey="month"
              stroke="#71717a"
              fontSize={12}
            />
            <YAxis
              stroke="#71717a"
              fontSize={12}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "white",
                border: "1px solid #e4e4e7",
                borderRadius: "6px"
              }}
              formatter={(value: any) => [value, "Restaurants"]}
            />
            <Bar
              dataKey="restaurants"
              fill="#18181b"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

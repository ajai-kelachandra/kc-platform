"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatDateTime } from "@/lib/utils"
import Link from "next/link"

// Mock data - will be replaced with real database queries
const activities = [
  {
    id: 1,
    type: "registration",
    title: "New Restaurant Registration",
    description: "Pizza Palace has registered and is awaiting approval",
    timestamp: new Date(Date.now() - 5 * 60 * 1000),
    status: "pending",
    link: "/super-admin/restaurants/pending",
  },
  {
    id: 2,
    type: "approval",
    title: "Restaurant Approved",
    description: "Burger King has been approved and activated",
    timestamp: new Date(Date.now() - 30 * 60 * 1000),
    status: "success",
    link: "/super-admin/restaurants",
  },
  {
    id: 3,
    type: "payment",
    title: "Subscription Payment Received",
    description: "Taco Bell paid ₹7,500 for Business plan renewal",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    status: "success",
    link: "/super-admin/payments",
  },
  {
    id: 4,
    type: "payment_failed",
    title: "Payment Failed",
    description: "Subscription renewal failed for McDonald's",
    timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
    status: "failed",
    link: "/super-admin/payments/failed",
  },
  {
    id: 5,
    type: "suspension",
    title: "Restaurant Suspended",
    description: "KFC has been suspended due to multiple policy violations",
    timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
    status: "warning",
    link: "/super-admin/restaurants/suspended",
  },
  {
    id: 6,
    type: "support",
    title: "New Support Ticket",
    description: "Urgent ticket from Domino's regarding payment integration",
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
    status: "pending",
    link: "/super-admin/support",
  },
]

const statusColors = {
  success: "success",
  pending: "warning",
  failed: "destructive",
  warning: "destructive",
} as const

export function RecentActivity() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <p className="text-sm text-zinc-500">Latest platform events and actions</p>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity) => (
            <Link
              key={activity.id}
              href={activity.link}
              className="flex items-start justify-between p-4 rounded-lg border border-zinc-200 hover:bg-zinc-50 transition-colors"
            >
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-zinc-900">{activity.title}</p>
                  <Badge variant={statusColors[activity.status as keyof typeof statusColors]}>
                    {activity.status}
                  </Badge>
                </div>
                <p className="text-sm text-zinc-500">{activity.description}</p>
                <p className="text-xs text-zinc-400">
                  {formatDateTime(activity.timestamp)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

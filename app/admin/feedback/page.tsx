"use client"

import { MessageSquare, Star, ThumbsUp } from "lucide-react"
import { RestaurantTopbar } from "@/components/restaurant-admin/layout/topbar"
import { PANEL, Stats } from "@/components/restaurant-admin/ui"

export default function RestaurantFeedbackPage() {
  const reviews = [
    { customer: "Aarav Mehta", table: "Table 04", rating: 5, comment: "Butter chicken and garlic naan were super fresh! QR ordering was effortless.", time: "2 hours ago" },
    { customer: "Sneha Kapoor", table: "Table 09", rating: 5, comment: "Loved the watermelon cooler and quick service.", time: "Yesterday" },
    { customer: "Karan Malhotra", table: "Table 02", rating: 4, comment: "Great ambiance and food, slightly busy on Friday night.", time: "2 days ago" },
  ]

  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length

  return (
    <div className="space-y-5">
      <RestaurantTopbar title="Customer feedback" subtitle="What guests said after their meal." />

      <Stats
        items={[
          { label: "Average rating", value: average.toFixed(1), icon: Star },
          { label: "Reviews", value: reviews.length, icon: MessageSquare },
          { label: "Five-star", value: reviews.filter((r) => r.rating === 5).length, icon: ThumbsUp },
        ]}
      />

      <div className="grid gap-3 md:grid-cols-3">
        {reviews.map((r) => (
          <article key={r.customer} className={`${PANEL} space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm text-zinc-900">{r.customer}</h2>
                <p className="text-[11px] text-zinc-500">{r.table}, {r.time}</p>
              </div>
              <div className="flex gap-0.5" aria-label={`${r.rating} out of 5`}>
                {Array.from({ length: r.rating }, (_, i) => (
                  <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                ))}
              </div>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600">{r.comment}</p>
          </article>
        ))}
      </div>
    </div>
  )
}

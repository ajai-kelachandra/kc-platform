import { NextResponse } from "next/server"
import { requireRestaurant } from "@/lib/auth/restaurant"

export async function GET() {
  const { context, response } = await requireRestaurant()
  if (!context) return response
  return NextResponse.json({ data: context })
}

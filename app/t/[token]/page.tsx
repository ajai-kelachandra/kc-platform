import { Suspense } from "react"
import type { Metadata } from "next"
import { OrderMenu } from "@/components/customer/order-menu"

export const metadata: Metadata = { title: "Order from your table", robots: { index: false } }

async function Menu({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <OrderMenu token={token} />
}

export default function TableOrderPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={null}>
      <Menu params={params} />
    </Suspense>
  )
}

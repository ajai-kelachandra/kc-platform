import { Suspense } from "react"
import type { Metadata, Viewport } from "next"
import { OrderMenu } from "@/components/customer/order-menu"

export const metadata: Metadata = { title: "Order from your table", robots: { index: false } }

// Phone browser bar matches the light menu background; "cover" lets the bottom bar sit above the iPhone home line
export const viewport: Viewport = { themeColor: "#F8F8F8", viewportFit: "cover" }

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

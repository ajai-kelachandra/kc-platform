import { Suspense } from "react"
import { SuperAdminShell } from "@/components/super-admin/layout/shell"

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <SuperAdminShell>{children}</SuperAdminShell>
    </Suspense>
  )
}

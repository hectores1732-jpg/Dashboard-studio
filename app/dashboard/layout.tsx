import { Suspense } from "react"
import AppShell from "@/components/layout/AppShell"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      {/* Las páginas leen parámetros de la URL (useSearchParams). */}
      <Suspense>{children}</Suspense>
    </AppShell>
  )
}

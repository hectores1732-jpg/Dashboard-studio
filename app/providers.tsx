"use client"

import Toaster from "@/components/ui/Toaster"
import { DemoProvider } from "@/lib/demo/store"

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      {children}
      <Toaster />
    </DemoProvider>
  )
}

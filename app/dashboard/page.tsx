"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { ROLES } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"

export default function DashboardIndex() {
  const { user } = useDemo()
  const router = useRouter()
  useEffect(() => {
    if (user) router.replace(ROLES[user.role].home)
  }, [user, router])
  return null
}

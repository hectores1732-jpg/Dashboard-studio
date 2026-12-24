"use client"

import Link from "next/link"
import { ShieldAlert } from "lucide-react"
import { useDemo } from "@/lib/demo/store"
import { ROLES } from "@/lib/demo/constants"
import type { PermissionId } from "@/lib/demo/types"

/**
 * Protege una vista según los permisos del perfil de demostración. Es un
 * control de interfaz: en producción la autorización debe validarse también
 * en el servidor y en las reglas de la base de datos.
 */
export default function RoleGuard({ permission, children }: { permission: PermissionId; children: React.ReactNode }) {
  const { user, can } = useDemo()
  if (can(permission)) return <>{children}</>

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card card-pad max-w-md text-center">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning">
          <ShieldAlert size={22} />
        </span>
        <h1 className="text-base font-semibold text-fg">Acceso restringido</h1>
        <p className="mt-1 text-sm text-fg-muted">
          El rol <strong>{user ? ROLES[user.role].label : "actual"}</strong> no tiene permiso para ver esta sección.
          Un administrador puede habilitarlo en «Roles y permisos».
        </p>
        <Link href={user ? ROLES[user.role].home : "/login"} className="btn-primary mt-5">Ir a mi inicio</Link>
      </div>
    </div>
  )
}

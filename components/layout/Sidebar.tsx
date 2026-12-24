"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BriefcaseBusiness, LayoutDashboard, LogOut, Map, RotateCcw, ShieldCheck, Users, X } from "lucide-react"
import { useState } from "react"
import ConfirmDialog from "@/components/ui/ConfirmDialog"
import { useDemo } from "@/lib/demo/store"
import type { PermissionId } from "@/lib/demo/types"
import Logo from "./Logo"

const NAV: { href: string; label: string; clientLabel?: string; description: string; icon: typeof LayoutDashboard; permission: PermissionId }[] = [
  { href: "/dashboard/mapa", label: "Mapa de eventos", description: "Geo-inteligencia y métricas en vivo", icon: Map, permission: "view.map" },
  { href: "/dashboard/ejecutivo", label: "Ejecutivo", description: "Ingresos, crecimiento y KPIs", icon: LayoutDashboard, permission: "view.executive" },
  { href: "/dashboard/comercial", label: "Comercial", description: "Catálogo, ventas y operaciones", icon: BriefcaseBusiness, permission: "view.commercial" },
  { href: "/dashboard/clientes", label: "Clientes", clientLabel: "Mi portal", description: "Perfiles, historial y solicitudes", icon: Users, permission: "view.clients" },
  { href: "/dashboard/admin", label: "Administración", description: "Usuarios, roles y reportes", icon: ShieldCheck, permission: "view.admin" },
]

export default function Sidebar({ onNavigate, onClose }: { onNavigate?: () => void; onClose?: () => void }) {
  const pathname = usePathname()
  const { user, can, logout, resetDemo, state } = useDemo()
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <aside className="flex h-full w-64 flex-col border-r border-line bg-surface">
      <div className="flex h-16 items-center justify-between border-b border-line px-4">
        <Logo name={state.settings.workspaceName} />
        {onClose && (
          <button type="button" className="icon-btn lg:hidden" onClick={onClose} aria-label="Cerrar menú">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Dashboards">
        <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-subtle">Módulos</p>
        {NAV.filter((item) => can(item.permission)).map((item) => {
          const active = pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`nav-link ${active ? "nav-link-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={18} className="shrink-0" />
              <span className="min-w-0">
                <span className="block">{user?.role === "cliente" && item.clientLabel ? item.clientLabel : item.label}</span>
                <span className={`block truncate text-[11px] font-normal ${active ? "text-accent/80" : "text-fg-subtle"}`}>{item.description}</span>
              </span>
            </Link>
          )
        })}
      </nav>

      <div className="space-y-2 border-t border-line p-3">
        <button type="button" className="nav-link w-full" onClick={() => setConfirmReset(true)}>
          <RotateCcw size={17} /> Restablecer datos
        </button>
        <button type="button" className="nav-link w-full hover:text-danger" onClick={logout}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Restablecer datos de demostración"
        message="Se descartarán todos los cambios (operaciones, catálogo, usuarios y permisos) y se generarán los datos iniciales. Tu sesión se mantiene."
        confirmLabel="Restablecer"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => { resetDemo(); setConfirmReset(false) }}
      />
    </aside>
  )
}

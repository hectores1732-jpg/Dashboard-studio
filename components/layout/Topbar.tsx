"use client"

import { Bell, BriefcaseBusiness, Check, ChevronDown, LogOut, Menu, Moon, Package, Receipt, Search, Sun, User } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { matches } from "@/components/ui/SearchInput"
import { ROLES } from "@/lib/demo/constants"
import { formatDateTime } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import { initials } from "@/lib/format"

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closeRef.current()
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current()
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])
  return ref
}

export default function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter()
  const { state, user, can, run, login, logout, resolvedTheme } = useDemo()
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const searchRef = useDismiss(searchOpen, () => setSearchOpen(false))
  const bellRef = useDismiss(bellOpen, () => setBellOpen(false))
  const profileRef = useDismiss(profileOpen, () => setProfileOpen(false))

  const unread = state.notifications.filter((n) => !n.read).length
  const isStaff = user?.role !== "cliente"

  const results = useMemo(() => {
    if (query.trim().length < 2) return []
    const items: { id: string; label: string; detail: string; href: string; icon: React.ReactNode }[] = []
    if (isStaff && can("view.clients")) {
      state.customers.filter((c) => matches(query, c.name, c.company, c.email)).slice(0, 4).forEach((c) =>
        items.push({ id: c.id, label: c.name, detail: `Cliente · ${c.company}`, href: `/dashboard/clientes?cliente=${c.id}`, icon: <User size={15} /> }))
    }
    if (can("view.commercial")) {
      state.services.filter((s) => matches(query, s.name, s.sku, s.category)).slice(0, 4).forEach((s) =>
        items.push({ id: s.id, label: s.name, detail: `Servicio · ${s.sku}`, href: `/dashboard/comercial?tab=catalogo&q=${encodeURIComponent(s.sku)}`, icon: <Package size={15} /> }))
      state.operations.filter((o) => matches(query, o.code)).slice(-4).reverse().forEach((o) =>
        items.push({ id: o.id, label: o.code, detail: `Operación · ${o.date}`, href: `/dashboard/comercial?tab=operaciones&q=${encodeURIComponent(o.code)}`, icon: <Receipt size={15} /> }))
    }
    return items
  }, [query, state, can, isStaff])

  function go(href: string) {
    setQuery("")
    setSearchOpen(false)
    router.push(href)
  }

  const profiles = state.users.filter((u) => u.active && ["usr-admin", "usr-gerencia", "usr-comercial", "usr-cliente"].includes(u.id))

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface/85 px-4 backdrop-blur-xl sm:gap-3 sm:px-6">
      <button type="button" className="icon-btn lg:hidden" onClick={onOpenMenu} aria-label="Abrir menú">
        <Menu size={20} />
      </button>

      {/* Búsqueda global */}
      <div ref={searchRef} className="relative min-w-0 max-w-md flex-1">
        {isStaff ? (
          <>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSearchOpen(true) }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => e.key === "Enter" && results[0] && go(results[0].href)}
              placeholder="Buscar clientes, servicios u operaciones…"
              aria-label="Búsqueda global"
              className="input h-9 bg-muted/60 pl-9"
            />
            {searchOpen && query.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-pop-in">
                {results.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-fg-subtle">Sin coincidencias para «{query}»</p>
                ) : (
                  <ul className="max-h-80 overflow-y-auto py-1">
                    {results.map((r) => (
                      <li key={r.id}>
                        <button type="button" onClick={() => go(r.href)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted">
                          <span className="text-fg-subtle">{r.icon}</span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-fg">{r.label}</span>
                            <span className="block truncate text-[11px] text-fg-subtle">{r.detail}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="truncate text-sm text-fg-muted">Portal de clientes</p>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          className="icon-btn"
          onClick={() => run({ type: "settings.theme", theme: resolvedTheme === "dark" ? "light" : "dark" }, { silent: true })}
          aria-label={resolvedTheme === "dark" ? "Activar modo claro" : "Activar modo oscuro"}
          title={resolvedTheme === "dark" ? "Modo claro" : "Modo oscuro"}
        >
          {resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notificaciones */}
        <div ref={bellRef} className="relative">
          <button type="button" className="icon-btn relative" onClick={() => setBellOpen((o) => !o)} aria-label={`Notificaciones (${unread} sin leer)`} aria-expanded={bellOpen}>
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>
            )}
          </button>
          {bellOpen && (
            <div className="absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-pop-in">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <p className="text-sm font-semibold">Notificaciones</p>
                <div className="flex gap-1">
                  <button type="button" className="btn-ghost btn-sm" disabled={unread === 0} onClick={() => run({ type: "notifications.readAll" }, { silent: true })}>
                    <Check size={13} /> Leídas
                  </button>
                  <button type="button" className="btn-ghost btn-sm" disabled={state.notifications.length === 0} onClick={() => run({ type: "notifications.clear" }, { silent: true })}>
                    Limpiar
                  </button>
                </div>
              </div>
              {state.notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-fg-subtle">No hay notificaciones.</p>
              ) : (
                <ul className="max-h-96 divide-y divide-line overflow-y-auto">
                  {state.notifications.slice(0, 15).map((n) => (
                    <li key={n.id} className={`flex gap-3 px-4 py-3 ${n.read ? "" : "bg-accent/5"}`}>
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-line" : n.tone === "danger" ? "bg-danger" : n.tone === "warning" ? "bg-warning" : n.tone === "info" ? "bg-info" : "bg-success"}`} />
                      <div className="min-w-0">
                        <p className="text-xs text-fg">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-fg-subtle">{formatDateTime(n.at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Perfil y cambio de perfil de demostración */}
        <div ref={profileRef} className="relative">
          <button type="button" onClick={() => setProfileOpen((o) => !o)} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-muted" aria-expanded={profileOpen} aria-label="Menú de perfil">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">{user ? initials(user.name) : "?"}</span>
            <span className="hidden text-left md:block">
              <span className="block text-sm font-medium leading-tight">{user?.name}</span>
              <span className="block text-[11px] text-fg-subtle">{user ? ROLES[user.role].label : ""}</span>
            </span>
            <ChevronDown size={14} className="hidden text-fg-subtle md:block" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-12 z-40 w-72 overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-pop-in">
              <div className="border-b border-line px-4 py-3">
                <p className="text-sm font-medium">{user?.name}</p>
                <p className="text-xs text-fg-subtle">{user?.email}</p>
              </div>
              <p className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-subtle">Cambiar perfil de demo</p>
              <ul className="pb-2">
                {profiles.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted"
                      onClick={() => {
                        setProfileOpen(false)
                        if (p.id !== user?.id && login(p.id)) router.push(ROLES[p.role].home)
                      }}
                    >
                      <BriefcaseBusiness size={15} className="text-fg-subtle" />
                      <span className="flex-1">
                        <span className="block text-sm">{ROLES[p.role].label}</span>
                        <span className="block text-[11px] text-fg-subtle">{p.name}</span>
                      </span>
                      {p.id === user?.id && <Check size={15} className="text-accent" />}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line p-2">
                <button type="button" className="nav-link w-full hover:text-danger" onClick={logout}>
                  <LogOut size={16} /> Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

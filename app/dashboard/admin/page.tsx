"use client"

import {
  Activity, Check, Database, Download, FileSpreadsheet, FileText, HardDrive, Lock, Monitor, Moon, Pencil,
  RotateCcw, Shield, Sun, Trash2, UserCheck, UserPlus, UserX, Users,
} from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import UserFormModal from "@/components/admin/UserFormModal"
import MetricCard from "@/components/cards/MetricCard"
import BarChart from "@/components/charts/BarChart"
import ChartCard from "@/components/charts/ChartCard"
import DonutChart from "@/components/charts/DonutChart"
import RoleGuard from "@/components/layout/RoleGuard"
import Badge from "@/components/ui/Badge"
import ConfirmDialog from "@/components/ui/ConfirmDialog"
import DataTable, { type Column } from "@/components/ui/DataTable"
import PageHeader from "@/components/ui/PageHeader"
import SearchInput, { matches } from "@/components/ui/SearchInput"
import Tabs from "@/components/ui/Tabs"
import { filterOperations, presetRange, weekdayActivity } from "@/lib/demo/analytics"
import { ACCENTS, LOCKED_ADMIN_PERMISSIONS, PERMISSIONS, ROLES, ROLE_IDS } from "@/lib/demo/constants"
import { addDays, formatDateTime } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import type { AccentId, ActivityEntry, ActivityType, TeamUser, ThemeMode } from "@/lib/demo/types"
import { downloadCSV, printReport } from "@/lib/export"
import { formatNumber, initials } from "@/lib/format"
import { executiveReport, exportActivityCSV, exportOperationsCSV, exportUsersCSV } from "@/lib/reports"

type TabId = "resumen" | "usuarios" | "permisos" | "actividad" | "reportes" | "configuracion"
const TAB_IDS: TabId[] = ["resumen", "usuarios", "permisos", "actividad", "reportes", "configuracion"]

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  evento: "Eventos", catalogo: "Catálogo", operacion: "Operaciones", cliente: "Clientes", solicitud: "Solicitudes",
  usuario: "Usuarios", permisos: "Permisos", sistema: "Sistema",
}

export default function AdminPage() {
  return (
    <RoleGuard permission="view.admin">
      <AdminDashboard />
    </RoleGuard>
  )
}

function AdminDashboard() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const paramTab = params.get("tab") as TabId | null
  const [tab, setTab] = useState<TabId>(paramTab && TAB_IDS.includes(paramTab) ? paramTab : "resumen")
  const { state } = useDemo()

  useEffect(() => {
    if (paramTab && TAB_IDS.includes(paramTab)) setTab(paramTab)
  }, [paramTab])

  function changeTab(id: TabId) {
    setTab(id)
    router.replace(`${pathname}?tab=${id}`, { scroll: false })
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader eyebrow="Administración" title="Panel de administración" description="Usuarios, roles, permisos, actividad del sistema, reportes y configuración visual." />
      <Tabs
        value={tab}
        onChange={changeTab}
        items={[
          { id: "resumen", label: "Resumen" },
          { id: "usuarios", label: "Usuarios", count: state.users.length },
          { id: "permisos", label: "Roles y permisos" },
          { id: "actividad", label: "Actividad", count: state.activity.length },
          { id: "reportes", label: "Reportes" },
          { id: "configuracion", label: "Configuración" },
        ]}
      />
      {tab === "resumen" && <OverviewTab onNavigate={changeTab} />}
      {tab === "usuarios" && <UsersTab />}
      {tab === "permisos" && <PermissionsTab />}
      {tab === "actividad" && <ActivityTab />}
      {tab === "reportes" && <ReportsTab />}
      {tab === "configuracion" && <SettingsTab />}
    </div>
  )
}

// ---------------------------------------------------------------- Resumen
function OverviewTab({ onNavigate }: { onNavigate: (tab: TabId) => void }) {
  const { state, today } = useDemo()
  const activeUsers = state.users.filter((u) => u.active).length
  const weekAgo = addDays(today, -6)
  const recentEvents = state.activity.filter((a) => a.at.slice(0, 10) >= weekAgo).length
  const records = state.customers.length + state.services.length + state.operations.length + state.requests.length
  const byRole = ROLE_IDS.map((r) => ({ name: ROLES[r].label, value: state.users.filter((u) => u.role === r).length })).filter((d) => d.value > 0)
  const weekday = useMemo(() => weekdayActivity(filterOperations(state.operations, presetRange("90d", today))), [state.operations, today])
  const modules = [
    { name: "Operaciones", registros: state.operations.length },
    { name: "Clientes", registros: state.customers.length },
    { name: "Solicitudes", registros: state.requests.length },
    { name: "Servicios", registros: state.services.length },
    { name: "Usuarios", registros: state.users.length },
  ]

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Usuarios activos" value={`${activeUsers} / ${state.users.length}`} icon={<Users size={16} />} />
        <MetricCard title="Registros gestionados" value={formatNumber(records)} icon={<Database size={16} />} />
        <MetricCard title="Eventos últimos 7 días" value={formatNumber(recentEvents)} icon={<Activity size={16} />} />
        <MetricCard title="Roles configurados" value={formatNumber(ROLE_IDS.length)} icon={<Shield size={16} />} />
      </section>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Usuarios por rol" subtitle="Equipo y accesos de cliente">
          <DonutChart data={byRole} centerValue={String(state.users.length)} centerLabel="usuarios" />
        </ChartCard>
        <ChartCard title="Registros por módulo" subtitle="Volumen de datos de la demo">
          <BarChart data={modules} categoryKey="name" barKey="registros" barLabel="Registros" horizontal height={220} valueFormatter={formatNumber} />
        </ChartCard>
        <ChartCard title="Operaciones por día de la semana" subtitle="Últimos 90 días">
          <BarChart data={weekday} categoryKey="name" barKey="operaciones" barLabel="Operaciones" height={220} valueFormatter={formatNumber} />
        </ChartCard>
      </section>
      <section className="card">
        <div className="flex items-center justify-between border-b border-line p-4">
          <div><h2 className="card-title">Actividad reciente</h2><p className="card-subtitle">Últimos cambios registrados en el sistema</p></div>
          <button type="button" className="btn-ghost btn-sm" onClick={() => onNavigate("actividad")}>Ver todo</button>
        </div>
        <ul className="divide-y divide-line">
          {state.activity.slice(0, 6).map((a) => <ActivityRow key={a.id} entry={a} />)}
        </ul>
      </section>
    </div>
  )
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-fg-muted">{initials(entry.actor)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{entry.message}</p>
        <p className="text-[11px] text-fg-subtle">{entry.actor} · {formatDateTime(entry.at)}</p>
      </div>
      <Badge>{ACTIVITY_LABELS[entry.type]}</Badge>
    </li>
  )
}

// ---------------------------------------------------------------- Usuarios
function UsersTab() {
  const { state, user: me, run } = useDemo()
  const [query, setQuery] = useState("")
  const [role, setRole] = useState("")
  const [editing, setEditing] = useState<TeamUser | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [toDelete, setToDelete] = useState<TeamUser | null>(null)

  const rows = state.users.filter((u) => (!role || u.role === role) && matches(query, u.name, u.email))

  const columns: Column<TeamUser>[] = [
    {
      key: "name", header: "Usuario", sortValue: (u) => u.name,
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent">{initials(u.name)}</span>
          <div className="min-w-0">
            <p className="font-medium">{u.name}{u.id === me?.id && <span className="ml-2 text-[11px] font-normal text-fg-subtle">(tú)</span>}</p>
            <p className="truncate text-xs text-fg-subtle">{u.email}</p>
          </div>
        </div>
      ),
    },
    { key: "role", header: "Rol", sortValue: (u) => ROLES[u.role].label, render: (u) => <Badge tone={u.role === "admin" ? "accent" : "neutral"}>{ROLES[u.role].label}</Badge> },
    { key: "last", header: "Último acceso", hideBelow: "md", sortValue: (u) => u.lastAccess ?? "", render: (u) => u.lastAccess ? formatDateTime(u.lastAccess) : <span className="text-fg-subtle">Nunca</span> },
    { key: "active", header: "Estado", sortValue: (u) => Number(u.active), render: (u) => <Badge tone={u.active ? "success" : "neutral"} dot>{u.active ? "Activo" : "Inactivo"}</Badge> },
    {
      key: "actions", header: "", align: "right",
      render: (u) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="icon-btn h-8 w-8" title="Editar" aria-label={`Editar ${u.name}`} onClick={() => { setEditing(u); setFormOpen(true) }}><Pencil size={15} /></button>
          <button type="button" className="icon-btn h-8 w-8" title={u.active ? "Desactivar" : "Activar"} aria-label={`${u.active ? "Desactivar" : "Activar"} ${u.name}`} disabled={u.id === me?.id} onClick={() => run({ type: "user.toggle", id: u.id })}>
            {u.active ? <UserX size={15} /> : <UserCheck size={15} />}
          </button>
          <button type="button" className="icon-btn h-8 w-8 hover:text-danger" title="Eliminar" aria-label={`Eliminar ${u.name}`} disabled={u.id === me?.id || u.role === "cliente"} onClick={() => setToDelete(u)}><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput value={query} onChange={setQuery} placeholder="Nombre o correo" className="sm:w-64" />
          <select className="input sm:w-44" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filtrar por rol">
            <option value="">Todos los roles</option>
            {ROLE_IDS.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
          </select>
        </div>
        <button type="button" className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true) }}><UserPlus size={15} /> Nuevo usuario</button>
      </div>
      <DataTable label="Usuarios" rows={rows} columns={columns} rowKey={(u) => u.id} initialSort={{ key: "name", dir: "asc" }} onRowClick={(u) => { setEditing(u); setFormOpen(true) }} emptyTitle="No hay usuarios con estos filtros" />
      <UserFormModal open={formOpen} user={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!toDelete}
        title="Eliminar usuario"
        message={<>¿Eliminar a <strong>{toDelete?.name}</strong>? Perderá el acceso a la plataforma. Su actividad histórica se conserva.</>}
        confirmLabel="Eliminar"
        onCancel={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) run({ type: "user.delete", id: toDelete.id }); setToDelete(null) }}
      />
    </section>
  )
}

// ---------------------------------------------------------------- Permisos
function PermissionsTab() {
  const { state, run, can } = useDemo()
  const editable = can("roles.manage")
  const [confirmReset, setConfirmReset] = useState(false)
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))]

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="card-title">Matriz de roles y permisos</h2>
          <p className="card-subtitle">Los cambios aplican de inmediato a la navegación y a las acciones disponibles. Cambia de perfil para comprobarlo.</p>
        </div>
        {editable && <button type="button" className="btn-secondary" onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Restablecer</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="data-table min-w-[640px]">
          <thead>
            <tr>
              <th>Permiso</th>
              {ROLE_IDS.map((r) => <th key={r} className="text-center">{ROLES[r].label}</th>)}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <PermissionGroup key={group} group={group}>
                {PERMISSIONS.filter((p) => p.group === group).map((perm) => (
                  <tr key={perm.id}>
                    <td>
                      <p className="font-medium">{perm.label}</p>
                      <p className="font-mono text-[11px] text-fg-subtle">{perm.id}</p>
                    </td>
                    {ROLE_IDS.map((role) => {
                      const checked = state.rolePermissions[role].includes(perm.id)
                      const locked = role === "admin" && LOCKED_ADMIN_PERMISSIONS.includes(perm.id)
                      return (
                        <td key={role} className="text-center">
                          <label className="inline-flex cursor-pointer items-center justify-center p-1" title={locked ? "Obligatorio para Administrador" : undefined}>
                            <input
                              type="checkbox"
                              className="peer sr-only"
                              checked={checked}
                              disabled={!editable || locked}
                              onChange={() => run({ type: "roles.toggle", role, permission: perm.id })}
                              aria-label={`${perm.label} para ${ROLES[role].label}`}
                            />
                            <span className={`flex h-5 w-5 items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 ${checked ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface"} ${locked ? "opacity-60" : ""}`}>
                              {locked ? <Lock size={11} /> : checked && <Check size={13} strokeWidth={3} />}
                            </span>
                          </label>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </PermissionGroup>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-4 py-3 text-[11px] text-fg-subtle">
        <Lock size={11} className="mr-1 inline" /> En esta demo los permisos se aplican en la interfaz y en la capa de datos local. En producción deben validarse también en el servidor.
      </p>
      <ConfirmDialog
        open={confirmReset}
        title="Restablecer permisos"
        tone="primary"
        message="Se aplicará la configuración de permisos por defecto para todos los roles."
        confirmLabel="Restablecer"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => { run({ type: "roles.reset" }); setConfirmReset(false) }}
      />
    </section>
  )
}

function PermissionGroup({ group, children }: { group: string; children: React.ReactNode }) {
  return (
    <>
      <tr>
        <td colSpan={ROLE_IDS.length + 1} className="bg-muted/40 py-2 text-[11px] font-semibold uppercase tracking-wide text-fg-subtle">{group}</td>
      </tr>
      {children}
    </>
  )
}

// ---------------------------------------------------------------- Actividad
function ActivityTab() {
  const { state, notify } = useDemo()
  const [query, setQuery] = useState("")
  const [type, setType] = useState<ActivityType | "">("")
  const rows = state.activity.filter((a) => (!type || a.type === type) && matches(query, a.message, a.actor))

  const columns: Column<ActivityEntry>[] = [
    { key: "at", header: "Fecha", sortValue: (a) => a.at, render: (a) => <span className="whitespace-nowrap">{formatDateTime(a.at)}</span> },
    { key: "actor", header: "Usuario", sortValue: (a) => a.actor, render: (a) => a.actor },
    { key: "type", header: "Módulo", hideBelow: "sm", sortValue: (a) => a.type, render: (a) => <Badge>{ACTIVITY_LABELS[a.type]}</Badge> },
    { key: "message", header: "Evento", render: (a) => <span className="text-fg-muted">{a.message}</span> },
  ]

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput value={query} onChange={setQuery} placeholder="Buscar evento o usuario" className="sm:w-64" />
          <select className="input sm:w-44" value={type} onChange={(e) => setType(e.target.value as ActivityType | "")} aria-label="Filtrar por módulo">
            <option value="">Todos los módulos</option>
            {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY_LABELS[t]}</option>)}
          </select>
        </div>
        <button type="button" className="btn-secondary" onClick={() => notify(`CSV exportado (${exportActivityCSV(state, rows)} eventos)`)}>
          <Download size={15} /> CSV
        </button>
      </div>
      <DataTable label="Registro de actividad" rows={rows} columns={columns} rowKey={(a) => a.id} initialSort={{ key: "at", dir: "desc" }} pageSize={25} emptyTitle="Sin eventos" emptyDescription="Las acciones realizadas en la demo quedan registradas aquí." />
    </section>
  )
}

// ---------------------------------------------------------------- Reportes
function ReportsTab() {
  const { state, today, notify } = useDemo()
  const last30 = { ...presetRange("30d", today), city: "" as const }
  const last12m = { ...presetRange("12m", today), city: "" as const }

  const reports: { title: string; description: string; format: "PDF" | "CSV"; run: () => void }[] = [
    {
      title: "Reporte ejecutivo (30 días)", format: "PDF",
      description: "Indicadores, ingresos por categoría y crecimiento mensual.",
      run: () => printReport(executiveReport(state, last30, today)).then(
        () => notify("Reporte listo: elige «Guardar como PDF» en el diálogo de impresión", "info"),
        (e: Error) => notify(e.message, "danger")),
    },
    {
      title: "Operaciones (12 meses)", format: "CSV",
      description: "Detalle completo de operaciones con cliente, servicio, canal y ciudad.",
      run: () => notify(`CSV exportado (${exportOperationsCSV(state, filterOperations(state.operations, last12m), "operaciones_12_meses")} operaciones)`),
    },
    {
      title: "Usuarios y roles", format: "CSV",
      description: "Listado de usuarios, rol asignado, estado y último acceso.",
      run: () => notify(`CSV exportado (${exportUsersCSV(state)} usuarios)`),
    },
    {
      title: "Registro de actividad", format: "CSV",
      description: "Auditoría de cambios realizados en la plataforma.",
      run: () => notify(`CSV exportado (${exportActivityCSV(state)} eventos)`),
    },
    {
      title: "Matriz de permisos", format: "CSV",
      description: "Permisos habilitados por cada rol.",
      run: () => {
        downloadCSV("matriz_permisos", ["Permiso", "Código", ...ROLE_IDS.map((r) => ROLES[r].label)],
          PERMISSIONS.map((p) => [p.label, p.id, ...ROLE_IDS.map((r) => (state.rolePermissions[r].includes(p.id) ? "Sí" : "No"))]))
        notify("CSV exportado (matriz de permisos)")
      },
    },
  ]

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {reports.map((r) => (
        <article key={r.title} className="card card-pad flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
              {r.format === "PDF" ? <FileText size={18} /> : <FileSpreadsheet size={18} />}
            </span>
            <Badge tone={r.format === "PDF" ? "accent" : "neutral"}>{r.format}</Badge>
          </div>
          <h3 className="mt-4 font-semibold">{r.title}</h3>
          <p className="mt-1 flex-1 text-xs text-fg-muted">{r.description}</p>
          <button type="button" className="btn-secondary mt-4 w-full" onClick={r.run}>
            <Download size={15} /> Generar
          </button>
        </article>
      ))}
    </section>
  )
}

// ---------------------------------------------------------------- Configuración
function SettingsTab() {
  const { state, run, can, storageAvailable, resetDemo } = useDemo()
  const manage = can("settings.manage")
  const [name, setName] = useState(state.settings.workspaceName)
  const [nameError, setNameError] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => setName(state.settings.workspaceName), [state.settings.workspaceName])

  const themes: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Claro", icon: <Sun size={16} /> },
    { id: "dark", label: "Oscuro", icon: <Moon size={16} /> },
    { id: "system", label: "Sistema", icon: <Monitor size={16} /> },
  ]
  const storageKB = useMemo(() => Math.round(new Blob([JSON.stringify(state)]).size / 1024), [state])

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <section className="card card-pad space-y-6">
        <div>
          <h2 className="card-title">Apariencia</h2>
          <p className="card-subtitle">El tema se guarda en este navegador.</p>
        </div>
        <div>
          <p className="label">Tema</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={state.settings.theme === t.id}
                onClick={() => run({ type: "settings.theme", theme: t.id }, { silent: true })}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition ${state.settings.theme === t.id ? "border-accent bg-accent/10 text-accent" : "border-line hover:bg-muted"}`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label">Color de acento</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color de acento">
            {(Object.keys(ACCENTS) as AccentId[]).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={state.settings.accent === id}
                disabled={!manage}
                onClick={() => run({ type: "settings.update", patch: { accent: id } })}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-50 ${state.settings.accent === id ? "border-fg/40 bg-muted" : "border-line hover:bg-muted"}`}
              >
                <span className="h-4 w-4 rounded-full" style={{ background: ACCENTS[id].swatch }} />
                {ACCENTS[id].label}
                {state.settings.accent === id && <Check size={12} />}
              </button>
            ))}
          </div>
        </div>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            const result = run({ type: "settings.update", patch: { workspaceName: name } })
            setNameError(result.ok ? null : result.fieldErrors?.workspaceName ?? result.error)
          }}
        >
          <label htmlFor="workspace-name" className="label">Nombre del espacio de trabajo</label>
          <div className="flex gap-2">
            <input id="workspace-name" className={`input ${nameError ? "input-error" : ""}`} value={name} disabled={!manage} maxLength={40} onChange={(e) => { setName(e.target.value); setNameError(null) }} aria-invalid={!!nameError} />
            <button type="submit" className="btn-primary" disabled={!manage || name.trim() === state.settings.workspaceName}>Guardar</button>
          </div>
          {nameError && <p className="field-error">{nameError}</p>}
          <p className="mt-1 text-xs text-fg-subtle">Se muestra en la barra lateral y en los reportes.</p>
        </form>
      </section>

      <section className="card card-pad space-y-5">
        <div>
          <h2 className="card-title">Entorno de demostración</h2>
          <p className="card-subtitle">Información técnica y gestión de datos.</p>
        </div>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {([
            ["Frontend", "Next.js 15 · React 19 · TypeScript"],
            ["Interfaz", "Tailwind CSS · Recharts · Leaflet"],
            ["Datos", "Sintéticos, generados localmente"],
            ["Persistencia", storageAvailable ? `localStorage (${storageKB} KB)` : "Solo en memoria (almacenamiento bloqueado)"],
            ["Acceso", "Perfiles simulados, sin credenciales"],
            ["Servicios externos", "Ninguno (solo mapas de OpenStreetMap)"],
          ] as [string, string][]).map(([label, value]) => (
            <div key={label} className="rounded-lg bg-muted/60 px-3 py-2.5">
              <dt className="text-[11px] text-fg-subtle">{label}</dt>
              <dd className="mt-0.5 text-fg">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-start gap-3 rounded-lg border border-line p-4">
          <HardDrive size={18} className="mt-0.5 shrink-0 text-fg-subtle" />
          <div className="flex-1">
            <p className="text-sm font-medium">Restablecer datos de demostración</p>
            <p className="mt-0.5 text-xs text-fg-muted">Descarta operaciones, clientes, usuarios y permisos modificados, y regenera el conjunto inicial.</p>
            <button type="button" className="btn-danger btn-sm mt-3" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Restablecer</button>
          </div>
        </div>
      </section>
      <ConfirmDialog
        open={confirmReset}
        title="Restablecer datos de demostración"
        message="Se perderán todos los cambios realizados en este navegador."
        confirmLabel="Restablecer"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => { resetDemo(); setConfirmReset(false) }}
      />
    </div>
  )
}

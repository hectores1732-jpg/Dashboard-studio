"use client"

import { DollarSign, Download, Eye, Package, Pause, Pencil, Play, Plus, Receipt, ShoppingCart, Trash2 } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import MetricCard from "@/components/cards/MetricCard"
import BarChart from "@/components/charts/BarChart"
import ChartCard from "@/components/charts/ChartCard"
import LineChart from "@/components/charts/LineChart"
import OperationFormModal from "@/components/commercial/OperationFormModal"
import ServiceFormModal from "@/components/commercial/ServiceFormModal"
import DashboardFilters, { defaultFilters, type FilterState } from "@/components/filters/DashboardFilters"
import RoleGuard from "@/components/layout/RoleGuard"
import OperationDetailModal from "@/components/operations/OperationDetailModal"
import Badge from "@/components/ui/Badge"
import ConfirmDialog from "@/components/ui/ConfirmDialog"
import DataTable, { type Column } from "@/components/ui/DataTable"
import PageHeader from "@/components/ui/PageHeader"
import SearchInput, { matches } from "@/components/ui/SearchInput"
import Tabs from "@/components/ui/Tabs"
import { delta, filterOperations, groupRevenue, previousRange, revenueTrend, serviceIndex, summarize } from "@/lib/demo/analytics"
import { CATEGORIES, CHANNELS, CITY_BY_ID, OPERATION_STATUS } from "@/lib/demo/constants"
import { formatDate } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import type { Category, Channel, Operation, OperationStatus, Service } from "@/lib/demo/types"
import { downloadCSV } from "@/lib/export"
import { formatCompactCurrency, formatCurrency, formatNumber } from "@/lib/format"

type TabId = "resumen" | "catalogo" | "operaciones"
const TAB_IDS: TabId[] = ["resumen", "catalogo", "operaciones"]

export default function CommercialPage() {
  return (
    <RoleGuard permission="view.commercial">
      <CommercialDashboard />
    </RoleGuard>
  )
}

function CommercialDashboard() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const paramTab = params.get("tab") as TabId | null
  const paramQuery = params.get("q") ?? ""
  const [tab, setTab] = useState<TabId>(paramTab && TAB_IDS.includes(paramTab) ? paramTab : "resumen")
  const { state, can } = useDemo()

  // La búsqueda global navega con ?tab=…&q=…; se sincroniza si ya estamos en la página.
  useEffect(() => {
    if (paramTab && TAB_IDS.includes(paramTab)) setTab(paramTab)
  }, [paramTab, paramQuery])

  function changeTab(id: TabId) {
    setTab(id)
    router.replace(`${pathname}?tab=${id}`, { scroll: false })
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Dashboard comercial"
        title="Ventas y catálogo"
        description="Gestiona el catálogo de servicios de demostración y registra operaciones comerciales."
      />
      <Tabs
        value={tab}
        onChange={changeTab}
        items={[
          { id: "resumen", label: "Resumen" },
          { id: "catalogo", label: "Catálogo", count: state.services.length },
          { id: "operaciones", label: "Operaciones", count: state.operations.length },
        ]}
      />
      {tab === "resumen" && <SummaryTab />}
      {tab === "catalogo" && <CatalogTab initialQuery={paramTab === "catalogo" ? paramQuery : ""} canManage={can("catalog.manage")} />}
      {tab === "operaciones" && <OperationsTab initialQuery={paramTab === "operaciones" ? paramQuery : ""} canManage={can("operations.manage")} />}
    </div>
  )
}

// ---------------------------------------------------------------- Resumen
function SummaryTab() {
  const { state, today } = useDemo()
  const [filters, setFilters] = useState<FilterState>(() => defaultFilters(today))
  const services = useMemo(() => serviceIndex(state.services), [state.services])

  const data = useMemo(() => {
    const current = filterOperations(state.operations, filters)
    const previous = filterOperations(state.operations, { ...previousRange(filters), city: filters.city })
    const units = (ops: Operation[]) => ops.filter((o) => o.status === "completada").reduce((sum, o) => sum + o.quantity, 0)
    return {
      s: summarize(current),
      p: summarize(previous),
      units: units(current),
      prevUnits: units(previous),
      trend: revenueTrend(state.operations, filters, filters.city),
      top: groupRevenue(current, (op) => op.serviceId).slice(0, 6),
      channels: groupRevenue(current, (op) => op.channel),
    }
  }, [state.operations, filters])

  return (
    <div className="space-y-6">
      <DashboardFilters value={filters} onChange={setFilters} today={today} />
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Ventas cerradas" value={formatCurrency(data.s.revenue)} change={delta(data.s.revenue, data.p.revenue)} icon={<DollarSign size={16} />} />
        <MetricCard title="Operaciones completadas" value={formatNumber(data.s.completed)} change={delta(data.s.completed, data.p.completed)} icon={<Receipt size={16} />} />
        <MetricCard title="Unidades vendidas" value={formatNumber(data.units)} change={delta(data.units, data.prevUnits)} icon={<ShoppingCart size={16} />} />
        <MetricCard title="Pendientes de cierre" value={formatNumber(data.s.pending)} change={delta(data.s.pending, data.p.pending)} invert icon={<Package size={16} />} />
      </section>
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <ChartCard className="xl:col-span-3" title="Ventas del período" subtitle="Ingresos de operaciones completadas vs. período anterior">
          <LineChart
            data={data.trend}
            xKey="label"
            series={[{ key: "actual", label: "Período actual" }, { key: "anterior", label: "Período anterior", dashed: true }]}
            valueFormatter={formatCurrency}
            axisFormatter={formatCompactCurrency}
          />
        </ChartCard>
        <ChartCard className="xl:col-span-2" title="Servicios con más ingresos" subtitle="Top 6 del período">
          <BarChart
            data={data.top.map((r) => ({ name: shorten(services.get(r.key)?.name ?? "Eliminado"), ingresos: r.revenue }))}
            categoryKey="name"
            barKey="ingresos"
            barLabel="Ingresos"
            horizontal
            valueFormatter={formatCurrency}
            axisFormatter={formatCompactCurrency}
          />
        </ChartCard>
      </section>
      <section className="card card-pad">
        <h2 className="card-title">Rendimiento por canal</h2>
        <p className="card-subtitle">Participación de cada canal en las ventas del período</p>
        <div className="mt-4 space-y-4">
          {data.channels.length === 0 && <p className="text-sm text-fg-subtle">Sin operaciones en el período.</p>}
          {data.channels.map((c) => {
            const share = data.s.revenue ? c.revenue / data.s.revenue : 0
            return (
              <div key={c.key}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-fg">{c.key}</span>
                  <span className="tabular-nums text-fg-muted">{formatCurrency(c.revenue)} · {formatNumber(c.count)} op. · {Math.round(share * 100)} %</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${share * 100}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function shorten(text: string, max = 22) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

// ---------------------------------------------------------------- Catálogo
function CatalogTab({ initialQuery, canManage }: { initialQuery: string; canManage: boolean }) {
  const { state, run, notify } = useDemo()
  const [query, setQuery] = useState(initialQuery)
  const [category, setCategory] = useState<Category | "">("")
  const [availability, setAvailability] = useState<"" | "activo" | "pausado">("")
  const [editing, setEditing] = useState<Service | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [toDelete, setToDelete] = useState<Service | null>(null)

  useEffect(() => setQuery(initialQuery), [initialQuery])

  const usage = useMemo(() => {
    const map = new Map<string, { count: number; revenue: number }>()
    for (const op of state.operations) {
      const slot = map.get(op.serviceId) ?? { count: 0, revenue: 0 }
      slot.count++
      if (op.status === "completada") slot.revenue += op.amount
      map.set(op.serviceId, slot)
    }
    return map
  }, [state.operations])

  const rows = state.services.filter((s) =>
    (!category || s.category === category) &&
    (!availability || (availability === "activo") === s.active) &&
    matches(query, s.name, s.sku, s.category, s.description))

  const columns: Column<Service>[] = [
    {
      key: "name", header: "Servicio", sortValue: (s) => s.name,
      render: (s) => (
        <div className="min-w-[12rem]">
          <p className="font-medium">{s.name}</p>
          <p className="text-xs text-fg-subtle">{s.sku}</p>
        </div>
      ),
    },
    { key: "category", header: "Categoría", hideBelow: "md", sortValue: (s) => s.category, render: (s) => <Badge tone="neutral">{s.category}</Badge> },
    { key: "price", header: "Precio", align: "right", sortValue: (s) => s.price, render: (s) => formatCurrency(s.price) },
    { key: "ops", header: "Operaciones", align: "right", hideBelow: "sm", sortValue: (s) => usage.get(s.id)?.count ?? 0, render: (s) => formatNumber(usage.get(s.id)?.count ?? 0) },
    { key: "revenue", header: "Ingresos", align: "right", hideBelow: "lg", sortValue: (s) => usage.get(s.id)?.revenue ?? 0, render: (s) => formatCurrency(usage.get(s.id)?.revenue ?? 0) },
    { key: "active", header: "Estado", sortValue: (s) => Number(s.active), render: (s) => <Badge tone={s.active ? "success" : "neutral"} dot>{s.active ? "Activo" : "Pausado"}</Badge> },
  ]
  if (canManage) {
    columns.push({
      key: "actions", header: "", align: "right",
      render: (s) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="icon-btn h-8 w-8" title="Editar" aria-label={`Editar ${s.name}`} onClick={() => { setEditing(s); setFormOpen(true) }}><Pencil size={15} /></button>
          <button type="button" className="icon-btn h-8 w-8" title={s.active ? "Pausar" : "Activar"} aria-label={`${s.active ? "Pausar" : "Activar"} ${s.name}`} onClick={() => run({ type: "service.toggle", id: s.id })}>
            {s.active ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button type="button" className="icon-btn h-8 w-8 hover:text-danger" title="Eliminar" aria-label={`Eliminar ${s.name}`} onClick={() => setToDelete(s)}><Trash2 size={15} /></button>
        </div>
      ),
    })
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput value={query} onChange={setQuery} placeholder="Buscar por nombre, SKU o categoría" className="sm:w-72" />
          <select className="input sm:w-44" value={category} onChange={(e) => setCategory(e.target.value as Category | "")} aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input sm:w-36" value={availability} onChange={(e) => setAvailability(e.target.value as typeof availability)} aria-label="Filtrar por estado">
            <option value="">Todos</option>
            <option value="activo">Activos</option>
            <option value="pausado">Pausados</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              downloadCSV("catalogo_servicios", ["SKU", "Servicio", "Categoría", "Precio", "Estado", "Operaciones", "Ingresos"],
                rows.map((s) => [s.sku, s.name, s.category, s.price, s.active ? "Activo" : "Pausado", usage.get(s.id)?.count ?? 0, usage.get(s.id)?.revenue ?? 0]))
              notify(`CSV exportado (${rows.length} servicios)`)
            }}
          >
            <Download size={15} /> CSV
          </button>
          {canManage && <button type="button" className="btn-primary" onClick={() => { setEditing(null); setFormOpen(true) }}><Plus size={15} /> Nuevo servicio</button>}
        </div>
      </div>
      <DataTable
        label="Catálogo de servicios"
        rows={rows}
        columns={columns}
        rowKey={(s) => s.id}
        initialSort={{ key: "name", dir: "asc" }}
        onRowClick={canManage ? (s) => { setEditing(s); setFormOpen(true) } : undefined}
        emptyTitle="No hay servicios con estos filtros"
      />
      <ServiceFormModal open={formOpen} service={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!toDelete}
        title="Eliminar servicio"
        message={<>¿Eliminar <strong>{toDelete?.name}</strong>? Si tiene operaciones asociadas no podrá eliminarse; en ese caso puedes pausarlo.</>}
        confirmLabel="Eliminar"
        onCancel={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) run({ type: "service.delete", id: toDelete.id }); setToDelete(null) }}
      />
    </section>
  )
}

// ---------------------------------------------------------------- Operaciones
function OperationsTab({ initialQuery, canManage }: { initialQuery: string; canManage: boolean }) {
  const { state, today, run, notify, can } = useDemo()
  const [filters, setFilters] = useState<FilterState>(() => defaultFilters(today, "90d"))
  const [query, setQuery] = useState(initialQuery)
  const [status, setStatus] = useState<OperationStatus | "">("")
  const [channel, setChannel] = useState<Channel | "">("")
  const [formOpen, setFormOpen] = useState(false)
  const [detail, setDetail] = useState<Operation | null>(null)
  const [toDelete, setToDelete] = useState<Operation | null>(null)

  // Un código buscado desde la barra global puede ser anterior al rango por defecto.
  useEffect(() => {
    setQuery(initialQuery)
    if (initialQuery) setFilters(defaultFilters(today, "12m"))
  }, [initialQuery, today])

  const services = useMemo(() => serviceIndex(state.services), [state.services])
  const customers = useMemo(() => new Map(state.customers.map((c) => [c.id, c])), [state.customers])

  const rows = useMemo(() => filterOperations(state.operations, filters).filter((op) => {
    if (status && op.status !== status) return false
    if (channel && op.channel !== channel) return false
    const c = customers.get(op.customerId)
    return matches(query, op.code, c?.name, c?.company, services.get(op.serviceId)?.name)
  }), [state.operations, filters, status, channel, query, customers, services])

  const totals = summarize(rows)

  const columns: Column<Operation>[] = [
    { key: "code", header: "Código", sortValue: (o) => o.code, render: (o) => <span className="font-medium">{o.code}</span> },
    { key: "date", header: "Fecha", sortValue: (o) => `${o.date}|${o.code}`, render: (o) => formatDate(o.date) },
    {
      key: "customer", header: "Cliente", sortValue: (o) => customers.get(o.customerId)?.name ?? "",
      render: (o) => {
        const c = customers.get(o.customerId)
        return <div><p>{c?.name ?? "—"}</p><p className="text-xs text-fg-subtle">{c?.company}</p></div>
      },
    },
    { key: "service", header: "Servicio", hideBelow: "lg", sortValue: (o) => services.get(o.serviceId)?.name ?? "", render: (o) => <span className="text-fg-muted">{services.get(o.serviceId)?.name ?? "Eliminado"} × {o.quantity}</span> },
    { key: "channel", header: "Canal", hideBelow: "md", sortValue: (o) => o.channel, render: (o) => o.channel },
    { key: "status", header: "Estado", sortValue: (o) => o.status, render: (o) => <Badge tone={OPERATION_STATUS[o.status].tone} dot>{OPERATION_STATUS[o.status].label}</Badge> },
    { key: "amount", header: "Monto", align: "right", sortValue: (o) => o.amount, render: (o) => formatCurrency(o.amount) },
    {
      key: "actions", header: "", align: "right",
      render: (o) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="icon-btn h-8 w-8" title="Ver detalle" aria-label={`Ver ${o.code}`} onClick={() => setDetail(o)}><Eye size={15} /></button>
          {canManage && o.status !== "completada" && (
            <button type="button" className="icon-btn h-8 w-8 hover:text-danger" title="Eliminar" aria-label={`Eliminar ${o.code}`} onClick={() => setToDelete(o)}><Trash2 size={15} /></button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <DashboardFilters value={filters} onChange={setFilters} today={today} />
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchInput value={query} onChange={setQuery} placeholder="Código, cliente o servicio" className="sm:w-64" />
            <select className="input sm:w-40" value={status} onChange={(e) => setStatus(e.target.value as OperationStatus | "")} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              {(Object.keys(OPERATION_STATUS) as OperationStatus[]).map((k) => <option key={k} value={k}>{OPERATION_STATUS[k].label}</option>)}
            </select>
            <select className="input sm:w-36" value={channel} onChange={(e) => setChannel(e.target.value as Channel | "")} aria-label="Filtrar por canal">
              <option value="">Todos los canales</option>
              {CHANNELS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            {can("reports.export") && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  downloadCSV(`operaciones_${filters.start}_${filters.end}`, ["Código", "Fecha", "Cliente", "Servicio", "Cantidad", "Monto", "Canal", "Ciudad", "Estado"],
                    rows.map((o) => [o.code, o.date, customers.get(o.customerId)?.name, services.get(o.serviceId)?.name, o.quantity, o.amount, o.channel, CITY_BY_ID[o.city].name, OPERATION_STATUS[o.status].label]))
                  notify(`CSV exportado (${rows.length} operaciones)`)
                }}
              >
                <Download size={15} /> CSV
              </button>
            )}
            {canManage && <button type="button" className="btn-primary" onClick={() => setFormOpen(true)}><Plus size={15} /> Registrar operación</button>}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line bg-muted/40 px-4 py-2.5 text-xs text-fg-muted">
          <span><strong className="text-fg">{formatNumber(rows.length)}</strong> operaciones</span>
          <span><strong className="text-fg">{formatCurrency(totals.revenue)}</strong> en completadas</span>
          <span><strong className="text-fg">{formatNumber(totals.pending)}</strong> pendientes</span>
          <span><strong className="text-fg">{formatNumber(totals.cancelled)}</strong> canceladas</span>
        </div>
        <DataTable
          label="Operaciones comerciales"
          rows={rows}
          columns={columns}
          rowKey={(o) => o.id}
          initialSort={{ key: "date", dir: "desc" }}
          onRowClick={setDetail}
          emptyTitle="No hay operaciones con estos filtros"
        />
      </section>
      <OperationFormModal open={formOpen} onClose={() => setFormOpen(false)} />
      <OperationDetailModal operation={detail} onClose={() => setDetail(null)} />
      <ConfirmDialog
        open={!!toDelete}
        title="Eliminar operación"
        message={<>¿Eliminar la operación <strong>{toDelete?.code}</strong>? Esta acción no se puede deshacer.</>}
        confirmLabel="Eliminar"
        onCancel={() => setToDelete(null)}
        onConfirm={() => { if (toDelete) run({ type: "operation.delete", id: toDelete.id }); setToDelete(null) }}
      />
    </div>
  )
}

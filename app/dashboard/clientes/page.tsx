"use client"

import {
  ArrowLeft, Building2, CalendarDays, CircleDollarSign, Download, Mail, MapPin, MessageSquarePlus,
  Pencil, Phone, Plus, Receipt, Tag, Ticket, UserPlus, Users,
} from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import MetricCard from "@/components/cards/MetricCard"
import ChartCard from "@/components/charts/ChartCard"
import LineChart from "@/components/charts/LineChart"
import CustomerFormModal from "@/components/clients/CustomerFormModal"
import RequestFormModal from "@/components/clients/RequestFormModal"
import RoleGuard from "@/components/layout/RoleGuard"
import OperationDetailModal from "@/components/operations/OperationDetailModal"
import Badge from "@/components/ui/Badge"
import DataTable, { type Column } from "@/components/ui/DataTable"
import EmptyState from "@/components/ui/EmptyState"
import PageHeader from "@/components/ui/PageHeader"
import SearchInput, { matches } from "@/components/ui/SearchInput"
import { monthlyGrowth, serviceIndex, summarize } from "@/lib/demo/analytics"
import { CITIES, CITY_BY_ID, OPERATION_STATUS, PRIORITY, REQUEST_STATUS, SEGMENTS } from "@/lib/demo/constants"
import { addDays, formatDate, formatDateTime } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import type { CityId, Customer, CustomerRequest, CustomerStatus, Operation, RequestStatus, Segment } from "@/lib/demo/types"
import { downloadCSV } from "@/lib/export"
import { formatCompactCurrency, formatCurrency, formatNumber, initials } from "@/lib/format"

export default function ClientsPage() {
  return (
    <RoleGuard permission="view.clients">
      <ClientsDashboard />
    </RoleGuard>
  )
}

function ClientsDashboard() {
  const { user, state } = useDemo()
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  if (user?.role === "cliente") {
    const own = state.customers.find((c) => c.id === user.customerId)
    return own ? <CustomerProfile customer={own} /> : <EmptyState title="No hay una ficha de cliente asociada a este acceso." />
  }

  const selectedId = params.get("cliente")
  const selected = selectedId ? state.customers.find((c) => c.id === selectedId) : undefined
  const select = (id: string | null) => router.push(id ? `${pathname}?cliente=${id}` : pathname, { scroll: true })

  if (selectedId && !selected) {
    return <EmptyState title="El cliente no existe" description="Puede haber sido eliminado al restablecer los datos." action={<button type="button" className="btn-secondary" onClick={() => select(null)}>Volver al directorio</button>} />
  }
  return selected
    ? <CustomerProfile customer={selected} onBack={() => select(null)} />
    : <CustomerDirectory onSelect={select} />
}

// ---------------------------------------------------------------- Directorio
function CustomerDirectory({ onSelect }: { onSelect: (id: string) => void }) {
  const { state, today, can, notify } = useDemo()
  const [query, setQuery] = useState("")
  const [segment, setSegment] = useState<Segment | "">("")
  const [status, setStatus] = useState<CustomerStatus | "">("")
  const [city, setCity] = useState<CityId | "">("")
  const [creating, setCreating] = useState(false)

  const stats = useMemo(() => {
    const map = new Map<string, { spent: number; count: number; last: string }>()
    for (const op of state.operations) {
      const slot = map.get(op.customerId) ?? { spent: 0, count: 0, last: "" }
      slot.count++
      if (op.status === "completada") slot.spent += op.amount
      if (op.date > slot.last) slot.last = op.date
      map.set(op.customerId, slot)
    }
    return map
  }, [state.operations])

  const rows = state.customers.filter((c) =>
    (!segment || c.segment === segment) && (!status || c.status === status) && (!city || c.city === city) &&
    matches(query, c.name, c.company, c.email))

  const since = addDays(today, -29)
  const openRequests = state.requests.filter((r) => r.status !== "resuelta").length

  const columns: Column<Customer>[] = [
    {
      key: "name", header: "Cliente", sortValue: (c) => c.name,
      render: (c) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent">{initials(c.name)}</span>
          <div className="min-w-0"><p className="font-medium">{c.name}</p><p className="truncate text-xs text-fg-subtle">{c.email}</p></div>
        </div>
      ),
    },
    { key: "company", header: "Empresa", hideBelow: "md", sortValue: (c) => c.company, render: (c) => c.company },
    { key: "segment", header: "Segmento", hideBelow: "lg", sortValue: (c) => c.segment, render: (c) => <Badge>{c.segment}</Badge> },
    { key: "city", header: "Ciudad", hideBelow: "lg", sortValue: (c) => CITY_BY_ID[c.city].name, render: (c) => CITY_BY_ID[c.city].name },
    { key: "spent", header: "Total", align: "right", sortValue: (c) => stats.get(c.id)?.spent ?? 0, render: (c) => formatCurrency(stats.get(c.id)?.spent ?? 0) },
    { key: "last", header: "Última actividad", hideBelow: "sm", sortValue: (c) => stats.get(c.id)?.last ?? "", render: (c) => stats.get(c.id)?.last ? formatDate(stats.get(c.id)!.last) : <span className="text-fg-subtle">—</span> },
    { key: "status", header: "Estado", sortValue: (c) => c.status, render: (c) => <Badge tone={c.status === "activo" ? "success" : "neutral"} dot>{c.status === "activo" ? "Activo" : "Inactivo"}</Badge> },
  ]

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Dashboard de clientes"
        title="Directorio de clientes"
        description="Perfiles, historial de actividad y solicitudes. Selecciona un cliente para ver su ficha."
        actions={
          <>
            {can("reports.export") && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  downloadCSV("clientes", ["ID", "Nombre", "Correo", "Teléfono", "Empresa", "Segmento", "Ciudad", "Estado", "Cliente desde", "Operaciones", "Total completado"],
                    rows.map((c) => [c.id, c.name, c.email, c.phone, c.company, c.segment, CITY_BY_ID[c.city].name, c.status, c.createdAt, stats.get(c.id)?.count ?? 0, stats.get(c.id)?.spent ?? 0]))
                  notify(`CSV exportado (${rows.length} clientes)`)
                }}
              >
                <Download size={15} /> CSV
              </button>
            )}
            {can("customers.edit") && <button type="button" className="btn-primary" onClick={() => setCreating(true)}><UserPlus size={15} /> Nuevo cliente</button>}
          </>
        }
      />
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Clientes registrados" value={formatNumber(state.customers.length)} icon={<Users size={16} />} />
        <MetricCard title="Clientes activos" value={formatNumber(state.customers.filter((c) => c.status === "activo").length)} icon={<Tag size={16} />} />
        <MetricCard title="Altas últimos 30 días" value={formatNumber(state.customers.filter((c) => c.createdAt >= since).length)} icon={<UserPlus size={16} />} />
        <MetricCard title="Solicitudes sin resolver" value={formatNumber(openRequests)} icon={<Ticket size={16} />} />
      </section>
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line p-4 md:flex-row md:flex-wrap">
          <SearchInput value={query} onChange={setQuery} placeholder="Nombre, empresa o correo" className="md:w-72" />
          <select className="input md:w-40" value={segment} onChange={(e) => setSegment(e.target.value as Segment | "")} aria-label="Segmento">
            <option value="">Todos los segmentos</option>
            {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="input md:w-44" value={city} onChange={(e) => setCity(e.target.value as CityId | "")} aria-label="Ciudad">
            <option value="">Todas las ciudades</option>
            {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input md:w-36" value={status} onChange={(e) => setStatus(e.target.value as CustomerStatus | "")} aria-label="Estado">
            <option value="">Todos</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </select>
        </div>
        <DataTable
          label="Clientes"
          rows={rows}
          columns={columns}
          rowKey={(c) => c.id}
          initialSort={{ key: "spent", dir: "desc" }}
          onRowClick={(c) => onSelect(c.id)}
          emptyTitle="No hay clientes con estos filtros"
        />
      </section>
      <CustomerFormModal open={creating} customer={null} onClose={() => setCreating(false)} onCreated={onSelect} />
    </div>
  )
}

// ---------------------------------------------------------------- Ficha
function CustomerProfile({ customer, onBack }: { customer: Customer; onBack?: () => void }) {
  const { state, today, user, can, run } = useDemo()
  const [editing, setEditing] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [detail, setDetail] = useState<Operation | null>(null)
  const services = useMemo(() => serviceIndex(state.services), [state.services])
  const isOwn = user?.role === "cliente" && user.customerId === customer.id
  const canEdit = can("customers.edit") || isOwn
  const canRequest = can("requests.manage") || isOwn
  const manageRequests = can("requests.manage")

  const ops = useMemo(() => state.operations.filter((o) => o.customerId === customer.id), [state.operations, customer.id])
  const requests = useMemo(() => state.requests.filter((r) => r.customerId === customer.id), [state.requests, customer.id])
  const summary = summarize(ops)
  const monthly = useMemo(() => monthlyGrowth(ops, today, 12), [ops, today])
  const lastOp = ops.reduce<string>((max, o) => (o.date > max ? o.date : max), "")
  const city = CITY_BY_ID[customer.city]

  const requestCounts = (Object.keys(REQUEST_STATUS) as RequestStatus[]).map((s) => ({ status: s, count: requests.filter((r) => r.status === s).length }))

  const timeline = useMemo(() => {
    const items: { id: string; at: string; title: string; detail: string; icon: React.ReactNode }[] = []
    ops.forEach((o) => items.push({
      id: o.id, at: `${o.date}T12:00:00`, title: `${o.code} · ${services.get(o.serviceId)?.name ?? "Servicio"}`,
      detail: `${formatCurrency(o.amount)} · ${OPERATION_STATUS[o.status].label}`, icon: <Receipt size={14} />,
    }))
    requests.forEach((r) => items.push({
      id: r.id, at: r.createdAt, title: `${r.code} · ${r.subject}`, detail: `Solicitud ${REQUEST_STATUS[r.status].label.toLowerCase()}`, icon: <Ticket size={14} />,
    }))
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)
  }, [ops, requests, services])

  const opColumns: Column<Operation>[] = [
    { key: "code", header: "Código", sortValue: (o) => o.code, render: (o) => <span className="font-medium">{o.code}</span> },
    { key: "date", header: "Fecha", sortValue: (o) => `${o.date}|${o.code}`, render: (o) => formatDate(o.date) },
    { key: "service", header: "Servicio", hideBelow: "md", sortValue: (o) => services.get(o.serviceId)?.name ?? "", render: (o) => services.get(o.serviceId)?.name ?? "Eliminado" },
    { key: "status", header: "Estado", sortValue: (o) => o.status, render: (o) => <Badge tone={OPERATION_STATUS[o.status].tone} dot>{OPERATION_STATUS[o.status].label}</Badge> },
    { key: "amount", header: "Monto", align: "right", sortValue: (o) => o.amount, render: (o) => formatCurrency(o.amount) },
  ]

  const requestColumns: Column<CustomerRequest>[] = [
    { key: "code", header: "Solicitud", sortValue: (r) => r.code, render: (r) => <div className="min-w-[12rem]"><p className="font-medium">{r.subject}</p><p className="text-xs text-fg-subtle">{r.code} · {formatDateTime(r.createdAt)}</p></div> },
    { key: "priority", header: "Prioridad", hideBelow: "sm", sortValue: (r) => ["baja", "media", "alta"].indexOf(r.priority), render: (r) => <Badge tone={PRIORITY[r.priority].tone}>{PRIORITY[r.priority].label}</Badge> },
    {
      key: "status", header: "Estado", sortValue: (r) => r.status,
      render: (r) => manageRequests ? (
        <select
          className="input h-8 w-auto py-0 text-xs"
          value={r.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => run({ type: "request.setStatus", id: r.id, status: e.target.value as RequestStatus })}
          aria-label={`Estado de ${r.code}`}
        >
          {(Object.keys(REQUEST_STATUS) as RequestStatus[]).map((s) => <option key={s} value={s}>{REQUEST_STATUS[s].label}</option>)}
        </select>
      ) : <Badge tone={REQUEST_STATUS[r.status].tone} dot>{REQUEST_STATUS[r.status].label}</Badge>,
    },
  ]

  return (
    <div className="space-y-6 animate-slide-up">
      {onBack && (
        <button type="button" className="btn-ghost -ml-2" onClick={onBack}><ArrowLeft size={15} /> Directorio de clientes</button>
      )}
      <PageHeader
        eyebrow={isOwn ? "Mi portal" : "Ficha de cliente"}
        title={isOwn ? `Hola, ${customer.name.split(" ")[0]}` : customer.name}
        description={isOwn ? "Revisa tu actividad, tus operaciones y el estado de tus solicitudes." : `${customer.company} · ${customer.segment}`}
        actions={
          <>
            {canEdit && <button type="button" className="btn-secondary" onClick={() => setEditing(true)}><Pencil size={15} /> {isOwn ? "Editar mis datos" : "Editar ficha"}</button>}
            {canRequest && <button type="button" className="btn-primary" onClick={() => setRequesting(true)}><MessageSquarePlus size={15} /> Nueva solicitud</button>}
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card card-pad">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent/15 text-lg font-semibold text-accent">{initials(customer.name)}</span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{customer.name}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Badge tone={customer.status === "activo" ? "success" : "neutral"} dot>{customer.status === "activo" ? "Activo" : "Inactivo"}</Badge>
                <Badge tone="accent">{customer.segment}</Badge>
              </div>
            </div>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            {([
              [<Building2 key="i" size={15} />, "Empresa", customer.company],
              [<Mail key="i" size={15} />, "Correo", customer.email],
              [<Phone key="i" size={15} />, "Teléfono", customer.phone],
              [<MapPin key="i" size={15} />, "Ciudad", `${city.name}, ${city.country}`],
              [<CalendarDays key="i" size={15} />, "Cliente desde", formatDate(customer.createdAt)],
            ] as [React.ReactNode, string, string][]).map(([icon, label, value]) => (
              <div key={label} className="flex items-start gap-3">
                <span className="mt-0.5 text-fg-subtle">{icon}</span>
                <div className="min-w-0"><dt className="text-[11px] text-fg-subtle">{label}</dt><dd className="truncate">{value}</dd></div>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:col-span-2">
          <MetricCard title="Total en operaciones completadas" value={formatCurrency(summary.revenue)} icon={<CircleDollarSign size={16} />} />
          <MetricCard title="Operaciones registradas" value={formatNumber(summary.operations)} icon={<Receipt size={16} />} />
          <MetricCard title="Ticket promedio" value={formatCurrency(summary.averageTicket)} icon={<Tag size={16} />} />
          <article className="card card-pad">
            <p className="text-xs font-medium text-fg-muted">Estado de solicitudes</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {requestCounts.map(({ status, count }) => (
                <div key={status} className="rounded-lg bg-muted px-2 py-2">
                  <p className="text-xl font-semibold tabular-nums">{count}</p>
                  <p className="text-[11px] text-fg-subtle">{REQUEST_STATUS[status].label}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-fg-subtle">Última operación: {lastOp ? formatDate(lastOp) : "sin registros"}</p>
          </article>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Actividad mensual" subtitle="Monto de operaciones completadas, últimos 12 meses">
          <LineChart
            data={monthly.map((m) => ({ mes: m.label, monto: m.revenue }))}
            xKey="mes"
            series={[{ key: "monto", label: "Monto completado" }]}
            valueFormatter={formatCurrency}
            axisFormatter={formatCompactCurrency}
            height={250}
          />
        </ChartCard>
        <ChartCard title="Historial reciente" subtitle="Últimos movimientos de la cuenta">
          {timeline.length === 0 ? <EmptyState title="Sin actividad registrada" /> : (
            <ol className="relative space-y-4 border-l border-line pl-5">
              {timeline.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[29px] flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface text-fg-subtle">{item.icon}</span>
                  <p className="text-xs font-medium text-fg">{item.title}</p>
                  <p className="text-[11px] text-fg-subtle">{item.detail} · {formatDateTime(item.at)}</p>
                </li>
              ))}
            </ol>
          )}
        </ChartCard>
      </section>

      <section className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-line p-4"><h2 className="card-title">Operaciones</h2><p className="card-subtitle">Haz clic en una fila para ver el detalle</p></div>
          <DataTable label="Operaciones del cliente" rows={ops} columns={opColumns} rowKey={(o) => o.id} initialSort={{ key: "date", dir: "desc" }} pageSize={10} onRowClick={setDetail} emptyTitle="Este cliente aún no tiene operaciones" emptyDescription="Las operaciones registradas en el módulo comercial aparecerán aquí." />
        </div>
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line p-4">
            <div><h2 className="card-title">Solicitudes</h2><p className="card-subtitle">{manageRequests ? "Cambia el estado directamente en la tabla" : "Seguimiento de tus solicitudes"}</p></div>
            {canRequest && <button type="button" className="btn-secondary btn-sm" onClick={() => setRequesting(true)}><Plus size={14} /> Nueva</button>}
          </div>
          <DataTable label="Solicitudes del cliente" rows={requests} columns={requestColumns} rowKey={(r) => r.id} initialSort={{ key: "code", dir: "desc" }} pageSize={10} emptyTitle="Sin solicitudes" emptyDescription="Las solicitudes creadas aparecerán aquí." />
        </div>
      </section>

      <CustomerFormModal open={editing} customer={customer} onClose={() => setEditing(false)} />
      <RequestFormModal open={requesting} customerId={customer.id} onClose={() => setRequesting(false)} />
      <OperationDetailModal operation={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

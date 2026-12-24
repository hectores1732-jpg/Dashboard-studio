"use client"

import { DollarSign, Download, FileText, Lightbulb, Percent, Receipt, Users } from "lucide-react"
import { useMemo, useState } from "react"
import MetricCard from "@/components/cards/MetricCard"
import BarChart from "@/components/charts/BarChart"
import ChartCard from "@/components/charts/ChartCard"
import DonutChart from "@/components/charts/DonutChart"
import LineChart from "@/components/charts/LineChart"
import DashboardFilters, { defaultFilters, describeFilters, type FilterState } from "@/components/filters/DashboardFilters"
import RoleGuard from "@/components/layout/RoleGuard"
import OperationsMap from "@/components/maps/OperationsMap"
import OperationDetailModal from "@/components/operations/OperationDetailModal"
import Badge from "@/components/ui/Badge"
import DataTable, { type Column } from "@/components/ui/DataTable"
import PageHeader from "@/components/ui/PageHeader"
import SearchInput, { matches } from "@/components/ui/SearchInput"
import {
  bucketFor, delta, filterOperations, groupRevenue, monthlyGrowth, previousRange, revenueTrend, serviceIndex, summarize,
} from "@/lib/demo/analytics"
import { CITY_BY_ID, OPERATION_STATUS } from "@/lib/demo/constants"
import { formatDate } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import type { Operation, OperationStatus } from "@/lib/demo/types"
import { printReport } from "@/lib/export"
import { executiveReport, exportOperationsCSV } from "@/lib/reports"
import { formatCompactCurrency, formatCurrency, formatDelta, formatNumber, formatPercent } from "@/lib/format"

export default function ExecutivePage() {
  return (
    <RoleGuard permission="view.executive">
      <ExecutiveDashboard />
    </RoleGuard>
  )
}

function ExecutiveDashboard() {
  const { state, today, can, notify } = useDemo()
  const [filters, setFilters] = useState<FilterState>(() => defaultFilters(today))
  const [category, setCategory] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<OperationStatus | "">("")
  const [detail, setDetail] = useState<Operation | null>(null)

  const services = useMemo(() => serviceIndex(state.services), [state.services])
  const customers = useMemo(() => new Map(state.customers.map((c) => [c.id, c])), [state.customers])
  const categoryOf = (op: Operation) => services.get(op.serviceId)?.category ?? "Sin categoría"

  const data = useMemo(() => {
    const current = filterOperations(state.operations, filters)
    const previous = filterOperations(state.operations, { ...previousRange(filters), city: filters.city })
    const allCities = filterOperations(state.operations, { ...filters, city: "" })
    return {
      current,
      summary: summarize(current),
      previous: summarize(previous),
      trend: revenueTrend(state.operations, filters, filters.city),
      byCategory: groupRevenue(current, (op) => services.get(op.serviceId)?.category ?? "Sin categoría"),
      byChannel: groupRevenue(current, (op) => op.channel),
      byCity: groupRevenue(allCities, (op) => op.city),
      growth: monthlyGrowth(state.operations, today, 12, filters.city),
    }
  }, [state.operations, filters, services, today])

  const { summary: s, previous: p } = data
  const bucket = bucketFor(filters)

  const tableRows = useMemo(() => data.current
    .filter((op) => (!category || categoryOf(op) === category) && (!status || op.status === status))
    .filter((op) => {
      const c = customers.get(op.customerId)
      return matches(query, op.code, c?.name, c?.company, services.get(op.serviceId)?.name)
    }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [data.current, category, status, query, customers, services])

  const insights = useMemo(() => {
    const items: string[] = []
    const top = data.byCategory[0]
    if (top && s.revenue > 0) items.push(`${top.key} concentra el ${Math.round((top.revenue / s.revenue) * 100)} % de los ingresos del período.`)
    const city = data.byCity[0]
    if (city && !filters.city) items.push(`${CITY_BY_ID[city.key].name} es la ciudad con más ingresos (${formatCurrency(city.revenue)}).`)
    const d = delta(s.revenue, p.revenue)
    if (d !== null) items.push(`Los ingresos ${d >= 0 ? "crecieron" : "cayeron"} ${formatDelta(d).replace(/^[+−]/, "")} respecto del período anterior.`)
    if (s.pending > 0) items.push(`${s.pending} operaciones siguen pendientes de cierre.`)
    return items
  }, [data, s, p, filters.city])

  const columns: Column<Operation>[] = [
    { key: "code", header: "Operación", render: (op) => <span className="font-medium">{op.code}</span>, sortValue: (op) => op.code },
    { key: "date", header: "Fecha", render: (op) => formatDate(op.date), sortValue: (op) => `${op.date}|${op.code}` },
    { key: "customer", header: "Cliente", render: (op) => customers.get(op.customerId)?.name ?? "—", sortValue: (op) => customers.get(op.customerId)?.name ?? "" },
    { key: "service", header: "Servicio", hideBelow: "lg", render: (op) => <span className="text-fg-muted">{services.get(op.serviceId)?.name ?? "—"}</span> },
    { key: "city", header: "Ciudad", hideBelow: "md", render: (op) => CITY_BY_ID[op.city].name, sortValue: (op) => CITY_BY_ID[op.city].name },
    { key: "status", header: "Estado", render: (op) => <Badge tone={OPERATION_STATUS[op.status].tone} dot>{OPERATION_STATUS[op.status].label}</Badge>, sortValue: (op) => op.status },
    { key: "amount", header: "Monto", align: "right", render: (op) => formatCurrency(op.amount), sortValue: (op) => op.amount },
  ]

  function exportCSV() {
    const count = exportOperationsCSV(state, tableRows, `operaciones_${filters.start}_${filters.end}`)
    notify(`CSV exportado (${count} operaciones)`, "success")
  }

  function exportPDF() {
    printReport(executiveReport(state, filters, today)).then(
      () => notify("Reporte listo: elige «Guardar como PDF» en el diálogo de impresión", "info"),
      (error: Error) => notify(error.message, "danger"),
    )
  }

  const exportAllowed = can("reports.export")

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Dashboard ejecutivo"
        title="Rendimiento del negocio"
        description="Ingresos, actividad y crecimiento con comparación automática contra el período anterior."
        actions={exportAllowed && (
          <>
            <button type="button" className="btn-secondary" onClick={exportCSV}><Download size={15} /> CSV</button>
            <button type="button" className="btn-primary" onClick={exportPDF}><FileText size={15} /> PDF</button>
          </>
        )}
      />

      <DashboardFilters value={filters} onChange={setFilters} today={today} />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores clave">
        <MetricCard title="Ingresos (simulados)" value={formatCurrency(s.revenue)} change={delta(s.revenue, p.revenue)} icon={<DollarSign size={16} />} />
        <MetricCard title="Operaciones registradas" value={formatNumber(s.operations)} change={delta(s.operations, p.operations)} icon={<Receipt size={16} />} />
        <MetricCard title="Clientes activos" value={formatNumber(s.activeCustomers)} change={delta(s.activeCustomers, p.activeCustomers)} icon={<Users size={16} />} />
        <MetricCard title="Tasa de cancelación" value={formatPercent(s.cancellationRate)} change={delta(s.cancellationRate, p.cancellationRate)} invert icon={<Percent size={16} />} />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="Tendencia de ingresos"
          subtitle={`Agrupado por ${bucket === "day" ? "día" : bucket === "week" ? "semana" : "mes"} · línea punteada: período anterior`}
          actions={<span className="text-xs text-fg-subtle">Ticket promedio <strong className="text-fg">{formatCurrency(s.averageTicket)}</strong></span>}
        >
          <LineChart
            data={data.trend}
            xKey="label"
            series={[{ key: "actual", label: "Período actual" }, { key: "anterior", label: "Período anterior", dashed: true }]}
            valueFormatter={formatCurrency}
            axisFormatter={formatCompactCurrency}
          />
        </ChartCard>
        <ChartCard title="Lecturas del período" subtitle="Calculadas a partir de los datos filtrados">
          <ul className="space-y-3">
            {insights.length === 0 && <li className="text-sm text-fg-subtle">Sin datos suficientes en el período.</li>}
            {insights.map((text) => (
              <li key={text} className="flex gap-3 rounded-lg border border-line bg-muted/40 p-3 text-sm text-fg-muted">
                <Lightbulb size={16} className="mt-0.5 shrink-0 text-accent" />
                {text}
              </li>
            ))}
          </ul>
        </ChartCard>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Ingresos por categoría"
          subtitle="Haz clic en una barra para filtrar la tabla de actividad"
          actions={category && <button type="button" className="chip chip-active" onClick={() => setCategory(null)}>{category} ✕</button>}
        >
          <BarChart
            data={data.byCategory.map((r) => ({ name: r.key, ingresos: r.revenue }))}
            categoryKey="name"
            barKey="ingresos"
            barLabel="Ingresos"
            horizontal
            height={240}
            valueFormatter={formatCurrency}
            axisFormatter={formatCompactCurrency}
            selected={category}
            onSelect={(name) => setCategory((c) => (c === name ? null : name))}
          />
        </ChartCard>
        <ChartCard title="Operaciones por canal" subtitle="Distribución del período">
          <DonutChart
            data={data.byChannel.map((r) => ({ name: r.key, value: r.count }))}
            centerValue={formatNumber(s.operations)}
            centerLabel="operaciones"
            valueFormatter={formatNumber}
          />
        </ChartCard>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <ChartCard
          className="xl:col-span-3"
          title="Ubicaciones georreferenciadas"
          subtitle="Ingresos por ciudad · haz clic en un punto para filtrar todo el dashboard"
          actions={filters.city && <button type="button" className="chip chip-active" onClick={() => setFilters({ ...filters, city: "" })}>{CITY_BY_ID[filters.city].name} ✕</button>}
        >
          <OperationsMap
            points={data.byCity.map((r) => ({ city: r.key, revenue: r.revenue, operations: r.count }))}
            selected={filters.city}
            onSelect={(city) => setFilters({ ...filters, city })}
          />
        </ChartCard>
        <ChartCard className="xl:col-span-2" title="Crecimiento mensual" subtitle="Ingresos de los últimos 12 meses y variación mes a mes">
          <div className="max-h-[360px] overflow-y-auto">
            <table className="data-table">
              <thead><tr><th>Mes</th><th className="text-right">Ingresos</th><th className="text-right">Var.</th></tr></thead>
              <tbody>
                {[...data.growth].reverse().map((row) => (
                  <tr key={row.month}>
                    <td className="capitalize">{row.label}</td>
                    <td className="text-right tabular-nums">{formatCurrency(row.revenue)}</td>
                    <td className={`text-right tabular-nums ${row.growth === null ? "text-fg-subtle" : row.growth >= 0 ? "text-success" : "text-danger"}`}>{formatDelta(row.growth)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="card-title">Actividad del período</h2>
            <p className="card-subtitle">{describeFilters(filters)}{category ? ` · ${category}` : ""}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchInput value={query} onChange={setQuery} placeholder="Buscar operación o cliente" className="sm:w-64" />
            <select className="input sm:w-40" value={status} onChange={(e) => setStatus(e.target.value as OperationStatus | "")} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              {(Object.keys(OPERATION_STATUS) as OperationStatus[]).map((k) => <option key={k} value={k}>{OPERATION_STATUS[k].label}</option>)}
            </select>
          </div>
        </div>
        <DataTable
          label="Operaciones del período"
          rows={tableRows}
          columns={columns}
          rowKey={(op) => op.id}
          initialSort={{ key: "date", dir: "desc" }}
          onRowClick={setDetail}
          emptyTitle="No hay operaciones con estos filtros"
        />
      </section>

      <OperationDetailModal operation={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

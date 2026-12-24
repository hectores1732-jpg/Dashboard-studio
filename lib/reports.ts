// Construcción de reportes compartida por los dashboards ejecutivo y de administración.

import { delta, filterOperations, groupRevenue, monthlyGrowth, previousRange, serviceIndex, summarize, type OperationFilter } from "./demo/analytics"
import { CITY_BY_ID, OPERATION_STATUS, ROLES } from "./demo/constants"
import { formatDate } from "./demo/dates"
import type { EventSummary } from "./demo/eventAnalytics"
import type { DemoState, Operation } from "./demo/types"
import { downloadCSV, type ReportDocument } from "./export"
import { formatCurrency, formatDelta, formatNumber, formatPercent } from "./format"

export function describeRange(filter: OperationFilter): string {
  const city = filter.city ? ` · ${CITY_BY_ID[filter.city].name}` : ""
  return `${formatDate(filter.start)} – ${formatDate(filter.end)}${city}`
}

export function executiveReport(state: DemoState, filter: OperationFilter, today: string): ReportDocument {
  const services = serviceIndex(state.services)
  const current = filterOperations(state.operations, filter)
  const s = summarize(current)
  const p = summarize(filterOperations(state.operations, { ...previousRange(filter), city: filter.city }))
  const byCategory = groupRevenue(current, (op) => services.get(op.serviceId)?.category ?? "Sin categoría")
  const growth = monthlyGrowth(state.operations, today, 12, filter.city)

  return {
    workspace: state.settings.workspaceName,
    title: "Reporte ejecutivo",
    subtitle: describeRange(filter),
    sections: [
      {
        title: "Indicadores del período",
        kpis: [
          { label: "Ingresos", value: formatCurrency(s.revenue), hint: `${formatDelta(delta(s.revenue, p.revenue))} vs. anterior` },
          { label: "Operaciones", value: formatNumber(s.operations), hint: `${formatDelta(delta(s.operations, p.operations))} vs. anterior` },
          { label: "Clientes activos", value: formatNumber(s.activeCustomers), hint: `Ticket promedio ${formatCurrency(s.averageTicket)}` },
          { label: "Cancelación", value: formatPercent(s.cancellationRate), hint: `${formatNumber(s.pending)} pendientes` },
        ],
      },
      {
        title: "Ingresos por categoría",
        table: {
          headers: ["Categoría", "Operaciones", "Ingresos", "Participación"],
          align: ["left", "right", "right", "right"],
          rows: byCategory.map((r) => [r.key, formatNumber(r.count), formatCurrency(r.revenue), s.revenue ? formatPercent(r.revenue / s.revenue) : "—"]),
        },
      },
      {
        title: "Crecimiento mensual (últimos 12 meses)",
        table: {
          headers: ["Mes", "Operaciones", "Ingresos", "Variación"],
          align: ["left", "right", "right", "right"],
          rows: growth.map((r) => [r.label, formatNumber(r.operations), formatCurrency(r.revenue), formatDelta(r.growth)]),
        },
        note: "El último mes puede estar en curso. Ingresos = operaciones completadas.",
      },
    ],
  }
}

export function exportOperationsCSV(state: DemoState, operations: Operation[], filename: string): number {
  const services = serviceIndex(state.services)
  const customers = new Map(state.customers.map((c) => [c.id, c]))
  downloadCSV(filename,
    ["Código", "Fecha", "Cliente", "Empresa", "Servicio", "Categoría", "Canal", "Ciudad", "País", "Cantidad", "Precio unitario", "Monto", "Estado"],
    operations.map((op) => {
      const c = customers.get(op.customerId)
      const srv = services.get(op.serviceId)
      return [op.code, op.date, c?.name, c?.company, srv?.name, srv?.category, op.channel, CITY_BY_ID[op.city].name, CITY_BY_ID[op.city].country, op.quantity, op.unitPrice, op.amount, OPERATION_STATUS[op.status].label]
    }))
  return operations.length
}

export function exportUsersCSV(state: DemoState): number {
  downloadCSV("usuarios", ["ID", "Nombre", "Correo", "Rol", "Estado", "Creado", "Último acceso"],
    state.users.map((u) => [u.id, u.name, u.email, ROLES[u.role].label, u.active ? "Activo" : "Inactivo", u.createdAt.slice(0, 10), u.lastAccess?.slice(0, 16).replace("T", " ") ?? ""]))
  return state.users.length
}

export function exportActivityCSV(state: DemoState, entries = state.activity): number {
  downloadCSV("actividad_sistema", ["Fecha", "Usuario", "Módulo", "Evento"],
    entries.map((a) => [a.at.replace("T", " "), a.actor, a.type, a.message]))
  return entries.length
}

export interface EventsReportInput {
  workspace: string
  subtitle: string
  summary: EventSummary
  byRegion: { label: string; count: number; value: number }[]
  topComunas: { label: string; region: string; count: number }[]
  byCategory: { label: string; count: number }[]
  alerts: string[]
}

export function eventsReport(input: EventsReportInput): ReportDocument {
  const s = input.summary
  return {
    workspace: input.workspace,
    title: "Reporte de eventos georreferenciados",
    subtitle: input.subtitle,
    sections: [
      {
        title: "Indicadores",
        kpis: [
          { label: "Eventos", value: formatNumber(s.total), hint: `${formatNumber(Math.round(s.dailyAverage))} por día` },
          { label: "Unidades", value: formatNumber(s.value) },
          { label: "Comunas activas", value: formatNumber(s.comunas), hint: `${s.regions} regiones` },
          { label: "Tasa de validación", value: formatPercent(s.validationRate), hint: `${formatNumber(s.pending)} pendientes` },
        ],
      },
      {
        title: "Eventos por región",
        table: { headers: ["Región", "Eventos", "Unidades", "Participación"], align: ["left", "right", "right", "right"], rows: input.byRegion.map((r) => [r.label, formatNumber(r.count), formatNumber(r.value), s.total ? formatPercent(r.count / s.total) : "—"]) },
      },
      {
        title: "Comunas con más eventos",
        table: { headers: ["Comuna", "Región", "Eventos"], align: ["left", "left", "right"], rows: input.topComunas.map((c) => [c.label, c.region, formatNumber(c.count)]) },
      },
      {
        title: "Eventos por categoría",
        table: { headers: ["Categoría", "Eventos"], align: ["left", "right"], rows: input.byCategory.map((c) => [c.label, formatNumber(c.count)]) },
        note: input.alerts.length ? `Alertas activas: ${input.alerts.join("; ")}.` : "Sin alertas de incidencias activas.",
      },
    ],
  }
}

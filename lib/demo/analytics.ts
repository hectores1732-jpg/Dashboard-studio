// Cálculos derivados. Todos los dashboards leen de aquí, por eso una operación
// creada en el módulo comercial se refleja en el ejecutivo sin sincronización extra.

import { addDays, addMonths, daysBetween, formatDay, formatMonth, monthKey, parseISODate } from "./dates.ts"
import type { CityId, Operation, Service } from "./types"

export interface DateRange {
  start: string
  end: string
}

export interface OperationFilter extends DateRange {
  city?: CityId | ""
}

export function inRange(date: string, range: DateRange): boolean {
  return date >= range.start && date <= range.end
}

export function filterOperations(operations: Operation[], filter: OperationFilter): Operation[] {
  return operations.filter((op) => inRange(op.date, filter) && (!filter.city || op.city === filter.city))
}

/** Período inmediatamente anterior, de la misma duración. */
export function previousRange(range: DateRange): DateRange {
  const length = daysBetween(range.start, range.end)
  return { start: addDays(range.start, -length), end: addDays(range.start, -1) }
}

export interface Summary {
  revenue: number
  operations: number
  completed: number
  pending: number
  cancelled: number
  averageTicket: number
  activeCustomers: number
  cancellationRate: number
}

export function summarize(operations: Operation[]): Summary {
  let revenue = 0
  let completed = 0
  let pending = 0
  let cancelled = 0
  const customers = new Set<string>()
  for (const op of operations) {
    if (op.status === "completada") {
      revenue += op.amount
      completed++
    } else if (op.status === "pendiente") pending++
    else cancelled++
    if (op.status !== "cancelada") customers.add(op.customerId)
  }
  return {
    revenue,
    operations: operations.length,
    completed,
    pending,
    cancelled,
    averageTicket: completed ? revenue / completed : 0,
    activeCustomers: customers.size,
    cancellationRate: operations.length ? cancelled / operations.length : 0,
  }
}

/** Variación relativa; null cuando no hay base de comparación. */
export function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return (current - previous) / previous
}

export type Bucket = "day" | "week" | "month"

export function bucketFor(range: DateRange): Bucket {
  const days = daysBetween(range.start, range.end)
  if (days <= 31) return "day"
  if (days <= 120) return "week"
  return "month"
}

export interface TrendPoint {
  label: string
  actual: number
  anterior: number
  operaciones: number
}

/**
 * Serie de ingresos del período, alineada posición a posición con el período
 * anterior para comparar tendencias en el mismo gráfico.
 */
export function revenueTrend(operations: Operation[], range: DateRange, city?: CityId | ""): TrendPoint[] {
  const bucket = bucketFor(range)
  const prev = previousRange(range)
  const current = bucketize(filterOperations(operations, { ...range, city }), range, bucket)
  const before = bucketize(filterOperations(operations, { ...prev, city }), prev, bucket)
  return current.map((point, i) => ({
    label: point.label,
    actual: point.revenue,
    anterior: before[i]?.revenue ?? 0,
    operaciones: point.count,
  }))
}

function bucketize(operations: Operation[], range: DateRange, bucket: Bucket) {
  const keys: { key: string; label: string }[] = []
  if (bucket === "month") {
    let cursor = `${monthKey(range.start)}-01`
    while (monthKey(cursor) <= monthKey(range.end)) {
      keys.push({ key: monthKey(cursor), label: formatMonth(monthKey(cursor)) })
      cursor = addMonths(cursor, 1)
    }
  } else {
    const step = bucket === "day" ? 1 : 7
    for (let cursor = range.start; cursor <= range.end; cursor = addDays(cursor, step)) {
      keys.push({ key: cursor, label: formatDay(cursor) })
    }
  }
  const totals = new Map(keys.map((k) => [k.key, { revenue: 0, count: 0 }]))
  for (const op of operations) {
    const key = bucket === "month"
      ? monthKey(op.date)
      : addDays(range.start, Math.floor((daysBetween(range.start, op.date) - 1) / (bucket === "day" ? 1 : 7)) * (bucket === "day" ? 1 : 7))
    const slot = totals.get(key)
    if (!slot) continue
    slot.count++
    if (op.status === "completada") slot.revenue += op.amount
  }
  return keys.map((k) => ({ label: k.label, revenue: totals.get(k.key)!.revenue, count: totals.get(k.key)!.count }))
}

export function groupRevenue<K extends string>(operations: Operation[], keyOf: (op: Operation) => K) {
  const map = new Map<K, { revenue: number; count: number }>()
  for (const op of operations) {
    const key = keyOf(op)
    const slot = map.get(key) ?? { revenue: 0, count: 0 }
    slot.count++
    if (op.status === "completada") slot.revenue += op.amount
    map.set(key, slot)
  }
  return [...map.entries()]
    .map(([key, value]) => ({ key, ...value }))
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count)
}

export function serviceIndex(services: Service[]) {
  return new Map(services.map((s) => [s.id, s]))
}

export interface MonthlyGrowthRow {
  month: string
  label: string
  revenue: number
  operations: number
  growth: number | null
}

/** Últimos N meses cerrando en el mes de `anchor` (el último puede estar en curso). */
export function monthlyGrowth(operations: Operation[], anchor: string, months = 12, city?: CityId | ""): MonthlyGrowthRow[] {
  const first = addMonths(`${monthKey(anchor)}-01`, -(months - 1))
  const totals = new Map<string, { revenue: number; operations: number }>()
  for (let i = 0; i < months + 1; i++) totals.set(monthKey(addMonths(first, i - 1)), { revenue: 0, operations: 0 })
  for (const op of operations) {
    if (city && op.city !== city) continue
    const slot = totals.get(monthKey(op.date))
    if (!slot) continue
    slot.operations++
    if (op.status === "completada") slot.revenue += op.amount
  }
  const rows: MonthlyGrowthRow[] = []
  for (let i = 0; i < months; i++) {
    const key = monthKey(addMonths(first, i))
    const prevKey = monthKey(addMonths(first, i - 1))
    const current = totals.get(key)!
    const previous = totals.get(prevKey)!
    rows.push({
      month: key,
      label: formatMonth(key),
      revenue: current.revenue,
      operations: current.operations,
      growth: delta(current.revenue, previous.revenue),
    })
  }
  return rows
}

export function presetRange(preset: RangePreset, anchor: string): DateRange {
  switch (preset) {
    case "7d": return { start: addDays(anchor, -6), end: anchor }
    case "30d": return { start: addDays(anchor, -29), end: anchor }
    case "90d": return { start: addDays(anchor, -89), end: anchor }
    case "mes": return { start: `${monthKey(anchor)}-01`, end: anchor }
    case "12m": return { start: addMonths(`${monthKey(anchor)}-01`, -11), end: anchor }
  }
}

export type RangePreset = "7d" | "30d" | "90d" | "mes" | "12m"

export const RANGE_PRESETS: { id: RangePreset; label: string }[] = [
  { id: "7d", label: "7 días" },
  { id: "30d", label: "30 días" },
  { id: "90d", label: "90 días" },
  { id: "mes", label: "Mes actual" },
  { id: "12m", label: "12 meses" },
]

export function weekdayActivity(operations: Operation[]) {
  const names = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]
  const counts = new Array(7).fill(0)
  for (const op of operations) counts[parseISODate(op.date).getDay()]++
  return [1, 2, 3, 4, 5, 6, 0].map((d) => ({ name: names[d], operaciones: counts[d] }))
}

// Métricas del mapa de eventos. Funciones puras: el mapa, los KPIs y los
// gráficos leen el mismo conjunto filtrado, por eso siempre coinciden.

import { previousRange, type DateRange } from "./analytics.ts"
import { addDays, daysBetween, formatDay } from "./dates.ts"
import { COMUNA_BY_CODE } from "./geo.ts"
import type { EventCategory, EventStatus, GeoEvent } from "./types"

/** [sur, oeste, norte, este] */
export type Bounds = [number, number, number, number]

export interface EventFilter extends DateRange {
  /** Código de polígono regional (Biobío y Ñuble comparten el 8). */
  regionCode?: number | null
  comunaCode?: string
  categories?: EventCategory[]
  status?: EventStatus | ""
  /** Fecha límite de la reproducción temporal (incluida). */
  until?: string
  bounds?: Bounds | null
}

export function inBounds(e: { lat: number; lng: number }, b: Bounds): boolean {
  return e.lat >= b[0] && e.lat <= b[2] && e.lng >= b[1] && e.lng <= b[3]
}

export function filterEvents(events: GeoEvent[], f: EventFilter): GeoEvent[] {
  const end = f.until && f.until < f.end ? f.until : f.end
  const categories = f.categories && f.categories.length ? new Set(f.categories) : null
  return events.filter((e) => {
    const day = e.at.slice(0, 10)
    if (day < f.start || day > end) return false
    if (categories && !categories.has(e.category)) return false
    if (f.status && e.status !== f.status) return false
    if (f.comunaCode && e.comunaCode !== f.comunaCode) return false
    if (f.regionCode && COMUNA_BY_CODE[e.comunaCode]?.regionCode !== f.regionCode) return false
    if (f.bounds && !inBounds(e, f.bounds)) return false
    return true
  })
}

export interface EventSummary {
  total: number
  value: number
  comunas: number
  regions: number
  validated: number
  pending: number
  rejected: number
  incidents: number
  validationRate: number
  dailyAverage: number
}

export function summarizeEvents(events: GeoEvent[], range: DateRange): EventSummary {
  const comunas = new Set<string>()
  const regions = new Set<string>()
  let value = 0, validated = 0, pending = 0, rejected = 0, incidents = 0
  for (const e of events) {
    value += e.value
    comunas.add(e.comunaCode)
    const region = COMUNA_BY_CODE[e.comunaCode]?.region
    if (region) regions.add(region)
    if (e.status === "validado") validated++
    else if (e.status === "pendiente") pending++
    else rejected++
    if (e.category === "incidencia") incidents++
  }
  const decided = validated + rejected
  return {
    total: events.length,
    value,
    comunas: comunas.size,
    regions: regions.size,
    validated,
    pending,
    rejected,
    incidents,
    validationRate: decided ? validated / decided : 0,
    dailyAverage: events.length / Math.max(1, daysBetween(range.start, range.end)),
  }
}

export interface DailyPoint {
  date: string
  label: string
  eventos: number
  anterior: number
}

/** Eventos por día del rango, alineados con el período anterior de igual duración. */
export function dailySeries(all: GeoEvent[], current: GeoEvent[], filter: EventFilter): DailyPoint[] {
  const prev = previousRange(filter)
  const previous = filterEvents(all, { ...filter, ...prev, until: undefined })
  const days = daysBetween(filter.start, filter.end)
  const count = (events: GeoEvent[], start: string) => {
    const arr = new Array(days).fill(0)
    for (const e of events) {
      const i = daysBetween(start, e.at.slice(0, 10)) - 1
      if (i >= 0 && i < days) arr[i]++
    }
    return arr
  }
  const a = count(current, filter.start)
  const b = count(previous, prev.start)
  return a.map((n, i) => {
    const date = addDays(filter.start, i)
    return { date, label: formatDay(date), eventos: n, anterior: b[i] }
  })
}

export function byHour(events: GeoEvent[]) {
  const counts = new Array(24).fill(0)
  for (const e of events) counts[Number(e.at.slice(11, 13))]++
  return counts.map((eventos, h) => ({ hora: `${String(h).padStart(2, "0")}h`, eventos }))
}

export function countBy<K extends string | number>(events: GeoEvent[], keyOf: (e: GeoEvent) => K | undefined) {
  const map = new Map<K, { count: number; value: number }>()
  for (const e of events) {
    const key = keyOf(e)
    if (key === undefined) continue
    const slot = map.get(key) ?? { count: 0, value: 0 }
    slot.count++
    slot.value += e.value
    map.set(key, slot)
  }
  return [...map.entries()].map(([key, v]) => ({ key, ...v })).sort((x, y) => y.count - x.count)
}

export interface Alert {
  comunaCode: string
  recent: number
  baseline: number
  ratio: number
}

/**
 * Alertas de incidencias: comunas cuya cantidad de incidencias en los últimos
 * 7 días supera en 2× o más su promedio semanal de las 4 semanas previas.
 */
export function incidentAlerts(events: GeoEvent[], today: string, minRecent = 6): Alert[] {
  const recentStart = addDays(today, -6)
  const baseStart = addDays(today, -34)
  const recent = new Map<string, number>()
  const base = new Map<string, number>()
  for (const e of events) {
    if (e.category !== "incidencia") continue
    const day = e.at.slice(0, 10)
    if (day >= recentStart && day <= today) recent.set(e.comunaCode, (recent.get(e.comunaCode) ?? 0) + 1)
    else if (day >= baseStart && day < recentStart) base.set(e.comunaCode, (base.get(e.comunaCode) ?? 0) + 1)
  }
  const alerts: Alert[] = []
  for (const [code, n] of recent) {
    const baseline = (base.get(code) ?? 0) / 4
    const ratio = n / Math.max(baseline, 0.5)
    if (n >= minRecent && ratio >= 2) alerts.push({ comunaCode: code, recent: n, baseline, ratio })
  }
  return alerts.sort((a, b) => b.ratio - a.ratio)
}

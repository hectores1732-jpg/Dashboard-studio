// Generación de eventos georreferenciados sintéticos sobre las comunas reales
// de Chile (centroides de la web original). Ningún evento proviene de datos reales.

import { EVENT_SOURCES } from "./constants.ts"
import { addDays, parseISODate } from "./dates.ts"
import { COMUNAS, type Comuna } from "./geo.ts"
import type { EventCategory, EventStatus, GeoEvent } from "./types"

export type Rng = () => number

function weighted<T>(rng: Rng, entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  let roll = rng() * total
  for (const [value, weight] of entries) {
    roll -= weight
    if (roll <= 0) return value
  }
  return entries[entries.length - 1][0]
}

const REGION_WEIGHT: Record<number, number> = {
  13: 2.2, 5: 1.6, 8: 1.5, 9: 1.2, 10: 1.2, 4: 1.3, 7: 1, 6: 1, 2: 1.6, 14: 1, 1: 1.2, 15: 1.2, 3: 0.9, 11: 0.6, 12: 0.8,
}

// Comunas con mayor concentración de actividad (dan forma al mapa de calor).
const HOTSPOTS: Record<string, number> = {
  Santiago: 14, "Puente Alto": 9, "Maipú": 9, "Las Condes": 8, "Providencia": 7, "Ñuñoa": 6, "La Florida": 6,
  "Viña del Mar": 9, "Valparaíso": 8, "Concepción": 9, "Talcahuano": 4, "Chillán": 7, "Temuco": 8,
  "Puerto Montt": 7, "La Serena": 7, "Coquimbo": 5, "Antofagasta": 8, "Iquique": 5, "Arica": 5,
  "Rancagua": 5, "Talca": 5, "Valdivia": 5, "Osorno": 4, "Punta Arenas": 4, "Calama": 4, "Copiapó": 4,
}

/** Comunas donde se concentra un brote de incidencias reciente (alimenta las alertas). */
export const INCIDENT_FOCUS = ["Puerto Montt", "Calama"]

const COMUNA_WEIGHTS = COMUNAS.map((c) => [c, (REGION_WEIGHT[c.regionCode] ?? 1) * (HOTSPOTS[c.name] ?? 1)] as const)

const CATEGORY_WEIGHTS: (readonly [EventCategory, number])[] = [
  ["registro", 30], ["entrega", 24], ["visita", 14], ["validacion", 14], ["reserva", 12], ["incidencia", 6],
]

const HOUR_WEIGHTS: (readonly [number, number])[] = Array.from({ length: 24 }, (_, h) => [
  h,
  h < 7 ? 0.15 : h < 9 ? 1 : h < 13 ? 2.6 : h < 15 ? 1.6 : h < 19 ? 2.3 : h < 22 ? 1 : 0.35,
] as const)

const VALUE_RANGE: Record<EventCategory, [number, number]> = {
  registro: [1, 6], entrega: [2, 24], visita: [1, 3], validacion: [1, 8], reserva: [1, 10], incidencia: [1, 2],
}

function jitter(rng: Rng, comuna: Comuna): { lat: number; lng: number } {
  // Más dispersión fuera de las grandes ciudades.
  const spread = (HOTSPOTS[comuna.name] ?? 0) >= 6 ? 0.018 : 0.035
  const angle = rng() * Math.PI * 2
  const radius = spread * Math.sqrt(-2 * Math.log(1 - rng() * 0.98)) * 0.6
  return {
    lat: Math.round((comuna.lat + Math.sin(angle) * radius) * 1e5) / 1e5,
    lng: Math.round((comuna.lng + Math.cos(angle) * radius * 1.25) * 1e5) / 1e5,
  }
}

const pad = (n: number) => String(n).padStart(2, "0")

export function makeEvent(rng: Rng, n: number, at: string, options: { comuna?: Comuna; category?: EventCategory; status?: EventStatus; live?: boolean } = {}): GeoEvent {
  const comuna = options.comuna ?? weighted(rng, COMUNA_WEIGHTS)
  const category = options.category ?? weighted(rng, CATEGORY_WEIGHTS)
  const [min, max] = VALUE_RANGE[category]
  return {
    id: `evt-geo-${n}`,
    code: `EV-${n}`,
    at,
    ...jitter(rng, comuna),
    comunaCode: comuna.code,
    category,
    status: options.status ?? "pendiente",
    source: weighted(rng, EVENT_SOURCES.map((s, i) => [s, [6, 2, 3, 1][i]] as const)),
    value: min + Math.floor(rng() * (max - min + 1)),
    ...(options.live ? { live: true } : {}),
  }
}

/** Historial de `days` días que termina en `anchor`, con crecimiento y estacionalidad semanal. */
export function generateEvents(rng: Rng, anchor: string, days = 120, startCounter = 100_000): { events: GeoEvent[]; counter: number } {
  const events: GeoEvent[] = []
  let n = startCounter
  const focus = COMUNAS.filter((c) => INCIDENT_FOCUS.includes(c.name))
  for (let d = days - 1; d >= 0; d--) {
    const date = addDays(anchor, -d)
    const weekday = parseISODate(date).getDay()
    const growth = 1 + ((days - d) / days) * 0.55
    const weekdayFactor = weekday === 0 ? 0.45 : weekday === 6 ? 0.7 : 1
    const count = Math.round(17 * growth * weekdayFactor * (0.85 + rng() * 0.3))
    for (let i = 0; i < count; i++) {
      const hour = weighted(rng, HOUR_WEIGHTS)
      const at = `${date}T${pad(hour)}:${pad(Math.floor(rng() * 60))}:${pad(Math.floor(rng() * 60))}`
      const status: EventStatus = d <= 1
        ? weighted(rng, [["pendiente", 6], ["validado", 3], ["rechazado", 1]] as const)
        : weighted(rng, [["validado", 87], ["rechazado", 8], ["pendiente", 5]] as const)
      events.push(makeEvent(rng, ++n, at, { status }))
    }
    // Brote de incidencias en los últimos 6 días.
    if (d < 6) {
      for (const comuna of focus) {
        const extra = 3 + Math.floor(rng() * 3)
        for (let i = 0; i < extra; i++) {
          const at = `${date}T${pad(weighted(rng, HOUR_WEIGHTS))}:${pad(Math.floor(rng() * 60))}:00`
          events.push(makeEvent(rng, ++n, at, { comuna, category: "incidencia", status: d <= 1 ? "pendiente" : "validado" }))
        }
      }
    }
  }
  events.sort((a, b) => a.at.localeCompare(b.at))
  return { events, counter: n }
}

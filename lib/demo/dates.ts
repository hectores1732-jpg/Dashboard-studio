// Utilidades de fecha sobre strings locales YYYY-MM-DD. Trabajar con strings
// evita desfases de zona horaria al comparar y agrupar.

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function parseISODate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function today(): string {
  return toISODate(new Date())
}

export function addDays(value: string, days: number): string {
  const date = parseISODate(value)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function addMonths(value: string, months: number): string {
  const date = parseISODate(value)
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  return toISODate(date)
}

/** Días entre dos fechas, ambos extremos incluidos. */
export function daysBetween(start: string, end: string): number {
  const ms = parseISODate(end).getTime() - parseISODate(start).getTime()
  return Math.round(ms / 86_400_000) + 1
}

export function monthKey(value: string): string {
  return value.slice(0, 7)
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toISODate(parseISODate(value)) === value
}

const monthFormatter = new Intl.DateTimeFormat("es-CL", { month: "short", year: "2-digit" })
const dayFormatter = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" })
const longFormatter = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric" })

export function formatMonth(key: string): string {
  return monthFormatter.format(parseISODate(`${key}-01`)).replace(".", "")
}

export function formatDay(value: string): string {
  return dayFormatter.format(parseISODate(value)).replace(".", "")
}

export function formatDate(value: string): string {
  return longFormatter.format(parseISODate(value.slice(0, 10))).replace(".", "")
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso)).replace(".", "")
}

"use client"

import { CalendarRange, MapPin, X } from "lucide-react"
import { RANGE_PRESETS, presetRange, type DateRange, type RangePreset } from "@/lib/demo/analytics"
import { CITIES } from "@/lib/demo/constants"
import type { CityId } from "@/lib/demo/types"
import { describeRange } from "@/lib/reports"

export interface FilterState extends DateRange {
  preset: RangePreset | "custom"
  city: CityId | ""
}

export function defaultFilters(today: string, preset: RangePreset = "30d"): FilterState {
  return { ...presetRange(preset, today), preset, city: "" }
}

interface Props {
  value: FilterState
  onChange: (next: FilterState) => void
  today: string
  showCity?: boolean
}

export default function DashboardFilters({ value, onChange, today, showCity = true }: Props) {
  const defaults = defaultFilters(today)
  const isDefault = value.preset === defaults.preset && value.city === ""

  function setDate(field: "start" | "end", date: string) {
    if (!date) return
    let next = { ...value, [field]: date, preset: "custom" as const }
    // Mantiene un rango coherente si el usuario cruza las fechas.
    if (next.start > next.end) next = field === "start" ? { ...next, end: date } : { ...next, start: date }
    onChange(next)
  }

  return (
    <div className="card flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Período">
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`chip ${value.preset === preset.id ? "chip-active" : ""}`}
            aria-pressed={value.preset === preset.id}
            onClick={() => onChange({ ...value, ...presetRange(preset.id, today), preset: preset.id })}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <CalendarRange size={15} className="text-fg-subtle" aria-hidden />
          <input type="date" className="input h-8 min-w-0 flex-1 text-xs sm:w-[9.5rem] sm:flex-none" value={value.start} max={today} onChange={(e) => setDate("start", e.target.value)} aria-label="Fecha de inicio" />
          <span className="text-fg-subtle">–</span>
          <input type="date" className="input h-8 min-w-0 flex-1 text-xs sm:w-[9.5rem] sm:flex-none" value={value.end} max={today} onChange={(e) => setDate("end", e.target.value)} aria-label="Fecha de término" />
        </div>
        {showCity && (
          <div className="flex items-center gap-1.5">
            <MapPin size={15} className="text-fg-subtle" aria-hidden />
            <select className="input h-8 w-auto min-w-[10rem] text-xs" value={value.city} onChange={(e) => onChange({ ...value, city: e.target.value as CityId | "" })} aria-label="Ciudad">
              <option value="">Todas las ciudades</option>
              {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.country}</option>)}
            </select>
          </div>
        )}
        {!isDefault && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => onChange(defaults)}>
            <X size={14} /> Limpiar
          </button>
        )}
      </div>
    </div>
  )
}

export const describeFilters = (filters: FilterState): string => describeRange(filters)

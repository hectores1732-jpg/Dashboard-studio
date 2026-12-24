"use client"

import {
  Activity, AlertTriangle, BadgeCheck, Boxes, CalendarClock, CheckCheck, Download, FileText, MapPin,
  Pause, Play, Radio, RotateCcw, ScanSearch, Siren, X,
} from "lucide-react"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import MetricCard from "@/components/cards/MetricCard"
import BarChart from "@/components/charts/BarChart"
import ChartCard from "@/components/charts/ChartCard"
import DonutChart from "@/components/charts/DonutChart"
import LineChart from "@/components/charts/LineChart"
import DashboardFilters, { defaultFilters, type FilterState } from "@/components/filters/DashboardFilters"
import RoleGuard from "@/components/layout/RoleGuard"
import type { MapFocus, MapLayers } from "@/components/maps/EventsMap"
import Badge from "@/components/ui/Badge"
import ConfirmDialog from "@/components/ui/ConfirmDialog"
import DataTable, { type Column } from "@/components/ui/DataTable"
import PageHeader from "@/components/ui/PageHeader"
import SearchInput, { matches } from "@/components/ui/SearchInput"
import { delta, previousRange } from "@/lib/demo/analytics"
import { EVENT_CATEGORIES, EVENT_CATEGORY_IDS, EVENT_STATUS } from "@/lib/demo/constants"
import { addDays, daysBetween, formatDate, formatDateTime } from "@/lib/demo/dates"
import {
  byHour, countBy, dailySeries, filterEvents, incidentAlerts, inBounds, summarizeEvents, type Bounds, type EventFilter,
} from "@/lib/demo/eventAnalytics"
import { makeEvent } from "@/lib/demo/events"
import { COMUNAS, COMUNA_BY_CODE, REGIONS, polygonLabel, shortRegion } from "@/lib/demo/geo"
import { useDemo } from "@/lib/demo/store"
import type { EventCategory, EventStatus, GeoEvent } from "@/lib/demo/types"
import { downloadCSV, printReport } from "@/lib/export"
import { formatNumber, formatPercent } from "@/lib/format"
import { describeRange, eventsReport } from "@/lib/reports"

// Leaflet usa window: el mapa se carga solo en el navegador.
const EventsMap = dynamic(() => import("@/components/maps/EventsMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-[520px] w-full rounded-xl sm:h-[640px]" />,
})

const POLYGONS = [...new Set(REGIONS.map((r) => r.polygonCode))].map((code) => ({ code, label: polygonLabel(code) }))
const LIVE_INTERVAL_MS = 2200
const PULSE_MS = 9000

export default function MapPage() {
  return (
    <RoleGuard permission="view.map">
      <EventsDashboard />
    </RoleGuard>
  )
}

function EventsDashboard() {
  const { state, today, can, run, notify } = useDemo()
  const [range, setRange] = useState<FilterState>(() => defaultFilters(today))
  const [regionCode, setRegionCode] = useState<number | null>(null)
  const [comunaCode, setComunaCode] = useState("")
  const [categories, setCategories] = useState<EventCategory[]>([])
  const [status, setStatus] = useState<EventStatus | "">("")
  const [layers, setLayers] = useState<MapLayers>({ heat: true, points: true, regions: false })
  const [useViewport, setUseViewport] = useState(false)
  const [bounds, setBounds] = useState<Bounds | null>(null)
  const [focus, setFocus] = useState<MapFocus>({ kind: "country", key: "init" })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [confirmBulk, setConfirmBulk] = useState(false)

  // ---------- Reproducción temporal ----------
  const totalDays = daysBetween(range.start, range.end)
  const [playIndex, setPlayIndex] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const playDate = playIndex === null ? undefined : addDays(range.start, playIndex)

  useEffect(() => {
    setPlayIndex(null)
    setPlaying(false)
  }, [range.start, range.end])

  useEffect(() => {
    if (!playing) return
    const step = Math.max(1, Math.round(totalDays / 60))
    const id = setInterval(() => {
      setPlayIndex((i) => {
        const next = (i ?? -1) + step
        if (next >= totalDays - 1) {
          setPlaying(false)
          return null
        }
        return next
      })
    }, 280)
    return () => clearInterval(id)
  }, [playing, totalDays])

  // ---------- Modo en vivo ----------
  const [live, setLive] = useState(false)
  const [pulses, setPulses] = useState<{ id: string; until: number }[]>([])
  const [liveCount, setLiveCount] = useState(0)
  const counterRef = useRef(state.counters.geoEvent)
  counterRef.current = state.counters.geoEvent
  const filtersRef = useRef({ regionCode, comunaCode })
  filtersRef.current = { regionCode, comunaCode }

  useEffect(() => {
    if (!live) return
    const id = setInterval(() => {
      const d = new Date()
      const pad = (n: number) => String(n).padStart(2, "0")
      const at = `${today}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
      // Si hay una región o comuna filtrada, los eventos simulados caen ahí para que se vean.
      const { regionCode: rc, comunaCode: cc } = filtersRef.current
      const pool = cc ? [COMUNA_BY_CODE[cc]] : rc ? COMUNAS.filter((c) => c.regionCode === rc) : null
      const amount = Math.random() < 0.35 ? 2 : 1
      const events = Array.from({ length: amount }, (_, i) => makeEvent(Math.random, counterRef.current + i + 1, at, {
        live: true,
        comuna: pool ? pool[Math.floor(Math.random() * pool.length)] : undefined,
      }))
      const result = run({ type: "events.add", events }, { silent: true })
      if (!result.ok) return setLive(false)
      setLiveCount((n) => n + events.length)
      const until = Date.now() + PULSE_MS
      setPulses((p) => [...p.filter((x) => x.until > Date.now()), ...events.map((e) => ({ id: e.id, until }))].slice(-12))
    }, LIVE_INTERVAL_MS)
    return () => clearInterval(id)
  }, [live, run, today])

  useEffect(() => {
    if (pulses.length === 0) return
    const id = setTimeout(() => setPulses((p) => p.filter((x) => x.until > Date.now())), 1000)
    return () => clearTimeout(id)
  }, [pulses])

  function toggleLive() {
    if (!live && range.end < today) {
      setRange(defaultFilters(today, range.preset === "custom" ? "30d" : range.preset))
    }
    if (!live) setLiveCount(0)
    setLive((v) => !v)
    notify(live ? "Modo en vivo detenido" : "Modo en vivo activado: llegan eventos simulados cada pocos segundos", "info")
  }

  // ---------- Datos derivados ----------
  const filter: EventFilter = useMemo(() => ({
    start: range.start, end: range.end, regionCode, comunaCode, categories, status, until: playDate,
  }), [range.start, range.end, regionCode, comunaCode, categories, status, playDate])

  const metricFilter: EventFilter = useMemo(() => ({ ...filter, bounds: useViewport ? bounds : null }), [filter, useViewport, bounds])

  const data = useMemo(() => {
    const mapEvents = filterEvents(state.events, filter)
    const current = useViewport && bounds ? mapEvents.filter((e) => inBounds(e, bounds)) : mapEvents
    const effective = { start: range.start, end: playDate ?? range.end }
    const prevRange = previousRange(effective)
    const previous = filterEvents(state.events, { ...metricFilter, ...prevRange, until: undefined })
    const regionCounts = new Map(countBy(mapEvents, (e) => COMUNA_BY_CODE[e.comunaCode]?.regionCode).map((r) => [r.key, r.count]))
    return {
      mapEvents,
      current,
      summary: summarizeEvents(current, effective),
      previous: summarizeEvents(previous, prevRange),
      daily: dailySeries(state.events, current, { ...metricFilter, until: undefined }).map((p) => playDate && p.date > playDate ? { ...p, eventos: 0 } : p),
      hours: byHour(current),
      categories: countBy(current, (e) => e.category),
      comunas: countBy(current, (e) => e.comunaCode),
      regions: countBy(current, (e) => COMUNA_BY_CODE[e.comunaCode]?.regionCode),
      regionCounts,
    }
  }, [state.events, filter, metricFilter, useViewport, bounds, range.start, range.end, playDate])

  const alerts = useMemo(() => incidentAlerts(state.events, today), [state.events, today])
  const recent = useMemo(() => [...data.mapEvents].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 7), [data.mapEvents])
  const selected = selectedId ? state.events.find((e) => e.id === selectedId) ?? null : null
  const s = data.summary
  const p = data.previous
  const currentEvents = data.current
  const pendingIds = useMemo(() => currentEvents.filter((e) => e.status === "pendiente").map((e) => e.id), [currentEvents])

  // ---------- Interacción ----------
  const selectRegion = useCallback((code: number | null) => {
    setRegionCode(code)
    setComunaCode("")
    setFocus(code ? { kind: "region", code, key: `r-${code}-${Date.now()}` } : { kind: "country", key: `c-${Date.now()}` })
  }, [])

  const selectComuna = useCallback((code: string) => {
    setComunaCode(code)
    const comuna = COMUNA_BY_CODE[code]
    if (comuna) {
      setRegionCode(comuna.regionCode)
      setFocus({ kind: "point", lat: comuna.lat, lng: comuna.lng, zoom: 11, key: `m-${code}-${Date.now()}` })
    } else if (regionCode) {
      setFocus({ kind: "region", code: regionCode, key: `r-${regionCode}-${Date.now()}` })
    }
  }, [regionCode])

  const selectEvent = useCallback((e: GeoEvent, fly = false) => {
    setSelectedId(e.id)
    if (fly) setFocus({ kind: "point", lat: e.lat, lng: e.lng, zoom: 13, key: `e-${e.id}-${Date.now()}` })
  }, [])

  function toggleCategory(c: EventCategory) {
    setCategories((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]))
  }

  function clearFilters() {
    setRange(defaultFilters(today))
    setCategories([])
    setStatus("")
    selectRegion(null)
  }

  const hasFilters = regionCode !== null || comunaCode !== "" || categories.length > 0 || status !== ""
  const scope = [
    describeRange({ start: range.start, end: playDate ?? range.end }),
    comunaCode ? COMUNA_BY_CODE[comunaCode]?.name : regionCode ? polygonLabel(regionCode) : "Todo Chile",
    useViewport ? "área visible" : "",
  ].filter(Boolean).join(" · ")

  function exportCSV() {
    downloadCSV(`eventos_${range.start}_${range.end}`,
      ["Código", "Fecha y hora", "Categoría", "Estado", "Unidades", "Origen", "Comuna", "Región", "Latitud", "Longitud"],
      data.current.map((e) => {
        const c = COMUNA_BY_CODE[e.comunaCode]
        return [e.code, e.at.replace("T", " "), EVENT_CATEGORIES[e.category].label, EVENT_STATUS[e.status].label, e.value, e.source, c?.name, c?.region, e.lat, e.lng]
      }))
    notify(`CSV exportado (${formatNumber(data.current.length)} eventos)`)
  }

  function exportPDF() {
    printReport(eventsReport({
      workspace: state.settings.workspaceName,
      subtitle: scope,
      summary: s,
      byRegion: data.regions.map((r) => ({ label: polygonLabel(r.key), count: r.count, value: r.value })),
      topComunas: data.comunas.slice(0, 15).map((c) => ({ label: COMUNA_BY_CODE[c.key]?.name ?? c.key, region: shortRegion(COMUNA_BY_CODE[c.key]?.region ?? ""), count: c.count })),
      byCategory: data.categories.map((c) => ({ label: EVENT_CATEGORIES[c.key].label, count: c.count })),
      alerts: alerts.map((a) => `${COMUNA_BY_CODE[a.comunaCode]?.name} (${a.recent} incidencias en 7 días)`),
    })).then(
      () => notify("Reporte listo: elige «Guardar como PDF» en el diálogo de impresión", "info"),
      (error: Error) => notify(error.message, "danger"),
    )
  }

  const tableRows = useMemo(() => currentEvents.filter((e) => {
    const c = COMUNA_BY_CODE[e.comunaCode]
    return matches(query, e.code, c?.name, c?.region, EVENT_CATEGORIES[e.category].label)
  }), [currentEvents, query])

  const columns: Column<GeoEvent>[] = [
    { key: "code", header: "Evento", sortValue: (e) => e.code, render: (e) => <span className="font-medium">{e.code}{e.live && <Badge tone="danger">en vivo</Badge>}</span> },
    { key: "at", header: "Fecha y hora", sortValue: (e) => e.at, render: (e) => <span className="whitespace-nowrap">{formatDateTime(e.at)}</span> },
    {
      key: "category", header: "Categoría", sortValue: (e) => e.category,
      render: (e) => <span className="flex items-center gap-2 whitespace-nowrap"><span className="h-2.5 w-2.5 rounded-full" style={{ background: EVENT_CATEGORIES[e.category].color }} />{EVENT_CATEGORIES[e.category].label}</span>,
    },
    { key: "comuna", header: "Comuna", sortValue: (e) => COMUNA_BY_CODE[e.comunaCode]?.name ?? "", render: (e) => COMUNA_BY_CODE[e.comunaCode]?.name },
    { key: "region", header: "Región", hideBelow: "lg", sortValue: (e) => COMUNA_BY_CODE[e.comunaCode]?.region ?? "", render: (e) => <span className="text-fg-muted">{shortRegion(COMUNA_BY_CODE[e.comunaCode]?.region ?? "")}</span> },
    { key: "status", header: "Estado", sortValue: (e) => e.status, render: (e) => <Badge tone={EVENT_STATUS[e.status].tone} dot>{EVENT_STATUS[e.status].label}</Badge> },
    { key: "value", header: "Unidades", align: "right", hideBelow: "sm", sortValue: (e) => e.value, render: (e) => formatNumber(e.value) },
  ]

  const comunaOptions = regionCode ? COMUNAS.filter((c) => c.regionCode === regionCode).sort((a, b) => a.name.localeCompare(b.name, "es")) : []

  return (
    <div className="space-y-6 animate-slide-up">
      <PageHeader
        eyebrow="Geo-inteligencia"
        title="Mapa de eventos"
        description="Eventos georreferenciados en las 345 comunas de Chile: mapa de calor, puntos, coropleta regional, reproducción temporal y modo en vivo."
        actions={
          <>
            <button
              type="button"
              onClick={toggleLive}
              aria-pressed={live}
              className={live ? "btn bg-danger text-white hover:bg-danger/90" : "btn-secondary"}
            >
              {live ? <span className="live-dot text-white" /> : <Radio size={15} />}
              {live ? `En vivo · +${liveCount}` : "Modo en vivo"}
            </button>
            {can("reports.export") && (
              <>
                <button type="button" className="btn-secondary" onClick={exportCSV}><Download size={15} /> CSV</button>
                <button type="button" className="btn-primary" onClick={exportPDF}><FileText size={15} /> PDF</button>
              </>
            )}
          </>
        }
      />

      {/* ---------- Filtros ---------- */}
      <div className="space-y-3">
        <DashboardFilters value={range} onChange={setRange} today={today} showCity={false} />
        <div className="card flex flex-col gap-3 p-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Categorías">
            {EVENT_CATEGORY_IDS.map((c) => {
              const active = categories.includes(c)
              return (
                <button key={c} type="button" aria-pressed={active} onClick={() => toggleCategory(c)} className={`chip ${active ? "chip-active" : ""}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: EVENT_CATEGORIES[c].color }} />
                  {EVENT_CATEGORIES[c].label}
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input h-8 w-auto min-w-[11rem] text-xs" value={regionCode ?? ""} onChange={(e) => selectRegion(e.target.value ? Number(e.target.value) : null)} aria-label="Región">
              <option value="">Todas las regiones</option>
              {POLYGONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
            </select>
            <select className="input h-8 w-auto min-w-[10rem] text-xs" value={comunaCode} disabled={!regionCode} onChange={(e) => selectComuna(e.target.value)} aria-label="Comuna">
              <option value="">{regionCode ? "Todas las comunas" : "Elige una región"}</option>
              {comunaOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
            <select className="input h-8 w-auto text-xs" value={status} onChange={(e) => setStatus(e.target.value as EventStatus | "")} aria-label="Estado">
              <option value="">Todos los estados</option>
              {(Object.keys(EVENT_STATUS) as EventStatus[]).map((k) => <option key={k} value={k}>{EVENT_STATUS[k].label}</option>)}
            </select>
            {hasFilters && <button type="button" className="btn-ghost btn-sm" onClick={clearFilters}><X size={14} /> Limpiar</button>}
          </div>
        </div>
      </div>

      {/* ---------- Mapa + panel lateral ---------- */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="card overflow-hidden p-3">
          <EventsMap
            events={data.mapEvents}
            regionCounts={data.regionCounts}
            layers={layers}
            onToggleLayer={(l) => setLayers((v) => ({ ...v, [l]: !v[l] }))}
            focus={focus}
            selectedRegionCode={regionCode}
            selectedEventId={selectedId}
            pulseIds={pulses.map((x) => x.id)}
            onSelectEvent={(e) => selectEvent(e)}
            onSelectRegion={(code) => selectRegion(regionCode === code ? null : code)}
            onBoundsChange={setBounds}
          />
          {/* Línea de tiempo */}
          <div className="mt-3 flex flex-col gap-3 rounded-lg bg-muted/60 px-3 py-2.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-primary btn-sm w-28"
                onClick={() => { if (!playing && playIndex === null) setPlayIndex(0); setPlaying((v) => !v) }}
                aria-label={playing ? "Pausar reproducción" : "Reproducir evolución temporal"}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pausar" : "Reproducir"}
              </button>
              <button type="button" className="icon-btn h-8 w-8" disabled={playIndex === null} onClick={() => { setPlaying(false); setPlayIndex(null) }} aria-label="Ver período completo">
                <RotateCcw size={14} />
              </button>
            </div>
            <input
              type="range"
              className="timeline min-w-0 flex-1"
              min={0}
              max={Math.max(0, totalDays - 1)}
              value={playIndex ?? totalDays - 1}
              onChange={(e) => { setPlaying(false); const v = Number(e.target.value); setPlayIndex(v >= totalDays - 1 ? null : v) }}
              aria-label="Fecha de corte de la línea de tiempo"
            />
            <p className="shrink-0 text-xs text-fg-muted sm:w-44 sm:text-right">
              {playDate ? <>Hasta <strong className="text-fg">{formatDate(playDate)}</strong></> : "Período completo"} · {formatNumber(data.mapEvents.length)} eventos
            </p>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 px-1 text-xs text-fg-muted">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={useViewport} onChange={(e) => setUseViewport(e.target.checked)} />
            <ScanSearch size={14} /> Calcular las métricas solo con el área visible del mapa (acerca o desplaza el mapa para explorar)
          </label>
        </div>

        <div className="flex flex-col gap-4">
          {selected ? (
            <EventDetail event={selected} onClose={() => setSelectedId(null)} canManage={can("events.manage")} onStatus={(st) => run({ type: "events.setStatus", id: selected.id, status: st })} />
          ) : (
            <section className="card card-pad">
              <div className="flex items-center justify-between">
                <h2 className="card-title">Últimos eventos</h2>
                {live && <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-danger"><span className="live-dot" /> En vivo</span>}
              </div>
              <p className="card-subtitle">Haz clic en un evento o en un punto del mapa</p>
              <ul className="mt-3 space-y-1">
                {recent.length === 0 && <li className="py-6 text-center text-xs text-fg-subtle">Sin eventos con estos filtros.</li>}
                {recent.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => selectEvent(e, true)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-muted ${e.live ? "animate-slide-up" : ""}`}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: EVENT_CATEGORIES[e.category].color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-fg">{EVENT_CATEGORIES[e.category].label} · {COMUNA_BY_CODE[e.comunaCode]?.name}</span>
                        <span className="block text-[11px] text-fg-subtle">{e.code} · {formatDateTime(e.at)}</span>
                      </span>
                      {e.live && <Badge tone="danger">nuevo</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card card-pad">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className={alerts.length ? "text-danger" : "text-fg-subtle"} />
              <h2 className="card-title">Alertas de incidencias</h2>
            </div>
            <p className="card-subtitle">Comunas con 2× o más incidencias que su promedio semanal</p>
            <ul className="mt-3 space-y-2">
              {alerts.length === 0 && <li className="text-xs text-fg-subtle">Sin alertas activas.</li>}
              {alerts.slice(0, 4).map((a) => {
                const c = COMUNA_BY_CODE[a.comunaCode]
                return (
                  <li key={a.comunaCode} className="rounded-lg border border-danger/25 bg-danger/5 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-fg">{c?.name}</p>
                        <p className="text-[11px] text-fg-subtle">{shortRegion(c?.region ?? "")}</p>
                      </div>
                      <Badge tone="danger">×{a.ratio.toFixed(1)}</Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-fg-muted">{a.recent} incidencias en 7 días (promedio {a.baseline.toFixed(1)}/semana)</p>
                    <button type="button" className="btn-ghost btn-sm mt-1.5 -ml-2" onClick={() => { setCategories(["incidencia"]); selectComuna(a.comunaCode); if (range.preset !== "7d" && range.preset !== "30d") setRange(defaultFilters(today, "30d")) }}>
                      <MapPin size={13} /> Ver en el mapa
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          {can("events.manage") && (
            <section className="card card-pad">
              <h2 className="card-title">Validación</h2>
              <p className="card-subtitle">{formatNumber(pendingIds.length)} eventos pendientes en la vista actual</p>
              <button type="button" className="btn-secondary mt-3 w-full" disabled={pendingIds.length === 0} onClick={() => setConfirmBulk(true)}>
                <CheckCheck size={15} /> Validar pendientes
              </button>
            </section>
          )}
        </div>
      </section>

      {/* ---------- KPIs ---------- */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Indicadores">
        <MetricCard title="Eventos" value={formatNumber(s.total)} change={delta(s.total, p.total)} icon={<Activity size={16} />} />
        <MetricCard title="Unidades registradas" value={formatNumber(s.value)} change={delta(s.value, p.value)} icon={<Boxes size={16} />} />
        <MetricCard title="Comunas activas" value={formatNumber(s.comunas)} change={delta(s.comunas, p.comunas)} icon={<MapPin size={16} />} />
        <MetricCard title="Tasa de validación" value={formatPercent(s.validationRate)} change={delta(s.validationRate, p.validationRate)} icon={<BadgeCheck size={16} />} />
        <MetricCard title="Incidencias" value={formatNumber(s.incidents)} change={delta(s.incidents, p.incidents)} invert icon={<Siren size={16} />} />
        <MetricCard title="Promedio diario" value={formatNumber(Math.round(s.dailyAverage))} change={delta(s.dailyAverage, p.dailyAverage)} icon={<CalendarClock size={16} />} />
      </section>

      {/* ---------- Métricas ---------- */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Eventos por día" subtitle={`${scope} · línea punteada: período anterior`}>
          <LineChart data={data.daily} xKey="label" series={[{ key: "eventos", label: "Período actual" }, { key: "anterior", label: "Período anterior", dashed: true }]} valueFormatter={formatNumber} />
        </ChartCard>
        <ChartCard title="Distribución horaria" subtitle="Eventos por hora del día">
          <BarChart data={data.hours} categoryKey="hora" barKey="eventos" barLabel="Eventos" height={280} valueFormatter={formatNumber} />
        </ChartCard>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <ChartCard title="Por categoría" subtitle="Haz clic en la leyenda de filtros para aislar categorías">
          <DonutChart data={data.categories.map((c) => ({ name: EVENT_CATEGORIES[c.key].label, value: c.count }))} centerValue={formatNumber(s.total)} centerLabel="eventos" valueFormatter={formatNumber} />
        </ChartCard>
        <ChartCard title="Comunas con más eventos" subtitle="Haz clic en una barra para enfocar la comuna en el mapa">
          <BarChart
            data={data.comunas.slice(0, 10).map((c) => ({ name: COMUNA_BY_CODE[c.key]?.name ?? c.key, code: c.key, eventos: c.count }))}
            categoryKey="name"
            barKey="eventos"
            barLabel="Eventos"
            horizontal
            height={300}
            valueFormatter={formatNumber}
            selected={comunaCode ? COMUNA_BY_CODE[comunaCode]?.name : null}
            onSelect={(name) => {
              const c = data.comunas.find((x) => COMUNA_BY_CODE[x.key]?.name === name)
              if (c) selectComuna(comunaCode === c.key ? "" : c.key)
            }}
          />
        </ChartCard>
        <ChartCard className="lg:col-span-2 2xl:col-span-1" title="Ranking regional" subtitle="Participación de cada región · clic para filtrar">
          <ul className="space-y-2.5">
            {data.regions.length === 0 && <li className="text-sm text-fg-subtle">Sin datos.</li>}
            {data.regions.map((r) => {
              const share = s.total ? r.count / s.total : 0
              const active = regionCode === r.key
              return (
                <li key={r.key}>
                  <button type="button" onClick={() => selectRegion(active ? null : r.key)} className={`w-full rounded-md px-1.5 py-1 text-left transition hover:bg-muted ${active ? "bg-accent/10" : ""}`}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className={`truncate ${active ? "font-semibold text-accent" : "text-fg"}`}>{polygonLabel(r.key)}</span>
                      <span className="shrink-0 tabular-nums text-fg-muted">{formatNumber(r.count)} · {Math.round(share * 100)} %</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, share * 100)}%` }} />
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        </ChartCard>
      </section>

      {/* ---------- Tabla ---------- */}
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="card-title">Registro de eventos</h2>
            <p className="card-subtitle">{scope} · clic en una fila para ubicarla en el mapa</p>
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Código, comuna o región" className="sm:w-72" />
        </div>
        <DataTable
          label="Eventos georreferenciados"
          rows={tableRows}
          columns={columns}
          rowKey={(e) => e.id}
          initialSort={{ key: "at", dir: "desc" }}
          onRowClick={(e) => { selectEvent(e, true); window.scrollTo({ top: 0, behavior: "smooth" }) }}
          emptyTitle="No hay eventos con estos filtros"
        />
      </section>

      <ConfirmDialog
        open={confirmBulk}
        tone="primary"
        title="Validar eventos pendientes"
        message={<>Se marcarán como validados <strong>{formatNumber(pendingIds.length)}</strong> eventos pendientes de la vista actual ({scope}).</>}
        confirmLabel="Validar"
        onCancel={() => setConfirmBulk(false)}
        onConfirm={() => { run({ type: "events.validateMany", ids: pendingIds }); setConfirmBulk(false) }}
      />
    </div>
  )
}

function EventDetail({ event, onClose, canManage, onStatus }: { event: GeoEvent; onClose: () => void; canManage: boolean; onStatus: (s: EventStatus) => void }) {
  const comuna = COMUNA_BY_CODE[event.comunaCode]
  const rows: [string, React.ReactNode][] = [
    ["Categoría", <span key="c" className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: EVENT_CATEGORIES[event.category].color }} />{EVENT_CATEGORIES[event.category].label}</span>],
    ["Fecha y hora", formatDateTime(event.at)],
    ["Comuna", comuna?.name],
    ["Provincia", comuna?.province],
    ["Región", comuna?.region],
    ["Unidades", formatNumber(event.value)],
    ["Origen", event.source],
    ["Coordenadas", <span key="g" className="font-mono text-xs">{event.lat.toFixed(4)}, {event.lng.toFixed(4)}</span>],
  ]
  return (
    <section className="card card-pad animate-pop-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Evento seleccionado</p>
          <h2 className="mt-1 text-lg font-semibold">{event.code}</h2>
        </div>
        <button type="button" className="icon-btn -mr-2 -mt-1" onClick={onClose} aria-label="Cerrar detalle"><X size={16} /></button>
      </div>
      <div className="mt-2"><Badge tone={EVENT_STATUS[event.status].tone} dot>{EVENT_STATUS[event.status].label}</Badge></div>
      <dl className="mt-4 space-y-2.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-sm">
            <dt className="text-fg-subtle">{label}</dt>
            <dd className="text-right text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      {canManage && event.status === "pendiente" && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary text-danger" onClick={() => onStatus("rechazado")}>Rechazar</button>
          <button type="button" className="btn-primary" onClick={() => onStatus("validado")}>Validar</button>
        </div>
      )}
      {event.status !== "pendiente" && <p className="mt-4 text-[11px] text-fg-subtle">Solo los eventos pendientes pueden validarse o rechazarse.</p>}
    </section>
  )
}

"use client"

import { Crosshair, Flame, Layers, MapPinned, Shapes } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type * as Leaflet from "leaflet"
import { useChartTheme } from "@/components/charts/useChartTheme"
import { EVENT_CATEGORIES, EVENT_STATUS } from "@/lib/demo/constants"
import { formatDateTime } from "@/lib/demo/dates"
import type { Bounds } from "@/lib/demo/eventAnalytics"
import { CHILE_BOUNDS, CORE_BOUNDS, COMUNA_BY_CODE, polygonLabel } from "@/lib/demo/geo"
import type { GeoEvent } from "@/lib/demo/types"
import { escapeHtml } from "@/lib/export"
import { formatNumber } from "@/lib/format"

export interface MapLayers {
  heat: boolean
  points: boolean
  regions: boolean
}

export type MapFocus =
  | { kind: "point"; lat: number; lng: number; zoom: number; key: string }
  | { kind: "region"; code: number; key: string }
  | { kind: "country"; key: string }

interface Props {
  events: GeoEvent[]
  regionCounts: Map<number, number>
  layers: MapLayers
  onToggleLayer: (layer: keyof MapLayers) => void
  focus: MapFocus
  selectedRegionCode: number | null
  selectedEventId: string | null
  pulseIds: string[]
  onSelectEvent: (event: GeoEvent) => void
  onSelectRegion: (code: number) => void
  onBoundsChange: (bounds: Bounds) => void
  /** Alto fijo en px; por defecto 520 en móvil y 640 desde tablet. */
  height?: number
}

type L = typeof Leaflet
type GeoJSONData = GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { code: number; name: string }>

/**
 * Mapa de eventos georreferenciados: mapa de calor, puntos por categoría,
 * coropleta por región y pulsos para eventos en vivo. Evolución del mapa de
 * calor por zonas de la web original.
 */
export default function EventsMap(props: Props) {
  const { events, regionCounts, layers, onToggleLayer, focus, selectedRegionCode, selectedEventId, pulseIds, height } = props
  const theme = useChartTheme()
  const containerRef = useRef<HTMLDivElement>(null)
  const leafletRef = useRef<L | null>(null)
  const mapRef = useRef<Leaflet.Map | null>(null)
  const rendererRef = useRef<Leaflet.Canvas | null>(null)
  const pointsRef = useRef<Leaflet.LayerGroup | null>(null)
  const markerIndex = useRef(new Map<string, Leaflet.CircleMarker>())
  const heatRef = useRef<Leaflet.HeatLayer | null>(null)
  const regionsRef = useRef<Leaflet.GeoJSON | null>(null)
  const pulseRef = useRef<Leaflet.LayerGroup | null>(null)
  const selectedRef = useRef<Leaflet.CircleMarker | null>(null)
  const callbacks = useRef(props)
  callbacks.current = props
  // Versión vigente de cada evento (el estado cambia al validar).
  const latest = useRef(new Map<string, GeoEvent>())
  latest.current = new Map(events.map((e) => [e.id, e]))
  const [ready, setReady] = useState(false)
  const [geo, setGeo] = useState<GeoJSONData | null>(null)
  const [error, setError] = useState<string | null>(null)

  // --- Inicialización ---
  useEffect(() => {
    let cancelled = false
    const index = markerIndex.current
    ;(async () => {
      try {
        const mod = await import("leaflet")
        const Lf = ((mod as unknown as { default?: L }).default ?? mod) as L
        // leaflet.heat se registra sobre el L global.
        ;(window as unknown as { L: L }).L = Lf
        await import("leaflet.heat")
        if (cancelled || !containerRef.current || mapRef.current) return
        leafletRef.current = Lf
        const map = Lf.map(containerRef.current, { zoomControl: false, preferCanvas: true, minZoom: 3, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120 })
        map.fitBounds(CORE_BOUNDS, { padding: [10, 10] })
        Lf.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map)
        Lf.control.zoom({ position: "bottomright" }).addTo(map)
        rendererRef.current = Lf.canvas({ padding: 0.3 })
        pointsRef.current = Lf.layerGroup()
        pulseRef.current = Lf.layerGroup().addTo(map)
        heatRef.current = Lf.heatLayer([], { radius: 18, blur: 16, minOpacity: 0.35, maxZoom: 11, max: 1 })
        map.on("moveend", () => {
          const b = map.getBounds()
          callbacks.current.onBoundsChange([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()])
        })
        mapRef.current = map
        setReady(true)
        const b = map.getBounds()
        callbacks.current.onBoundsChange([b.getSouth(), b.getWest(), b.getNorth(), b.getEast()])
      } catch {
        if (!cancelled) setError("No se pudo cargar el mapa.")
      }
    })()
    fetch("/geo/regiones.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: GeoJSONData) => !cancelled && setGeo(data))
      .catch(() => !cancelled && setError("No se pudieron cargar los límites regionales."))
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      index.clear()
    }
  }, [])

  // --- Puntos (actualización incremental) ---
  useEffect(() => {
    const Lf = leafletRef.current
    const group = pointsRef.current
    const map = mapRef.current
    if (!ready || !Lf || !group || !map) return
    const index = markerIndex.current
    const wanted = new Set(events.map((e) => e.id))
    for (const [id, marker] of index) {
      if (!wanted.has(id)) {
        group.removeLayer(marker)
        index.delete(id)
      }
    }
    for (const e of events) {
      const existing = index.get(e.id)
      const color = EVENT_CATEGORIES[e.category].color
      if (existing) {
        // El estado puede cambiar (validación): se refleja en el borde.
        existing.setStyle({ color: e.status === "pendiente" ? "#ffffff" : color })
        continue
      }
      const marker = Lf.circleMarker([e.lat, e.lng], {
        renderer: rendererRef.current ?? undefined,
        radius: e.category === "incidencia" ? 5 : 4,
        color: e.status === "pendiente" ? "#ffffff" : color,
        weight: 1,
        fillColor: color,
        fillOpacity: 0.85,
      })
      marker.on("click", () => callbacks.current.onSelectEvent(latest.current.get(e.id) ?? e))
      marker.bindTooltip(() => tooltipHtml(latest.current.get(e.id) ?? e), { direction: "top", offset: [0, -4] })
      group.addLayer(marker)
      index.set(e.id, marker)
    }
    if (layers.points && !map.hasLayer(group)) group.addTo(map)
    if (!layers.points && map.hasLayer(group)) map.removeLayer(group)
  }, [events, layers.points, ready])

  // --- Mapa de calor ---
  useEffect(() => {
    const heat = heatRef.current
    const map = mapRef.current
    if (!ready || !heat || !map) return
    if (!layers.heat) {
      if (map.hasLayer(heat)) map.removeLayer(heat)
      return
    }
    heat.setOptions({
      gradient: { 0.25: "#3b82f6", 0.5: "#06b6d4", 0.7: "#facc15", 0.85: "#f97316", 1: "#ef4444" },
      // La intensidad se ajusta al volumen para que el mapa no se sature ni se apague.
      max: Math.max(1, Math.min(6, events.length / 900)),
    })
    heat.setLatLngs(events.map((e) => [e.lat, e.lng, e.category === "incidencia" ? 1 : 0.6] as Leaflet.HeatLatLngTuple))
    if (!map.hasLayer(heat)) heat.addTo(map)
  }, [events, layers.heat, ready])

  // --- Coropleta por región ---
  useEffect(() => {
    const Lf = leafletRef.current
    const map = mapRef.current
    if (!ready || !Lf || !map || !geo) return
    const max = Math.max(1, ...regionCounts.values())
    const style = (feature?: GeoJSON.Feature<GeoJSON.Geometry, { code: number }>): Leaflet.PathOptions => {
      const code = feature?.properties.code ?? 0
      const ratio = (regionCounts.get(code) ?? 0) / max
      const selected = selectedRegionCode === code
      return {
        color: selected ? theme.accent : theme.axis,
        weight: selected ? 2.5 : 1,
        fillColor: theme.accent,
        fillOpacity: selectedRegionCode && !selected ? 0.05 : 0.1 + Math.sqrt(ratio) * 0.5,
      }
    }
    if (!regionsRef.current) {
      regionsRef.current = Lf.geoJSON(geo, {
        style: style as Leaflet.StyleFunction,
        onEachFeature: (feature, layer) => {
          const code = (feature.properties as { code: number }).code
          layer.on("click", () => callbacks.current.onSelectRegion(code))
          layer.bindTooltip(() => `<strong>${escapeHtml(polygonLabel(code))}</strong><br/>${escapeHtml(formatNumber(callbacks.current.regionCounts.get(code) ?? 0))} eventos`, { sticky: true })
        },
      })
    } else {
      regionsRef.current.setStyle(style as Leaflet.StyleFunction)
    }
    const layer = regionsRef.current
    if (layers.regions && !map.hasLayer(layer)) {
      layer.addTo(map)
      layer.bringToBack()
    }
    if (!layers.regions && map.hasLayer(layer)) map.removeLayer(layer)
  }, [geo, regionCounts, selectedRegionCode, layers.regions, ready, theme.accent, theme.axis])

  // --- Enfoque (comuna, región o país) ---
  useEffect(() => {
    const map = mapRef.current
    const Lf = leafletRef.current
    if (!ready || !map || !Lf) return
    if (focus.kind === "point") map.flyTo([focus.lat, focus.lng], focus.zoom, { duration: 0.9 })
    else if (focus.kind === "country") map.flyToBounds(CORE_BOUNDS, { duration: 0.9, padding: [10, 10] })
    else if (geo) {
      const feature = geo.features.find((f) => f.properties.code === focus.code)
      if (feature) map.flyToBounds(Lf.geoJSON(feature).getBounds(), { duration: 0.9, padding: [20, 20] })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus.key, ready, geo])

  // --- Evento seleccionado ---
  useEffect(() => {
    const Lf = leafletRef.current
    const map = mapRef.current
    if (!ready || !Lf || !map) return
    selectedRef.current?.remove()
    selectedRef.current = null
    const e = events.find((x) => x.id === selectedEventId)
    if (!e) return
    selectedRef.current = Lf.circleMarker([e.lat, e.lng], { radius: 11, color: theme.accent, weight: 3, fill: false, interactive: false }).addTo(map)
  }, [selectedEventId, events, ready, theme.accent])

  // --- Pulsos de eventos en vivo ---
  useEffect(() => {
    const Lf = leafletRef.current
    const group = pulseRef.current
    if (!ready || !Lf || !group) return
    group.clearLayers()
    const byId = new Map(events.map((e) => [e.id, e]))
    for (const id of pulseIds) {
      const e = byId.get(id)
      if (!e) continue
      const icon = Lf.divIcon({
        className: "",
        html: `<span class="map-pulse" style="--pulse:${EVENT_CATEGORIES[e.category].color}"></span>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      })
      Lf.marker([e.lat, e.lng], { icon, interactive: false, keyboard: false }).addTo(group)
    }
  }, [pulseIds, events, ready])

  const toggles: { id: keyof MapLayers; label: string; icon: React.ReactNode }[] = [
    { id: "heat", label: "Calor", icon: <Flame size={14} /> },
    { id: "points", label: "Puntos", icon: <MapPinned size={14} /> },
    { id: "regions", label: "Regiones", icon: <Shapes size={14} /> },
  ]

  return (
    <div className="relative h-[520px] overflow-hidden rounded-xl border border-line bg-muted sm:h-[640px]" style={height ? { height } : undefined}>
      <div ref={containerRef} className="absolute inset-0" role="region" aria-label="Mapa de eventos georreferenciados" />

      <div className="absolute left-3 top-3 z-[500] flex flex-col gap-2">
        <div className="flex gap-1 rounded-xl border border-line bg-surface/90 p-1 shadow-pop backdrop-blur" role="group" aria-label="Capas del mapa">
          <span className="hidden items-center px-2 text-fg-subtle sm:flex"><Layers size={14} /></span>
          {toggles.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={layers[t.id]}
              onClick={() => onToggleLayer(t.id)}
              aria-label={`Capa ${t.label}`}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${layers[t.id] ? "bg-accent text-accent-fg" : "text-fg-muted hover:bg-muted"}`}
            >
              {t.icon} <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => mapRef.current?.flyToBounds(CHILE_BOUNDS, { duration: 0.8, padding: [10, 10] })}
        className="absolute right-3 top-3 z-[500] flex items-center gap-1.5 rounded-lg border border-line bg-surface/90 px-2.5 py-1.5 text-xs font-medium text-fg-muted shadow-pop backdrop-blur hover:text-fg"
      >
        <Crosshair size={14} /> Vista país
      </button>

      <div className="absolute bottom-3 left-3 z-[500] max-w-[calc(100%-5rem)] rounded-xl border border-line bg-surface/90 px-3 py-2 shadow-pop backdrop-blur">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {Object.entries(EVENT_CATEGORIES).map(([id, c]) => (
            <span key={id} className="flex items-center gap-1.5 text-[11px] text-fg-muted">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
              {c.label}
            </span>
          ))}
        </div>
        <p className="mt-1 text-[10px] text-fg-subtle">Borde blanco: pendiente de validación</p>
      </div>

      {!ready && !error && (
        <div className="absolute inset-0 z-[600] flex flex-col items-center justify-center gap-3 bg-muted">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-fg-subtle">Cargando cartografía</p>
        </div>
      )}
      {error && (
        <div className="absolute inset-x-3 top-16 z-[600] rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</div>
      )}
    </div>
  )
}

function tooltipHtml(e: GeoEvent): string {
  const comuna = COMUNA_BY_CODE[e.comunaCode]
  return `<strong>${escapeHtml(e.code)}</strong> · ${escapeHtml(EVENT_CATEGORIES[e.category].label)}<br/>`
    + `${escapeHtml(comuna?.name ?? "")} · ${escapeHtml(formatDateTime(e.at))}<br/>`
    + `${escapeHtml(EVENT_STATUS[e.status].label)} · ${escapeHtml(e.value)} u.`
}

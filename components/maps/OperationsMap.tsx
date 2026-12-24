"use client"

import { useEffect, useRef, useState } from "react"
import type { CircleMarker, LayerGroup, Map as LeafletMap } from "leaflet"
import { CITY_BY_ID } from "@/lib/demo/constants"
import type { CityId } from "@/lib/demo/types"
import { escapeHtml } from "@/lib/export"
import { formatCurrency, formatNumber } from "@/lib/format"
import { useChartTheme } from "@/components/charts/useChartTheme"

export interface CityPoint {
  city: CityId
  revenue: number
  operations: number
}

interface Props {
  points: CityPoint[]
  selected: CityId | ""
  onSelect: (city: CityId | "") => void
  height?: number
}

/**
 * Mapa de ubicaciones georreferenciadas (Leaflet + OpenStreetMap). El tamaño
 * del círculo es proporcional a los ingresos; al hacer clic se filtra el dashboard.
 */
export default function OperationsMap({ points, selected, onSelect, height = 360 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const layerRef = useRef<LayerGroup | null>(null)
  const leafletRef = useRef<typeof import("leaflet") | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const { accent } = useChartTheme()

  useEffect(() => {
    let cancelled = false
    import("leaflet")
      .then((mod) => {
        if (cancelled || !containerRef.current || mapRef.current) return
        const L = (mod as unknown as { default?: typeof import("leaflet") }).default ?? mod
        leafletRef.current = L
        const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false })
          .setView([-24, -60], 3)
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map)
        L.control.zoom({ position: "bottomright" }).addTo(map)
        layerRef.current = L.layerGroup().addTo(map)
        mapRef.current = map
        setReady(true)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      mapRef.current?.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const L = leafletRef.current
    const layer = layerRef.current
    const map = mapRef.current
    if (!ready || !L || !layer || !map) return
    layer.clearLayers()
    const max = Math.max(1, ...points.map((p) => p.revenue))
    const markers: CircleMarker[] = []
    for (const point of points) {
      const city = CITY_BY_ID[point.city]
      const isSelected = selected === point.city
      const marker = L.circleMarker([city.lat, city.lng], {
        radius: 7 + Math.sqrt(point.revenue / max) * 22,
        color: accent,
        weight: isSelected ? 3 : 1.5,
        fillColor: accent,
        fillOpacity: selected && !isSelected ? 0.15 : 0.45,
      })
        .bindTooltip(
          `<strong>${escapeHtml(city.name)}</strong> · ${escapeHtml(city.country)}<br/>${escapeHtml(formatCurrency(point.revenue))} · ${escapeHtml(formatNumber(point.operations))} operaciones`,
          { direction: "top", offset: [0, -6] },
        )
        .on("click", () => onSelectRef.current(isSelected ? "" : point.city))
      marker.addTo(layer)
      markers.push(marker)
    }
    if (selected) {
      const city = CITY_BY_ID[selected]
      map.flyTo([city.lat, city.lng], 7, { duration: 0.8 })
    } else if (markers.length) {
      map.fitBounds(L.featureGroup(markers).getBounds().pad(0.25), { animate: true, maxZoom: 5 })
    }
  }, [points, selected, ready, accent])

  return (
    <div className="relative overflow-hidden rounded-lg border border-line" style={{ height }}>
      <div ref={containerRef} className="absolute inset-0" aria-label="Mapa de operaciones por ciudad" role="region" />
      {!ready && !failed && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-muted">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-muted text-xs text-fg-subtle">
          No se pudo cargar el mapa.
        </div>
      )}
    </div>
  )
}

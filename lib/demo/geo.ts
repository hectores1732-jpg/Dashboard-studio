import { COMUNAS, type Comuna } from "../../data/comunas.ts"

export type { Comuna }
export { COMUNAS }

export const COMUNA_BY_CODE: Record<string, Comuna> = Object.fromEntries(COMUNAS.map((c) => [c.code, c]))

/** Regiones de la división actual (16), con su código de polígono. */
export const REGIONS = [...new Map(COMUNAS.map((c) => [c.region, c.regionCode])).entries()]
  .map(([name, polygonCode]) => ({ name, short: shortRegion(name), polygonCode }))
  .sort((a, b) => a.polygonCode - b.polygonCode || a.name.localeCompare(b.name, "es"))

export function shortRegion(name: string): string {
  return name
    .replace(/^Región (de la |de los |de |del )?/i, "")
    .replace(" del Gral. Ibañez del Campo", "")
    .replace(" y Antártica Chilena", "")
    .replace("Libertador Bernardo ", "")
    .replace(" de Santiago", "")
}

/** Nombre del polígono: el archivo de origen agrupa Biobío y Ñuble (código 8). */
export function polygonLabel(code: number): string {
  const names = REGIONS.filter((r) => r.polygonCode === code).map((r) => r.short)
  return names.join(" y ")
}

export const CHILE_BOUNDS: [[number, number], [number, number]] = [[-55.9, -75.8], [-17.4, -66.4]]
/** Chile continental de Arica a Chiloé: concentra casi toda la actividad. */
export const CORE_BOUNDS: [[number, number], [number, number]] = [[-43.2, -74.6], [-17.6, -68.2]]

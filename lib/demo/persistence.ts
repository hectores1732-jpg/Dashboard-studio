// Persistencia local de la demo. localStorage puede no existir o lanzar
// excepciones (modo privado, almacenamiento bloqueado): todo va en try/catch y
// la app funciona igual en memoria.

import { SCHEMA_VERSION, SESSION_KEY, STORAGE_KEY } from "./constants.ts"
import type { DemoState } from "./types"

export type LoadResult =
  | { status: "ok"; state: DemoState }
  | { status: "empty" }
  | { status: "invalid" }
  | { status: "outdated" }

export function isDemoState(value: unknown): value is DemoState {
  if (!value || typeof value !== "object") return false
  const v = value as Partial<DemoState>
  return v.schemaVersion === SCHEMA_VERSION
    && typeof v.seededAt === "string"
    && Array.isArray(v.events)
    && Array.isArray(v.customers)
    && Array.isArray(v.services)
    && Array.isArray(v.operations)
    && Array.isArray(v.requests)
    && Array.isArray(v.users)
    && Array.isArray(v.activity)
    && Array.isArray(v.notifications)
    && !!v.rolePermissions && typeof v.rolePermissions === "object"
    && !!v.settings && typeof v.settings === "object"
    && !!v.counters && typeof v.counters === "object"
}

export function loadState(): LoadResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { status: "empty" }
    const parsed: unknown = JSON.parse(raw)
    if (isDemoState(parsed)) return { status: "ok", state: parsed }
    // Versión anterior del esquema: se regenera sin alarmar al usuario.
    const version = (parsed as { schemaVersion?: unknown } | null)?.schemaVersion
    return typeof version === "number" && version < SCHEMA_VERSION ? { status: "outdated" } : { status: "invalid" }
  } catch {
    return { status: "invalid" }
  }
}

export function saveState(state: DemoState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function clearState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Sin almacenamiento disponible: nada que limpiar.
  }
}

export function loadSession(): string | null {
  try {
    return window.localStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}

export function saveSession(userId: string | null): void {
  try {
    if (userId) window.localStorage.setItem(SESSION_KEY, userId)
    else window.localStorage.removeItem(SESSION_KEY)
  } catch {
    // La sesión vive solo en memoria.
  }
}

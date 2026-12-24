import type {
  AccentId, Category, Channel, City, CityId, EventCategory, EventSource, EventStatus, OperationStatus,
  PermissionId, Priority, RequestStatus, RoleId, RolePermissions, Segment,
} from "./types"

export const CITIES: City[] = [
  { id: "scl", name: "Santiago", country: "Chile", lat: -33.4489, lng: -70.6693 },
  { id: "vap", name: "Valparaíso", country: "Chile", lat: -33.0472, lng: -71.6127 },
  { id: "ccp", name: "Concepción", country: "Chile", lat: -36.8201, lng: -73.0444 },
  { id: "lsc", name: "La Serena", country: "Chile", lat: -29.9027, lng: -71.2519 },
  { id: "pmc", name: "Puerto Montt", country: "Chile", lat: -41.4693, lng: -72.9424 },
  { id: "ant", name: "Antofagasta", country: "Chile", lat: -23.6509, lng: -70.3975 },
  { id: "sao", name: "São Paulo", country: "Brasil", lat: -23.5505, lng: -46.6333 },
  { id: "rio", name: "Río de Janeiro", country: "Brasil", lat: -22.9068, lng: -43.1729 },
  { id: "flp", name: "Florianópolis", country: "Brasil", lat: -27.5954, lng: -48.548 },
  { id: "bhz", name: "Belo Horizonte", country: "Brasil", lat: -19.9167, lng: -43.9345 },
  { id: "lim", name: "Lima", country: "Perú", lat: -12.0464, lng: -77.0428 },
  { id: "bog", name: "Bogotá", country: "Colombia", lat: 4.711, lng: -74.0721 },
]

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c])) as Record<CityId, City>

export const CATEGORIES: Category[] = ["Consultoría", "Software", "Soporte", "Capacitación", "Infraestructura"]
export const CHANNELS: Channel[] = ["Web", "App móvil", "Ejecutivo", "Partner"]
export const SEGMENTS: Segment[] = ["Corporativo", "Pyme", "Persona"]

export const OPERATION_STATUS: Record<OperationStatus, { label: string; tone: Tone }> = {
  pendiente: { label: "Pendiente", tone: "warning" },
  completada: { label: "Completada", tone: "success" },
  cancelada: { label: "Cancelada", tone: "danger" },
}

export const REQUEST_STATUS: Record<RequestStatus, { label: string; tone: Tone }> = {
  abierta: { label: "Abierta", tone: "info" },
  en_proceso: { label: "En proceso", tone: "warning" },
  resuelta: { label: "Resuelta", tone: "success" },
}

export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  baja: { label: "Baja", tone: "neutral" },
  media: { label: "Media", tone: "info" },
  alta: { label: "Alta", tone: "danger" },
}

export const EVENT_CATEGORIES: Record<EventCategory, { label: string; color: string }> = {
  registro: { label: "Registro", color: "#3b82f6" },
  entrega: { label: "Entrega", color: "#10b981" },
  visita: { label: "Visita técnica", color: "#f59e0b" },
  validacion: { label: "Validación", color: "#8b5cf6" },
  reserva: { label: "Reserva", color: "#06b6d4" },
  incidencia: { label: "Incidencia", color: "#ef4444" },
}
export const EVENT_CATEGORY_IDS = Object.keys(EVENT_CATEGORIES) as EventCategory[]

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: Tone }> = {
  validado: { label: "Validado", tone: "success" },
  pendiente: { label: "Pendiente", tone: "warning" },
  rechazado: { label: "Rechazado", tone: "danger" },
}

export const EVENT_SOURCES: EventSource[] = ["App móvil", "Panel web", "Punto físico", "API"]

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent"

export const ROLES: Record<RoleId, { label: string; description: string; home: string }> = {
  admin: {
    label: "Administrador",
    description: "Mapa de eventos completo, validación, usuarios, permisos y reportes.",
    home: "/dashboard/mapa",
  },
  gerencia: {
    label: "Gerencia",
    description: "Mapa de eventos, métricas territoriales e indicadores ejecutivos.",
    home: "/dashboard/mapa",
  },
  comercial: {
    label: "Operaciones",
    description: "Mapa de eventos en vivo, validación de eventos y operaciones.",
    home: "/dashboard/mapa",
  },
  cliente: {
    label: "Cliente",
    description: "Portal personal: historial, estadísticas y solicitudes propias.",
    home: "/dashboard/clientes",
  },
}

export const ROLE_IDS = Object.keys(ROLES) as RoleId[]

export const PERMISSIONS: { id: PermissionId; label: string; group: string }[] = [
  { id: "view.map", label: "Ver mapa de eventos", group: "Acceso" },
  { id: "view.executive", label: "Ver dashboard ejecutivo", group: "Acceso" },
  { id: "view.commercial", label: "Ver dashboard comercial", group: "Acceso" },
  { id: "view.clients", label: "Ver dashboard de clientes", group: "Acceso" },
  { id: "view.admin", label: "Ver panel de administración", group: "Acceso" },
  { id: "events.manage", label: "Validar y simular eventos", group: "Gestión" },
  { id: "customers.edit", label: "Editar fichas de clientes", group: "Gestión" },
  { id: "catalog.manage", label: "Gestionar catálogo", group: "Gestión" },
  { id: "operations.manage", label: "Gestionar operaciones", group: "Gestión" },
  { id: "requests.manage", label: "Gestionar solicitudes", group: "Gestión" },
  { id: "reports.export", label: "Exportar reportes", group: "Gestión" },
  { id: "users.manage", label: "Gestionar usuarios", group: "Sistema" },
  { id: "roles.manage", label: "Editar roles y permisos", group: "Sistema" },
  { id: "settings.manage", label: "Configuración visual", group: "Sistema" },
]

export const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.id)

/** Permisos que el rol administrador no puede perder (evita bloquear la demo). */
export const LOCKED_ADMIN_PERMISSIONS: PermissionId[] = ["view.admin", "roles.manage", "users.manage"]

export const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  admin: [...ALL_PERMISSIONS],
  gerencia: ["view.map", "view.executive", "view.commercial", "view.clients", "reports.export"],
  comercial: ["view.map", "events.manage", "view.commercial", "view.clients", "catalog.manage", "operations.manage", "requests.manage", "reports.export"],
  cliente: ["view.clients"],
}

export const ACCENTS: Record<AccentId, { label: string; swatch: string }> = {
  indigo: { label: "Índigo", swatch: "#6366f1" },
  blue: { label: "Azul", swatch: "#2563eb" },
  teal: { label: "Turquesa", swatch: "#0d9488" },
  rose: { label: "Rosa", swatch: "#e11d48" },
  amber: { label: "Ámbar", swatch: "#d97706" },
}

export const STORAGE_KEY = "dashboard-studio.state.v2"
export const SESSION_KEY = "dashboard-studio.session.v1"
export const SCHEMA_VERSION = 3
/** Fecha de referencia de la demo: los datos cubren el año 2024 completo. */
export const DATA_ANCHOR = "2024-12-31"

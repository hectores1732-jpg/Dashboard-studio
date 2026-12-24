// Modelo de datos de la demo. Todo es sintético: no existe ninguna conexión
// con bases de datos ni servicios externos.

export type RoleId = "admin" | "gerencia" | "comercial" | "cliente"

export type PermissionId =
  | "view.map"
  | "events.manage"
  | "view.executive"
  | "view.clients"
  | "view.commercial"
  | "view.admin"
  | "customers.edit"
  | "catalog.manage"
  | "operations.manage"
  | "requests.manage"
  | "reports.export"
  | "users.manage"
  | "roles.manage"
  | "settings.manage"

export type RolePermissions = Record<RoleId, PermissionId[]>

export interface TeamUser {
  id: string
  name: string
  email: string
  role: RoleId
  active: boolean
  createdAt: string
  lastAccess: string | null
  /** Solo para el rol cliente: ficha de cliente asociada. */
  customerId?: string
}

export type CityId =
  | "scl" | "vap" | "ccp" | "lsc" | "pmc" | "ant"
  | "sao" | "rio" | "flp" | "bhz"
  | "lim" | "bog"

export interface City {
  id: CityId
  name: string
  country: string
  lat: number
  lng: number
}

export type Segment = "Corporativo" | "Pyme" | "Persona"
export type CustomerStatus = "activo" | "inactivo"

export interface Customer {
  id: string
  name: string
  email: string
  phone: string
  company: string
  city: CityId
  segment: Segment
  status: CustomerStatus
  createdAt: string
}

export type Category = "Consultoría" | "Software" | "Soporte" | "Capacitación" | "Infraestructura"

export interface Service {
  id: string
  sku: string
  name: string
  category: Category
  price: number
  active: boolean
  description: string
  createdAt: string
}

export type OperationStatus = "pendiente" | "completada" | "cancelada"
export type Channel = "Web" | "App móvil" | "Ejecutivo" | "Partner"

export interface Operation {
  id: string
  code: string
  customerId: string
  serviceId: string
  quantity: number
  unitPrice: number
  amount: number
  status: OperationStatus
  channel: Channel
  /** Fecha local YYYY-MM-DD */
  date: string
  city: CityId
}

export type RequestStatus = "abierta" | "en_proceso" | "resuelta"
export type Priority = "baja" | "media" | "alta"

export interface CustomerRequest {
  id: string
  code: string
  customerId: string
  subject: string
  description: string
  priority: Priority
  status: RequestStatus
  createdAt: string
  updatedAt: string
}

// Evento georreferenciado: equivalente neutral del registro con ubicación
// (lat/lng, comuna, región, fecha, cantidad, tipo) de la web original.
export type EventCategory = "registro" | "entrega" | "visita" | "validacion" | "reserva" | "incidencia"
export type EventStatus = "validado" | "pendiente" | "rechazado"
export type EventSource = "App móvil" | "Panel web" | "Punto físico" | "API"

export interface GeoEvent {
  id: string
  code: string
  /** Fecha-hora local ISO sin zona: 2026-10-29T13:45:00 */
  at: string
  lat: number
  lng: number
  comunaCode: string
  category: EventCategory
  status: EventStatus
  source: EventSource
  /** Unidades asociadas al evento. */
  value: number
  /** Evento generado por el modo «en vivo». */
  live?: boolean
}

export type ActivityType = "evento" | "catalogo" | "operacion" | "cliente" | "solicitud" | "usuario" | "permisos" | "sistema"

export interface ActivityEntry {
  id: string
  at: string
  actor: string
  type: ActivityType
  message: string
}

export interface Notification {
  id: string
  at: string
  title: string
  tone: "success" | "info" | "warning" | "danger"
  read: boolean
}

export type ThemeMode = "light" | "dark" | "system"
export type AccentId = "indigo" | "blue" | "teal" | "rose" | "amber"

export interface Settings {
  theme: ThemeMode
  accent: AccentId
  workspaceName: string
}

export interface DemoState {
  schemaVersion: number
  /** Fecha (YYYY-MM-DD) en que se generaron los datos; ancla los períodos. */
  seededAt: string
  events: GeoEvent[]
  customers: Customer[]
  services: Service[]
  operations: Operation[]
  requests: CustomerRequest[]
  users: TeamUser[]
  rolePermissions: RolePermissions
  activity: ActivityEntry[]
  notifications: Notification[]
  settings: Settings
  counters: { geoEvent: number; operation: number; request: number; service: number; customer: number; user: number; event: number }
}

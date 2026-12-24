// Todas las mutaciones de la demo pasan por applyAction: valida permisos del
// actor, reglas de negocio y formularios, y registra la actividad. El control
// de permisos es del lado del cliente y solo sirve para la demostración; un
// sistema real debe aplicarlo también en el servidor.

import { CITY_BY_ID, EVENT_STATUS, LOCKED_ADMIN_PERMISSIONS, OPERATION_STATUS, PERMISSIONS, REQUEST_STATUS, ROLES, DEFAULT_ROLE_PERMISSIONS } from "./constants.ts"
import {
  hasErrors, validateCustomer, validateOperation, validateRequest, validateService, validateUser,
  type CustomerDraft, type OperationDraft, type RequestDraft, type ServiceDraft, type UserDraft,
} from "./validation.ts"
import { COMUNA_BY_CODE } from "./geo.ts"
import type {
  ActivityType, DemoState, EventStatus, GeoEvent, Notification, OperationStatus, PermissionId,
  RequestStatus, RoleId, Settings, TeamUser,
} from "./types"

export type Action =
  | { type: "events.add"; events: GeoEvent[] }
  | { type: "events.setStatus"; id: string; status: EventStatus }
  | { type: "events.validateMany"; ids: string[] }
  | { type: "service.create"; draft: ServiceDraft }
  | { type: "service.update"; id: string; draft: ServiceDraft }
  | { type: "service.toggle"; id: string }
  | { type: "service.delete"; id: string }
  | { type: "operation.create"; draft: OperationDraft }
  | { type: "operation.setStatus"; id: string; status: OperationStatus }
  | { type: "operation.delete"; id: string }
  | { type: "customer.create"; draft: CustomerDraft }
  | { type: "customer.update"; id: string; draft: CustomerDraft }
  | { type: "request.create"; customerId: string; draft: RequestDraft }
  | { type: "request.setStatus"; id: string; status: RequestStatus }
  | { type: "user.create"; draft: UserDraft }
  | { type: "user.update"; id: string; draft: UserDraft }
  | { type: "user.toggle"; id: string }
  | { type: "user.delete"; id: string }
  | { type: "roles.toggle"; role: RoleId; permission: PermissionId }
  | { type: "roles.reset" }
  | { type: "settings.theme"; theme: Settings["theme"] }
  | { type: "settings.update"; patch: Partial<Omit<Settings, "theme">> }
  | { type: "notifications.readAll" }
  | { type: "notifications.clear" }

export interface ActionContext {
  actor: TeamUser
  /** Fecha-hora local ISO sin zona, p. ej. 2026-10-29T13:45:00 */
  now: string
  /** Fecha máxima permitida para registrar operaciones (hoy). */
  today: string
}

export type ActionResult =
  | { ok: true; state: DemoState; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

export function can(state: DemoState, user: TeamUser | null | undefined, permission: PermissionId): boolean {
  if (!user || !user.active) return false
  return state.rolePermissions[user.role]?.includes(permission) ?? false
}

const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult => ({ ok: false, error, fieldErrors })
const denied = () => fail("Tu perfil no tiene permiso para realizar esta acción.")

function nextId(state: DemoState, key: keyof DemoState["counters"]): [DemoState["counters"], number] {
  const counters = { ...state.counters, [key]: state.counters[key] + 1 }
  return [counters, counters[key]]
}

function log(state: DemoState, ctx: ActionContext, type: ActivityType, message: string, tone: Notification["tone"] = "success"): DemoState {
  const [counters, n] = nextId(state, "event")
  return {
    ...state,
    counters,
    activity: [{ id: `evt-${n}`, at: ctx.now, actor: ctx.actor.name, type, message }, ...state.activity].slice(0, 500),
    notifications: [{ id: `ntf-${n}`, at: ctx.now, title: message, tone, read: false }, ...state.notifications].slice(0, 40),
  }
}

function done(state: DemoState, ctx: ActionContext, type: ActivityType, message: string, tone?: Notification["tone"]): ActionResult {
  return { ok: true, state: log(state, ctx, type, message, tone), message }
}

export function applyAction(state: DemoState, action: Action, ctx: ActionContext): ActionResult {
  const allowed = (permission: PermissionId) => can(state, ctx.actor, permission)

  switch (action.type) {
    // ---------------- Eventos georreferenciados ----------------
    case "events.add": {
      // Modo en vivo: cualquier perfil con acceso al mapa puede observarlo.
      if (!allowed("view.map")) return denied()
      const valid = action.events.filter((e) => COMUNA_BY_CODE[e.comunaCode] && Number.isFinite(e.lat) && Number.isFinite(e.lng))
      if (valid.length === 0) return fail("No hay eventos válidos para agregar.")
      const maxN = Math.max(state.counters.geoEvent, ...valid.map((e) => Number(e.code.replace(/\D/g, "")) || 0))
      // Se limita el historial para no exceder el almacenamiento local.
      const events = [...state.events, ...valid].slice(-10000)
      return { ok: true, state: { ...state, events, counters: { ...state.counters, geoEvent: maxN } } }
    }
    case "events.setStatus": {
      if (!allowed("events.manage")) return denied()
      const current = state.events.find((e) => e.id === action.id)
      if (!current) return fail("El evento ya no existe.")
      if (current.status === action.status) return fail("El evento ya tiene ese estado.")
      if (current.status !== "pendiente") return fail("Solo los eventos pendientes pueden validarse o rechazarse.")
      const events = state.events.map((e) => e.id === action.id ? { ...e, status: action.status } : e)
      const comuna = COMUNA_BY_CODE[current.comunaCode]?.name ?? ""
      return done({ ...state, events }, ctx, "evento", `Marcó ${current.code} (${comuna}) como «${EVENT_STATUS[action.status].label}»`,
        action.status === "rechazado" ? "warning" : "success")
    }
    case "events.validateMany": {
      if (!allowed("events.manage")) return denied()
      const ids = new Set(action.ids)
      let count = 0
      const events = state.events.map((e) => {
        if (!ids.has(e.id) || e.status !== "pendiente") return e
        count++
        return { ...e, status: "validado" as const }
      })
      if (count === 0) return fail("No hay eventos pendientes en la selección.")
      return done({ ...state, events }, ctx, "evento", `Validó ${count} eventos pendientes`)
    }

    // ---------------- Catálogo ----------------
    case "service.create": {
      if (!allowed("catalog.manage")) return denied()
      const errors = validateService(action.draft, state.services)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const [counters, n] = nextId(state, "service")
      const service = {
        ...action.draft,
        name: action.draft.name.trim(),
        sku: action.draft.sku.trim(),
        description: action.draft.description.trim(),
        id: `srv-${String(n).padStart(3, "0")}`,
        createdAt: ctx.today,
      }
      return done({ ...state, counters, services: [service, ...state.services] }, ctx, "catalogo", `Creó el servicio «${service.name}»`)
    }
    case "service.update": {
      if (!allowed("catalog.manage")) return denied()
      const current = state.services.find((s) => s.id === action.id)
      if (!current) return fail("El servicio ya no existe.")
      const errors = validateService(action.draft, state.services, action.id)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const services = state.services.map((s) => s.id === action.id
        ? { ...s, ...action.draft, name: action.draft.name.trim(), sku: action.draft.sku.trim(), description: action.draft.description.trim() }
        : s)
      return done({ ...state, services }, ctx, "catalogo", `Actualizó el servicio «${action.draft.name.trim()}»`)
    }
    case "service.toggle": {
      if (!allowed("catalog.manage")) return denied()
      const current = state.services.find((s) => s.id === action.id)
      if (!current) return fail("El servicio ya no existe.")
      const services = state.services.map((s) => s.id === action.id ? { ...s, active: !s.active } : s)
      return done({ ...state, services }, ctx, "catalogo", `${current.active ? "Pausó" : "Activó"} el servicio «${current.name}»`, "info")
    }
    case "service.delete": {
      if (!allowed("catalog.manage")) return denied()
      const current = state.services.find((s) => s.id === action.id)
      if (!current) return fail("El servicio ya no existe.")
      const used = state.operations.filter((o) => o.serviceId === action.id).length
      if (used > 0) {
        return fail(`No se puede eliminar: tiene ${used} operaciones asociadas. Puedes pausarlo para que no admita nuevas ventas.`)
      }
      return done({ ...state, services: state.services.filter((s) => s.id !== action.id) }, ctx, "catalogo", `Eliminó el servicio «${current.name}»`, "warning")
    }

    // ---------------- Operaciones ----------------
    case "operation.create": {
      if (!allowed("operations.manage")) return denied()
      const errors = validateOperation(action.draft, state.services, state.customers, ctx.today)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const service = state.services.find((s) => s.id === action.draft.serviceId)!
      const customer = state.customers.find((c) => c.id === action.draft.customerId)!
      if (customer.status === "inactivo") return fail("El cliente está inactivo. Reactívalo antes de registrar operaciones.", { customerId: "Cliente inactivo." })
      const [counters, n] = nextId(state, "operation")
      const operation = {
        ...action.draft,
        id: `op-${n}`,
        code: `OP-${n}`,
        unitPrice: service.price,
        amount: service.price * action.draft.quantity,
        city: customer.city,
      }
      return done({ ...state, counters, operations: [...state.operations, operation] }, ctx, "operacion",
        `Registró la operación ${operation.code} de ${customer.name}`)
    }
    case "operation.setStatus": {
      if (!allowed("operations.manage")) return denied()
      const current = state.operations.find((o) => o.id === action.id)
      if (!current) return fail("La operación ya no existe.")
      if (current.status === action.status) return fail("La operación ya tiene ese estado.")
      if (current.status === "cancelada") return fail("Una operación cancelada no puede reabrirse; registra una nueva.")
      const operations = state.operations.map((o) => o.id === action.id ? { ...o, status: action.status } : o)
      return done({ ...state, operations }, ctx, "operacion",
        `Cambió ${current.code} a «${OPERATION_STATUS[action.status].label}»`, action.status === "cancelada" ? "warning" : "success")
    }
    case "operation.delete": {
      if (!allowed("operations.manage")) return denied()
      const current = state.operations.find((o) => o.id === action.id)
      if (!current) return fail("La operación ya no existe.")
      if (current.status === "completada") return fail("Las operaciones completadas no se eliminan: cancélalas o regístralas como ajuste.")
      return done({ ...state, operations: state.operations.filter((o) => o.id !== action.id) }, ctx, "operacion", `Eliminó la operación ${current.code}`, "warning")
    }

    // ---------------- Clientes ----------------
    case "customer.create": {
      if (!allowed("customers.edit")) return denied()
      const errors = validateCustomer(action.draft, state.customers)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const [counters, n] = nextId(state, "customer")
      const customer = { ...trimCustomer(action.draft), id: `cus-${String(n).padStart(3, "0")}`, createdAt: ctx.today }
      return done({ ...state, counters, customers: [customer, ...state.customers] }, ctx, "cliente", `Registró al cliente ${customer.name}`)
    }
    case "customer.update": {
      const isOwn = ctx.actor.role === "cliente" && ctx.actor.customerId === action.id
      if (!allowed("customers.edit") && !isOwn) return denied()
      const current = state.customers.find((c) => c.id === action.id)
      if (!current) return fail("El cliente ya no existe.")
      const draft = isOwn && !allowed("customers.edit")
        // Un cliente solo puede editar sus datos de contacto, no su estado ni segmento.
        ? { ...action.draft, segment: current.segment, status: current.status }
        : action.draft
      const errors = validateCustomer(draft, state.customers, action.id)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const updated = { ...current, ...trimCustomer(draft) }
      const customers = state.customers.map((c) => c.id === action.id ? updated : c)
      // La ciudad de las operaciones históricas no cambia: refleja dónde ocurrieron.
      return done({ ...state, customers }, ctx, "cliente", `Actualizó la ficha de ${updated.name} (${CITY_BY_ID[updated.city].name})`)
    }

    // ---------------- Solicitudes ----------------
    case "request.create": {
      const isOwn = ctx.actor.role === "cliente" && ctx.actor.customerId === action.customerId
      if (!allowed("requests.manage") && !isOwn) return denied()
      const customer = state.customers.find((c) => c.id === action.customerId)
      if (!customer) return fail("El cliente no existe.")
      const errors = validateRequest(action.draft)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const [counters, n] = nextId(state, "request")
      const request = {
        id: `req-${n}`,
        code: `SOL-${n}`,
        customerId: customer.id,
        subject: action.draft.subject.trim(),
        description: action.draft.description.trim(),
        priority: action.draft.priority,
        status: "abierta" as const,
        createdAt: ctx.now,
        updatedAt: ctx.now,
      }
      return done({ ...state, counters, requests: [request, ...state.requests] }, ctx, "solicitud", `Creó la solicitud ${request.code} para ${customer.name}`, "info")
    }
    case "request.setStatus": {
      if (!allowed("requests.manage")) return denied()
      const current = state.requests.find((r) => r.id === action.id)
      if (!current) return fail("La solicitud ya no existe.")
      if (current.status === action.status) return fail("La solicitud ya tiene ese estado.")
      const requests = state.requests.map((r) => r.id === action.id ? { ...r, status: action.status, updatedAt: ctx.now } : r)
      return done({ ...state, requests }, ctx, "solicitud", `Cambió ${current.code} a «${REQUEST_STATUS[action.status].label}»`)
    }

    // ---------------- Usuarios ----------------
    case "user.create": {
      if (!allowed("users.manage")) return denied()
      const errors = validateUser(action.draft, state.users)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      const [counters, n] = nextId(state, "user")
      const user: TeamUser = {
        id: `usr-${String(n).padStart(3, "0")}`,
        name: action.draft.name.trim(),
        email: action.draft.email.trim().toLowerCase(),
        role: action.draft.role,
        active: action.draft.active,
        createdAt: ctx.now,
        lastAccess: null,
      }
      return done({ ...state, counters, users: [...state.users, user] }, ctx, "usuario", `Creó al usuario ${user.name} (${ROLES[user.role].label})`)
    }
    case "user.update": {
      if (!allowed("users.manage")) return denied()
      const current = state.users.find((u) => u.id === action.id)
      if (!current) return fail("El usuario ya no existe.")
      const errors = validateUser(action.draft, state.users, action.id)
      if (hasErrors(errors)) return fail("Revisa los campos marcados.", errors)
      if (current.role === "cliente" && action.draft.role !== "cliente") return fail("Un acceso de cliente no puede cambiar de rol.", { role: "No editable para clientes." })
      if (current.role !== "cliente" && action.draft.role === "cliente") return fail("Los accesos de cliente se crean desde su ficha.", { role: "Selecciona un rol interno." })
      if (current.id === ctx.actor.id && (action.draft.role !== current.role || !action.draft.active)) {
        return fail("No puedes cambiar tu propio rol ni desactivarte.")
      }
      const next = { ...current, name: action.draft.name.trim(), email: action.draft.email.trim().toLowerCase(), role: action.draft.role, active: action.draft.active }
      const users = state.users.map((u) => u.id === action.id ? next : u)
      if (!hasActiveAdmin(users)) return fail("Debe quedar al menos un administrador activo.")
      return done({ ...state, users }, ctx, "usuario", `Actualizó al usuario ${next.name}`)
    }
    case "user.toggle": {
      if (!allowed("users.manage")) return denied()
      const current = state.users.find((u) => u.id === action.id)
      if (!current) return fail("El usuario ya no existe.")
      if (current.id === ctx.actor.id) return fail("No puedes desactivar tu propia cuenta.")
      const users = state.users.map((u) => u.id === action.id ? { ...u, active: !u.active } : u)
      if (!hasActiveAdmin(users)) return fail("Debe quedar al menos un administrador activo.")
      return done({ ...state, users }, ctx, "usuario", `${current.active ? "Desactivó" : "Activó"} al usuario ${current.name}`, "info")
    }
    case "user.delete": {
      if (!allowed("users.manage")) return denied()
      const current = state.users.find((u) => u.id === action.id)
      if (!current) return fail("El usuario ya no existe.")
      if (current.id === ctx.actor.id) return fail("No puedes eliminar tu propia cuenta.")
      if (current.role === "cliente") return fail("Los accesos de cliente se desactivan, no se eliminan.")
      const users = state.users.filter((u) => u.id !== action.id)
      if (!hasActiveAdmin(users)) return fail("Debe quedar al menos un administrador activo.")
      return done({ ...state, users }, ctx, "usuario", `Eliminó al usuario ${current.name}`, "warning")
    }

    // ---------------- Roles y permisos ----------------
    case "roles.toggle": {
      if (!allowed("roles.manage")) return denied()
      if (action.role === "admin" && LOCKED_ADMIN_PERMISSIONS.includes(action.permission)) {
        return fail("Este permiso es obligatorio para el rol Administrador.")
      }
      const current = state.rolePermissions[action.role]
      const enabled = current.includes(action.permission)
      const next = enabled ? current.filter((p) => p !== action.permission) : [...current, action.permission]
      if (!next.some((p) => p.startsWith("view."))) return fail("Cada rol debe conservar acceso al menos a un dashboard.")
      const label = PERMISSIONS.find((p) => p.id === action.permission)?.label ?? action.permission
      return done({ ...state, rolePermissions: { ...state.rolePermissions, [action.role]: next } }, ctx, "permisos",
        `${enabled ? "Quitó" : "Otorgó"} «${label}» al rol ${ROLES[action.role].label}`, "info")
    }
    case "roles.reset": {
      if (!allowed("roles.manage")) return denied()
      return done({ ...state, rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS) }, ctx, "permisos", "Restableció los permisos por defecto", "info")
    }

    // ---------------- Configuración y notificaciones ----------------
    case "settings.theme":
      return { ok: true, state: { ...state, settings: { ...state.settings, theme: action.theme } } }
    case "settings.update": {
      if (!allowed("settings.manage")) return denied()
      const name = action.patch.workspaceName?.trim()
      if (name !== undefined && (name.length < 2 || name.length > 40)) {
        return fail("El nombre del espacio debe tener entre 2 y 40 caracteres.", { workspaceName: "Entre 2 y 40 caracteres." })
      }
      const settings = { ...state.settings, ...action.patch, ...(name !== undefined ? { workspaceName: name } : {}) }
      return done({ ...state, settings }, ctx, "sistema", "Actualizó la configuración visual", "info")
    }
    case "notifications.readAll":
      return { ok: true, state: { ...state, notifications: state.notifications.map((n) => ({ ...n, read: true })) } }
    case "notifications.clear":
      return { ok: true, state: { ...state, notifications: [] } }
  }
}

function hasActiveAdmin(users: TeamUser[]) {
  return users.some((u) => u.role === "admin" && u.active)
}

function trimCustomer(draft: CustomerDraft): CustomerDraft {
  return {
    ...draft,
    name: draft.name.trim(),
    email: draft.email.trim().toLowerCase(),
    phone: draft.phone.trim(),
    company: draft.company.trim(),
  }
}

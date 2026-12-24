// Generador determinista de datos sintéticos. Mismo seed → mismos datos,
// con fechas relativas al día de generación para que la demo luzca actual.
// Nombres, empresas y correos son inventados (dominio reservado example.com).

import { CATEGORIES, CHANNELS, CITIES, DEFAULT_ROLE_PERMISSIONS, SCHEMA_VERSION, SEGMENTS } from "./constants.ts"
import { addDays, parseISODate } from "./dates.ts"
import { generateEvents } from "./events.ts"
import type {
  ActivityEntry, Category, Channel, Customer, CustomerRequest, DemoState,
  Operation, OperationStatus, Priority, RequestStatus, Service, TeamUser,
} from "./types"

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rng = () => number
const pick = <T,>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]
const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1))

function weighted<T>(rng: Rng, entries: [T, number][]): T {
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  let roll = rng() * total
  for (const [value, weight] of entries) {
    roll -= weight
    if (roll <= 0) return value
  }
  return entries[entries.length - 1][0]
}

const FIRST_NAMES = [
  "Sofía", "Mateo", "Isabella", "Benjamín", "Florencia", "Tomás", "Antonia", "Joaquín", "Emilia", "Lucas",
  "Catalina", "Agustín", "Josefa", "Vicente", "Martina", "Gabriel", "Renata", "Diego", "Paula", "Felipe",
  "Beatriz", "Rafael", "Luana", "Thiago", "Mariana", "Bruno", "Daniela", "Nicolás", "Valeria", "Sebastián",
]
const LAST_NAMES = [
  "Morales", "Contreras", "Silva", "Pereira", "Navarro", "Vega", "Carvalho", "Ortega", "Paredes", "Medina",
  "Ibarra", "Costa", "Salinas", "Riquelme", "Almeida", "Castillo", "Herrera", "Soto", "Barros", "Campos",
]
const COMPANY_A = ["Norte", "Andes", "Pacífico", "Austral", "Litoral", "Cumbre", "Horizonte", "Delta", "Atlas", "Nativa", "Brisa", "Faro"]
const COMPANY_B = ["Consultores", "Logística", "Digital", "Group", "Servicios", "Labs", "Comercial", "Ingeniería", "Retail", "Holding"]

const SERVICE_CATALOG: [string, Category, number, string][] = [
  ["Diagnóstico de procesos", "Consultoría", 1200, "Levantamiento y mapa de procesos actuales."],
  ["Plan de transformación digital", "Consultoría", 3400, "Hoja de ruta tecnológica a 12 meses."],
  ["Auditoría de datos", "Consultoría", 1800, "Revisión de calidad y gobierno de datos."],
  ["Licencia plataforma — plan Equipo", "Software", 290, "Licencia mensual para hasta 10 usuarios."],
  ["Licencia plataforma — plan Empresa", "Software", 890, "Licencia mensual con usuarios ilimitados."],
  ["Módulo de reportes avanzados", "Software", 240, "Complemento de reportes y exportación."],
  ["Integración API a medida", "Software", 2600, "Conector entre sistemas del cliente."],
  ["Soporte estándar", "Soporte", 150, "Mesa de ayuda en horario hábil."],
  ["Soporte prioritario 24/7", "Soporte", 480, "Atención continua con SLA de 2 horas."],
  ["Mantenimiento evolutivo", "Soporte", 950, "Bolsa mensual de horas de desarrollo."],
  ["Taller de analítica de datos", "Capacitación", 650, "Jornada práctica para equipos de negocio."],
  ["Curso de gestión de proyectos", "Capacitación", 520, "Programa de 4 sesiones en línea."],
  ["Onboarding de plataforma", "Capacitación", 300, "Puesta en marcha guiada para nuevos usuarios."],
  ["Hosting gestionado", "Infraestructura", 380, "Servidores administrados con respaldo diario."],
  ["Migración a la nube", "Infraestructura", 4200, "Migración planificada de cargas de trabajo."],
  ["Monitoreo y alertas", "Infraestructura", 210, "Supervisión de disponibilidad y rendimiento."],
]

const REQUEST_SUBJECTS = [
  "Solicitud de cotización adicional", "Cambio de plan de licencia", "Consulta sobre facturación",
  "Problema de acceso a la plataforma", "Ampliación de usuarios", "Reprogramación de capacitación",
  "Solicitud de reporte personalizado", "Incidencia en integración API", "Renovación de contrato",
  "Actualización de datos de contacto",
]

const slug = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "")

export const DEMO_CLIENT_CUSTOMER_ID = "cus-001"

export function createSeedState(anchor: string, seed = 20261029): DemoState {
  const rng = mulberry32(seed)
  const startOfHistory = addDays(anchor, -365)

  // --- Clientes ---
  const customers: Customer[] = []
  const usedNames = new Set<string>()
  customers.push({
    id: DEMO_CLIENT_CUSTOMER_ID,
    name: "Andrés Lagos",
    email: "andres.lagos@example.com",
    phone: "+56 9 5555 0101",
    company: "Lagos & Asociados",
    city: "scl",
    segment: "Pyme",
    status: "activo",
    createdAt: addDays(startOfHistory, 5),
  })
  usedNames.add("Andrés Lagos")
  while (customers.length < 64) {
    const name = `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`
    if (usedNames.has(name)) continue
    usedNames.add(name)
    const segment = weighted(rng, [["Corporativo", 3], ["Pyme", 5], ["Persona", 2]] as [typeof SEGMENTS[number], number][])
    const city = weighted(rng, CITIES.map((c, i) => [c.id, i < 2 ? 6 : i === 6 ? 5 : 2] as [typeof c.id, number]))
    const id = `cus-${String(customers.length + 1).padStart(3, "0")}`
    customers.push({
      id,
      name,
      email: `${slug(name)}@example.com`,
      phone: `+56 9 5555 ${String(int(rng, 1000, 9999))}`,
      company: segment === "Persona" ? "Independiente" : `${pick(rng, COMPANY_A)} ${pick(rng, COMPANY_B)}`,
      city,
      segment,
      status: rng() < 0.9 ? "activo" : "inactivo",
      createdAt: addDays(startOfHistory, int(rng, 0, 300)),
    })
  }

  // --- Catálogo ---
  const services: Service[] = SERVICE_CATALOG.map(([name, category, price, description], i) => ({
    id: `srv-${String(i + 1).padStart(3, "0")}`,
    sku: `${category.slice(0, 3).toUpperCase()}-${String(100 + i)}`,
    name,
    category,
    price,
    active: i !== 11,
    description,
    createdAt: addDays(startOfHistory, -int(rng, 10, 200)),
  }))
  const serviceWeights = services.map((s) => [s, s.price > 2000 ? 1 : s.price > 700 ? 2 : 4] as [Service, number])

  // --- Operaciones: tendencia creciente con estacionalidad semanal ---
  const operations: Operation[] = []
  let opCounter = 10_000
  for (let day = 0; day < 366; day++) {
    const date = addDays(startOfHistory, day)
    const weekday = parseISODate(date).getDay()
    const growth = 1 + (day / 366) * 0.9
    const weekdayFactor = weekday === 0 ? 0.35 : weekday === 6 ? 0.55 : 1
    const expected = 3.2 * growth * weekdayFactor
    const count = Math.max(0, Math.round(expected + (rng() - 0.5) * 3))
    for (let n = 0; n < count; n++) {
      const customer = customers[Math.min(customers.length - 1, Math.floor(rng() ** 1.6 * customers.length))]
      if (customer.createdAt > date) continue
      const service = weighted(rng, serviceWeights)
      const quantity = service.price > 1500 ? 1 : int(rng, 1, 4)
      const age = 365 - day
      const status: OperationStatus = age < 6
        ? weighted(rng, [["pendiente", 6], ["completada", 3], ["cancelada", 1]])
        : weighted(rng, [["completada", 88], ["cancelada", 9], ["pendiente", 3]])
      const channel: Channel = weighted(rng, CHANNELS.map((c, i) => [c, [5, 3, 3, 1][i]] as [Channel, number]))
      opCounter++
      operations.push({
        id: `op-${opCounter}`,
        code: `OP-${opCounter}`,
        customerId: customer.id,
        serviceId: service.id,
        quantity,
        unitPrice: service.price,
        amount: service.price * quantity,
        status,
        channel,
        date,
        city: customer.city,
      })
    }
  }

  // --- Solicitudes ---
  const requests: CustomerRequest[] = []
  for (let i = 0; i < 42; i++) {
    const customer = i < 4 ? customers[0] : pick(rng, customers)
    const created = addDays(anchor, -int(rng, 0, 120))
    const age = (parseISODate(anchor).getTime() - parseISODate(created).getTime()) / 86_400_000
    const status: RequestStatus = age < 10
      ? weighted(rng, [["abierta", 5], ["en_proceso", 3], ["resuelta", 1]])
      : weighted(rng, [["resuelta", 7], ["en_proceso", 2], ["abierta", 1]])
    const priority: Priority = weighted(rng, [["baja", 3], ["media", 5], ["alta", 2]])
    const subject = pick(rng, REQUEST_SUBJECTS)
    requests.push({
      id: `req-${String(i + 1).padStart(3, "0")}`,
      code: `SOL-${String(2400 + i)}`,
      customerId: customer.id,
      subject,
      description: `${subject}. Detalle registrado por el cliente para seguimiento del equipo.`,
      priority,
      status,
      createdAt: `${created}T${String(int(rng, 8, 19)).padStart(2, "0")}:${String(int(rng, 0, 59)).padStart(2, "0")}:00`,
      updatedAt: `${created}T20:00:00`,
    })
  }
  requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  // --- Equipo y perfiles de demostración ---
  const at = (days: number, hour = 10) => `${addDays(anchor, -days)}T${String(hour).padStart(2, "0")}:15:00`
  const users: TeamUser[] = [
    { id: "usr-admin", name: "Valentina Rojas", email: "valentina.rojas@example.com", role: "admin", active: true, createdAt: at(360), lastAccess: at(0, 9) },
    { id: "usr-gerencia", name: "Martín Fuentes", email: "martin.fuentes@example.com", role: "gerencia", active: true, createdAt: at(340), lastAccess: at(1, 18) },
    { id: "usr-comercial", name: "Camila Duarte", email: "camila.duarte@example.com", role: "comercial", active: true, createdAt: at(300), lastAccess: at(0, 11) },
    { id: "usr-cliente", name: "Andrés Lagos", email: "andres.lagos@example.com", role: "cliente", active: true, createdAt: at(359), lastAccess: at(3, 16), customerId: DEMO_CLIENT_CUSTOMER_ID },
    { id: "usr-005", name: "Rodrigo Pinto", email: "rodrigo.pinto@example.com", role: "comercial", active: true, createdAt: at(210), lastAccess: at(2, 15) },
    { id: "usr-006", name: "Fernanda Lima", email: "fernanda.lima@example.com", role: "comercial", active: true, createdAt: at(150), lastAccess: at(5, 12) },
    { id: "usr-007", name: "Ignacio Reyes", email: "ignacio.reyes@example.com", role: "gerencia", active: false, createdAt: at(280), lastAccess: at(60, 10) },
    { id: "usr-008", name: "Laura Méndez", email: "laura.mendez@example.com", role: "admin", active: true, createdAt: at(90), lastAccess: at(7, 9) },
  ]

  const activity: ActivityEntry[] = [
    ["sistema", "Sistema", "Datos de demostración generados"],
    ["evento", "Camila Duarte", "Validó 24 eventos pendientes en Región Metropolitana"],
    ["operacion", "Camila Duarte", `Registró la operación ${operations[operations.length - 1]?.code ?? ""}`],
    ["catalogo", "Rodrigo Pinto", "Actualizó el precio de «Soporte prioritario 24/7»"],
    ["solicitud", "Fernanda Lima", `Marcó como resuelta la solicitud ${requests[5]?.code ?? ""}`],
    ["usuario", "Valentina Rojas", "Desactivó al usuario Ignacio Reyes"],
    ["cliente", "Camila Duarte", "Actualizó la ficha de un cliente corporativo"],
    ["permisos", "Valentina Rojas", "Ajustó los permisos del rol Comercial"],
    ["catalogo", "Camila Duarte", "Pausó el servicio «Curso de gestión de proyectos»"],
  ].map(([type, actor, message], i) => ({
    id: `evt-seed-${i}`,
    at: at(i === 0 ? 0 : i, 9 + (i % 8)),
    actor,
    type: type as ActivityEntry["type"],
    message,
  }))

  const geo = generateEvents(rng, anchor, 366)

  return {
    schemaVersion: SCHEMA_VERSION,
    seededAt: anchor,
    events: geo.events,
    customers,
    services,
    operations,
    requests,
    users,
    rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS),
    activity,
    notifications: [
      { id: "ntf-seed-1", at: at(0, 9), title: "Bienvenido a la demo: todos los datos son ficticios", tone: "info", read: false },
      { id: "ntf-seed-3", at: at(0, 8), title: "Alerta: alza de incidencias en Puerto Montt y Calama", tone: "danger", read: false },
      { id: "ntf-seed-2", at: at(1, 17), title: `${requests.filter((r) => r.status === "abierta").length} solicitudes abiertas requieren atención`, tone: "warning", read: false },
    ],
    settings: { theme: "system", accent: "indigo", workspaceName: "Dashboard Studio" },
    counters: { geoEvent: geo.counter, operation: opCounter, request: 2400 + requests.length, service: services.length, customer: customers.length, user: users.length, event: 0 },
  }
}

import assert from "node:assert/strict"
import { test } from "node:test"
import { addDays } from "../lib/demo/dates.ts"
import { dailySeries, filterEvents, incidentAlerts, summarizeEvents } from "../lib/demo/eventAnalytics.ts"
import { COMUNAS, COMUNA_BY_CODE } from "../lib/demo/geo.ts"
import { applyAction, can } from "../lib/demo/reducer.ts"
import { createSeedState } from "../lib/demo/seed.ts"
import { filterOperations, summarize } from "../lib/demo/analytics.ts"
import { csvCell, toCSV } from "../lib/export.ts"

const TODAY = "2024-12-31"
const seed = () => createSeedState(TODAY)
const ctx = (state: ReturnType<typeof seed>, userId: string) => ({
  actor: state.users.find((u) => u.id === userId)!,
  now: `${TODAY}T12:00:00`,
  today: TODAY,
})

test("el seed es determinista", () => {
  assert.deepEqual(seed().events.slice(0, 50), seed().events.slice(0, 50))
  assert.equal(seed().events.length, seed().events.length)
})

test("los eventos caen en comunas reales, cerca de su centroide y dentro del rango", () => {
  const s = seed()
  assert.ok(s.events.length > 3000, `eventos: ${s.events.length}`)
  assert.equal(COMUNAS.length, 345)
  for (const e of s.events) {
    const c = COMUNA_BY_CODE[e.comunaCode]
    assert.ok(c, `comuna inexistente ${e.comunaCode}`)
    assert.ok(Math.abs(e.lat - c.lat) < 0.2 && Math.abs(e.lng - c.lng) < 0.25, `${e.code} lejos de ${c.name}`)
    assert.ok(e.at.slice(0, 10) <= TODAY && e.at.slice(0, 10) >= addDays(TODAY, -365))
  }
})

test("filtros de eventos: región, comuna, categoría, estado y reproducción temporal", () => {
  const s = seed()
  const range = { start: addDays(TODAY, -29), end: TODAY }
  const all = filterEvents(s.events, range)
  const rm = filterEvents(s.events, { ...range, regionCode: 13 })
  assert.ok(rm.length > 0 && rm.length < all.length)
  assert.ok(rm.every((e) => COMUNA_BY_CODE[e.comunaCode].regionCode === 13))
  const inc = filterEvents(s.events, { ...range, categories: ["incidencia"], status: "validado" })
  assert.ok(inc.every((e) => e.category === "incidencia" && e.status === "validado"))
  const until = addDays(TODAY, -10)
  assert.ok(filterEvents(s.events, { ...range, until }).every((e) => e.at.slice(0, 10) <= until))
})

test("las métricas cuadran con el conjunto filtrado", () => {
  const s = seed()
  const range = { start: addDays(TODAY, -29), end: TODAY }
  const events = filterEvents(s.events, range)
  const sum = summarizeEvents(events, range)
  assert.equal(sum.total, events.length)
  assert.equal(sum.validated + sum.pending + sum.rejected, sum.total)
  const daily = dailySeries(s.events, events, range)
  assert.equal(daily.length, 30)
  assert.equal(daily.reduce((n, d) => n + d.eventos, 0), events.length)
})

test("se detecta el brote de incidencias sintético", () => {
  const alerts = incidentAlerts(seed().events, TODAY)
  const names = alerts.map((a) => COMUNA_BY_CODE[a.comunaCode].name)
  assert.ok(names.includes("Puerto Montt") && names.includes("Calama"), names.join(","))
})

test("validación de eventos: permisos y reglas de negocio", () => {
  const s = seed()
  const pending = s.events.find((e) => e.status === "pendiente")!
  const asManager = applyAction(s, { type: "events.setStatus", id: pending.id, status: "validado" }, ctx(s, "usr-gerencia"))
  assert.equal(asManager.ok, false, "gerencia no puede validar")
  const ok = applyAction(s, { type: "events.setStatus", id: pending.id, status: "validado" }, ctx(s, "usr-comercial"))
  assert.ok(ok.ok)
  if (!ok.ok) return
  assert.equal(ok.state.events.find((e) => e.id === pending.id)!.status, "validado")
  const again = applyAction(ok.state, { type: "events.setStatus", id: pending.id, status: "rechazado" }, ctx(ok.state, "usr-comercial"))
  assert.equal(again.ok, false, "un evento ya validado no puede rechazarse")
})

test("una operación creada en comercial se refleja en los indicadores", () => {
  const s = seed()
  const range = { start: TODAY, end: TODAY }
  const before = summarize(filterOperations(s.operations, range)).revenue
  const service = s.services.find((x) => x.active)!
  const customer = s.customers.find((c) => c.status === "activo")!
  const r = applyAction(s, { type: "operation.create", draft: { customerId: customer.id, serviceId: service.id, quantity: 2, status: "completada", channel: "Web", date: TODAY } }, ctx(s, "usr-comercial"))
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(summarize(filterOperations(r.state.operations, range)).revenue, before + service.price * 2)
})

test("no se puede dejar el sistema sin administrador ni quitar permisos bloqueados", () => {
  const s = seed()
  const r1 = applyAction(s, { type: "user.toggle", id: "usr-008" }, ctx(s, "usr-admin"))
  assert.ok(r1.ok)
  if (!r1.ok) return
  const r2 = applyAction(r1.state, { type: "user.toggle", id: "usr-admin" }, ctx(r1.state, "usr-admin"))
  assert.equal(r2.ok, false)
  const r3 = applyAction(s, { type: "roles.toggle", role: "admin", permission: "view.admin" }, ctx(s, "usr-admin"))
  assert.equal(r3.ok, false)
  assert.equal(can(s, s.users.find((u) => u.id === "usr-cliente"), "view.map"), false)
})

test("los datos cubren el año 2024 completo", () => {
  const s = seed()
  const years = (dates: string[]) => [...new Set(dates.map((d) => d.slice(0, 4)))]
  assert.deepEqual(years(s.events.map((e) => e.at)), ["2024"])
  assert.deepEqual(years(s.operations.map((o) => o.date)), ["2024"])
  assert.equal(s.events[0].at.slice(0, 10), "2024-01-01")
  assert.equal(s.events[s.events.length - 1].at.slice(0, 10), "2024-12-31")
  const opDates = s.operations.map((o) => o.date).sort()
  // Los clientes se dan de alta durante los primeros días del año.
  assert.ok(opDates[0] <= "2024-01-07", opDates[0])
  assert.equal(opDates[opDates.length - 1], "2024-12-31")
  assert.ok(JSON.stringify(s).length < 3_000_000, "el estado debe caber en localStorage")
})

test("CSV: escapado y protección contra inyección de fórmulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""')
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)")
  assert.equal(csvCell(-5), "-5")
  assert.equal(toCSV(["x", "y"], [[1, null]]), "x,y\r\n1,")
})

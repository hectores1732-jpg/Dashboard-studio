// Validaciones de formularios. Devuelven un mapa campo → mensaje; vacío = válido.

import { isValidISODate } from "./dates.ts"
import type { Customer, CustomerRequest, Operation, Service, TeamUser } from "./types"

export type FieldErrors<T> = Partial<Record<keyof T, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0
}

export type ServiceDraft = Pick<Service, "name" | "sku" | "category" | "price" | "description" | "active">

export function validateService(draft: ServiceDraft, existing: Service[], editingId?: string): FieldErrors<ServiceDraft> {
  const errors: FieldErrors<ServiceDraft> = {}
  const name = draft.name.trim()
  if (name.length < 3) errors.name = "Ingresa un nombre de al menos 3 caracteres."
  else if (name.length > 80) errors.name = "Máximo 80 caracteres."
  else if (existing.some((s) => s.id !== editingId && s.name.trim().toLowerCase() === name.toLowerCase())) {
    errors.name = "Ya existe un servicio con este nombre."
  }
  if (!/^[A-Z]{3}-\d{3,5}$/.test(draft.sku.trim())) errors.sku = "Formato esperado: ABC-123."
  else if (existing.some((s) => s.id !== editingId && s.sku === draft.sku.trim())) errors.sku = "El SKU ya está en uso."
  if (!Number.isFinite(draft.price) || draft.price <= 0) errors.price = "El precio debe ser mayor que 0."
  else if (draft.price > 1_000_000) errors.price = "El precio supera el máximo permitido."
  if (draft.description.trim().length > 240) errors.description = "Máximo 240 caracteres."
  return errors
}

export type OperationDraft = Pick<Operation, "customerId" | "serviceId" | "quantity" | "status" | "channel" | "date">

export function validateOperation(draft: OperationDraft, services: Service[], customers: Customer[], maxDate: string): FieldErrors<OperationDraft> {
  const errors: FieldErrors<OperationDraft> = {}
  if (!customers.some((c) => c.id === draft.customerId)) errors.customerId = "Selecciona un cliente."
  const service = services.find((s) => s.id === draft.serviceId)
  if (!service) errors.serviceId = "Selecciona un servicio."
  else if (!service.active) errors.serviceId = "El servicio está pausado y no admite nuevas operaciones."
  if (!Number.isInteger(draft.quantity) || draft.quantity < 1) errors.quantity = "La cantidad debe ser un entero mayor o igual a 1."
  else if (draft.quantity > 999) errors.quantity = "Máximo 999 unidades por operación."
  if (!isValidISODate(draft.date)) errors.date = "Ingresa una fecha válida."
  else if (draft.date > maxDate) errors.date = "La fecha no puede ser futura."
  return errors
}

export type CustomerDraft = Pick<Customer, "name" | "email" | "phone" | "company" | "city" | "segment" | "status">

export function validateCustomer(draft: CustomerDraft, existing: Customer[], editingId?: string): FieldErrors<CustomerDraft> {
  const errors: FieldErrors<CustomerDraft> = {}
  if (draft.name.trim().length < 3) errors.name = "Ingresa el nombre completo."
  const email = draft.email.trim().toLowerCase()
  if (!EMAIL.test(email)) errors.email = "Correo electrónico no válido."
  else if (existing.some((c) => c.id !== editingId && c.email.toLowerCase() === email)) errors.email = "El correo ya está registrado."
  if (!/^\+?[\d\s()-]{8,20}$/.test(draft.phone.trim())) errors.phone = "Teléfono no válido."
  if (draft.company.trim().length < 2) errors.company = "Ingresa la empresa o «Independiente»."
  return errors
}

export type RequestDraft = Pick<CustomerRequest, "subject" | "description" | "priority">

export function validateRequest(draft: RequestDraft): FieldErrors<RequestDraft> {
  const errors: FieldErrors<RequestDraft> = {}
  if (draft.subject.trim().length < 5) errors.subject = "Describe el asunto en al menos 5 caracteres."
  else if (draft.subject.trim().length > 90) errors.subject = "Máximo 90 caracteres."
  if (draft.description.trim().length < 10) errors.description = "Agrega un detalle de al menos 10 caracteres."
  else if (draft.description.trim().length > 600) errors.description = "Máximo 600 caracteres."
  return errors
}

export type UserDraft = Pick<TeamUser, "name" | "email" | "role" | "active">

export function validateUser(draft: UserDraft, existing: TeamUser[], editingId?: string): FieldErrors<UserDraft> {
  const errors: FieldErrors<UserDraft> = {}
  if (draft.name.trim().length < 3) errors.name = "Ingresa el nombre completo."
  const email = draft.email.trim().toLowerCase()
  if (!EMAIL.test(email)) errors.email = "Correo electrónico no válido."
  else if (existing.some((u) => u.id !== editingId && u.email.toLowerCase() === email)) errors.email = "Ya existe un usuario con este correo."
  if (draft.role === "cliente" && !editingId) errors.role = "Los accesos de cliente se crean desde su ficha."
  return errors
}

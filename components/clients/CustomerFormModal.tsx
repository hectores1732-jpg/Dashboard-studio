"use client"

import { useEffect, useState } from "react"
import Field from "@/components/ui/Field"
import Modal from "@/components/ui/Modal"
import { CITIES, SEGMENTS } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { CityId, Customer, CustomerStatus, Segment } from "@/lib/demo/types"
import { hasErrors, validateCustomer, type CustomerDraft, type FieldErrors } from "@/lib/demo/validation"

const EMPTY: CustomerDraft = { name: "", email: "", phone: "", company: "", city: "scl", segment: "Pyme", status: "activo" }

/** Crea o edita una ficha. Un cliente que edita su propia ficha solo ve sus datos de contacto. */
export default function CustomerFormModal({ open, customer, onClose, onCreated }: { open: boolean; customer: Customer | null; onClose: () => void; onCreated?: (id: string) => void }) {
  const { state, run, can } = useDemo()
  const [draft, setDraft] = useState<CustomerDraft>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<CustomerDraft>>({})
  const [submitted, setSubmitted] = useState(false)
  const fullAccess = can("customers.edit")

  useEffect(() => {
    if (!open) return
    setDraft(customer ? { name: customer.name, email: customer.email, phone: customer.phone, company: customer.company, city: customer.city, segment: customer.segment, status: customer.status } : EMPTY)
    setErrors({})
    setSubmitted(false)
  }, [open, customer])

  function update<K extends keyof CustomerDraft>(key: K, value: CustomerDraft[K]) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    if (submitted) setErrors(validateCustomer(next, state.customers, customer?.id))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const found = validateCustomer(draft, state.customers, customer?.id)
    setErrors(found)
    if (hasErrors(found)) return
    const before = state.counters.customer
    const result = customer ? run({ type: "customer.update", id: customer.id, draft }) : run({ type: "customer.create", draft })
    if (result.ok) {
      onClose()
      if (!customer) onCreated?.(`cus-${String(before + 1).padStart(3, "0")}`)
    } else if (result.fieldErrors) setErrors(result.fieldErrors as FieldErrors<CustomerDraft>)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? (fullAccess ? "Editar ficha de cliente" : "Editar mis datos") : "Nuevo cliente"}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="customer-form" className="btn-primary">{customer ? "Guardar cambios" : "Crear cliente"}</button>
        </>
      }
    >
      <form id="customer-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre completo *" error={errors.name} className="sm:col-span-2">
          {(p) => <input {...p} value={draft.name} onChange={(e) => update("name", e.target.value)} autoComplete="off" />}
        </Field>
        <Field label="Correo electrónico *" error={errors.email}>
          {(p) => <input {...p} type="email" value={draft.email} onChange={(e) => update("email", e.target.value)} autoComplete="off" />}
        </Field>
        <Field label="Teléfono *" error={errors.phone}>
          {(p) => <input {...p} type="tel" value={draft.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+56 9 1234 5678" />}
        </Field>
        <Field label="Empresa *" error={errors.company}>
          {(p) => <input {...p} value={draft.company} onChange={(e) => update("company", e.target.value)} />}
        </Field>
        <Field label="Ciudad" error={errors.city}>
          {(p) => (
            <select {...p} value={draft.city} onChange={(e) => update("city", e.target.value as CityId)}>
              {CITIES.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.country}</option>)}
            </select>
          )}
        </Field>
        {fullAccess && (
          <>
            <Field label="Segmento" error={errors.segment}>
              {(p) => (
                <select {...p} value={draft.segment} onChange={(e) => update("segment", e.target.value as Segment)}>
                  {SEGMENTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              )}
            </Field>
            <Field label="Estado" error={errors.status} hint="Un cliente inactivo no admite nuevas operaciones">
              {(p) => (
                <select {...p} value={draft.status} onChange={(e) => update("status", e.target.value as CustomerStatus)}>
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              )}
            </Field>
          </>
        )}
      </form>
    </Modal>
  )
}

"use client"

import { useEffect, useState } from "react"
import Field from "@/components/ui/Field"
import Modal from "@/components/ui/Modal"
import { CATEGORIES } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { Category, Service } from "@/lib/demo/types"
import { hasErrors, validateService, type FieldErrors, type ServiceDraft } from "@/lib/demo/validation"

const EMPTY: ServiceDraft = { name: "", sku: "", category: "Consultoría", price: 0, description: "", active: true }

export default function ServiceFormModal({ open, service, onClose }: { open: boolean; service: Service | null; onClose: () => void }) {
  const { state, run } = useDemo()
  const [draft, setDraft] = useState<ServiceDraft>(EMPTY)
  const [priceText, setPriceText] = useState("")
  const [errors, setErrors] = useState<FieldErrors<ServiceDraft>>({})
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    const initial = service
      ? { name: service.name, sku: service.sku, category: service.category, price: service.price, description: service.description, active: service.active }
      : { ...EMPTY, sku: suggestSku(state.services, EMPTY.category) }
    setDraft(initial)
    setPriceText(service ? String(service.price) : "")
    setErrors({})
    setSubmitted(false)
    // Solo al abrir: no reinicia el formulario si el estado global cambia mientras se edita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, service])

  function update<K extends keyof ServiceDraft>(key: K, value: ServiceDraft[K]) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    // Tras el primer intento de guardado, valida mientras se escribe.
    if (submitted) setErrors(validateService(next, state.services, service?.id))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const found = validateService(draft, state.services, service?.id)
    setErrors(found)
    if (hasErrors(found)) return
    const result = service ? run({ type: "service.update", id: service.id, draft }) : run({ type: "service.create", draft })
    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors as FieldErrors<ServiceDraft>)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={service ? "Editar servicio" : "Nuevo servicio"}
      description="Los cambios se reflejan en todos los dashboards."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="service-form" className="btn-primary">{service ? "Guardar cambios" : "Crear servicio"}</button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre *" error={errors.name} className="sm:col-span-2">
          {(p) => <input {...p} value={draft.name} onChange={(e) => update("name", e.target.value)} maxLength={90} />}
        </Field>
        <Field label="Categoría" error={errors.category}>
          {(p) => (
            <select {...p} value={draft.category} onChange={(e) => update("category", e.target.value as Category)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <Field label="SKU *" error={errors.sku} hint="Formato ABC-123">
          {(p) => <input {...p} value={draft.sku} onChange={(e) => update("sku", e.target.value.toUpperCase())} maxLength={9} />}
        </Field>
        <Field label="Precio unitario (USD) *" error={errors.price}>
          {(p) => (
            <input
              {...p}
              inputMode="decimal"
              value={priceText}
              onChange={(e) => {
                const text = e.target.value.replace(/[^\d.,]/g, "")
                setPriceText(text)
                update("price", text === "" ? 0 : Number(text.replace(",", ".")))
              }}
              placeholder="0"
            />
          )}
        </Field>
        <div className="flex items-end">
          <label className="flex h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={draft.active} onChange={(e) => update("active", e.target.checked)} />
            Disponible para nuevas operaciones
          </label>
        </div>
        <Field label="Descripción" error={errors.description} hint={`${draft.description.length}/240`} className="sm:col-span-2">
          {(p) => <textarea {...p} rows={3} value={draft.description} onChange={(e) => update("description", e.target.value)} />}
        </Field>
      </form>
    </Modal>
  )
}

function suggestSku(services: Service[], category: Category): string {
  const prefix = category.normalize("NFD").replace(/[̀-ͯ]/g, "").slice(0, 3).toUpperCase()
  let n = 100 + services.length
  while (services.some((s) => s.sku === `${prefix}-${n}`)) n++
  return `${prefix}-${n}`
}

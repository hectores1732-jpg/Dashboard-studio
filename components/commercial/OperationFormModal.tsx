"use client"

import { useEffect, useMemo, useState } from "react"
import Field from "@/components/ui/Field"
import Modal from "@/components/ui/Modal"
import { CHANNELS, OPERATION_STATUS } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { Channel, OperationStatus } from "@/lib/demo/types"
import { hasErrors, validateOperation, type FieldErrors, type OperationDraft } from "@/lib/demo/validation"
import { formatCurrency } from "@/lib/format"

export default function OperationFormModal({ open, onClose, defaultServiceId }: { open: boolean; onClose: () => void; defaultServiceId?: string }) {
  const { state, run, today } = useDemo()
  const [draft, setDraft] = useState<OperationDraft>({ customerId: "", serviceId: "", quantity: 1, status: "pendiente", channel: "Web", date: today })
  const [errors, setErrors] = useState<FieldErrors<OperationDraft>>({})
  const [submitted, setSubmitted] = useState(false)

  const customers = useMemo(() => state.customers.filter((c) => c.status === "activo").sort((a, b) => a.name.localeCompare(b.name, "es")), [state.customers])
  const services = useMemo(() => state.services.filter((s) => s.active).sort((a, b) => a.name.localeCompare(b.name, "es")), [state.services])
  const service = state.services.find((s) => s.id === draft.serviceId)

  useEffect(() => {
    if (!open) return
    setDraft({ customerId: "", serviceId: defaultServiceId ?? "", quantity: 1, status: "pendiente", channel: "Web", date: today })
    setErrors({})
    setSubmitted(false)
  }, [open, defaultServiceId, today])

  function update<K extends keyof OperationDraft>(key: K, value: OperationDraft[K]) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    if (submitted) setErrors(validateOperation(next, state.services, state.customers, today))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const found = validateOperation(draft, state.services, state.customers, today)
    setErrors(found)
    if (hasErrors(found)) return
    const result = run({ type: "operation.create", draft })
    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors as FieldErrors<OperationDraft>)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar operación"
      description="Se reflejará de inmediato en los indicadores ejecutivos y en la ficha del cliente."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="operation-form" className="btn-primary">Registrar</button>
        </>
      }
    >
      <form id="operation-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Cliente *" error={errors.customerId} className="sm:col-span-2" hint="Solo clientes activos">
          {(p) => (
            <select {...p} value={draft.customerId} onChange={(e) => update("customerId", e.target.value)}>
              <option value="">Selecciona un cliente…</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.company}</option>)}
            </select>
          )}
        </Field>
        <Field label="Servicio *" error={errors.serviceId} className="sm:col-span-2">
          {(p) => (
            <select {...p} value={draft.serviceId} onChange={(e) => update("serviceId", e.target.value)}>
              <option value="">Selecciona un servicio…</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {formatCurrency(s.price)}</option>)}
            </select>
          )}
        </Field>
        <Field label="Cantidad *" error={errors.quantity}>
          {(p) => <input {...p} type="number" min={1} max={999} step={1} value={Number.isNaN(draft.quantity) ? "" : draft.quantity} onChange={(e) => update("quantity", e.target.value === "" ? NaN : Number(e.target.value))} />}
        </Field>
        <Field label="Fecha *" error={errors.date}>
          {(p) => <input {...p} type="date" max={today} value={draft.date} onChange={(e) => update("date", e.target.value)} />}
        </Field>
        <Field label="Canal" error={errors.channel}>
          {(p) => (
            <select {...p} value={draft.channel} onChange={(e) => update("channel", e.target.value as Channel)}>
              {CHANNELS.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <Field label="Estado inicial" error={errors.status}>
          {(p) => (
            <select {...p} value={draft.status} onChange={(e) => update("status", e.target.value as OperationStatus)}>
              {(["pendiente", "completada"] as OperationStatus[]).map((s) => <option key={s} value={s}>{OPERATION_STATUS[s].label}</option>)}
            </select>
          )}
        </Field>
        <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 sm:col-span-2">
          <span className="text-xs text-fg-subtle">Monto calculado</span>
          <span className="text-lg font-semibold tabular-nums">
            {service && Number.isFinite(draft.quantity) && draft.quantity > 0 ? formatCurrency(service.price * draft.quantity) : "—"}
          </span>
        </div>
        <p className="text-[11px] text-fg-subtle sm:col-span-2">Operación simulada: no se procesa ningún pago real.</p>
      </form>
    </Modal>
  )
}

"use client"

import { useEffect, useState } from "react"
import Field from "@/components/ui/Field"
import Modal from "@/components/ui/Modal"
import { PRIORITY } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { Priority } from "@/lib/demo/types"
import { hasErrors, validateRequest, type FieldErrors, type RequestDraft } from "@/lib/demo/validation"

const EMPTY: RequestDraft = { subject: "", description: "", priority: "media" }

export default function RequestFormModal({ open, customerId, onClose }: { open: boolean; customerId: string; onClose: () => void }) {
  const { run } = useDemo()
  const [draft, setDraft] = useState<RequestDraft>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<RequestDraft>>({})
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!open) return
    setDraft(EMPTY)
    setErrors({})
    setSubmitted(false)
  }, [open])

  function update<K extends keyof RequestDraft>(key: K, value: RequestDraft[K]) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    if (submitted) setErrors(validateRequest(next))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const found = validateRequest(draft)
    setErrors(found)
    if (hasErrors(found)) return
    const result = run({ type: "request.create", customerId, draft })
    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors as FieldErrors<RequestDraft>)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva solicitud"
      description="El equipo comercial recibirá la solicitud para su seguimiento."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="request-form" className="btn-primary">Enviar solicitud</button>
        </>
      }
    >
      <form id="request-form" onSubmit={submit} noValidate className="space-y-4">
        <Field label="Asunto *" error={errors.subject}>
          {(p) => <input {...p} value={draft.subject} onChange={(e) => update("subject", e.target.value)} maxLength={100} />}
        </Field>
        <Field label="Prioridad">
          {(p) => (
            <select {...p} value={draft.priority} onChange={(e) => update("priority", e.target.value as Priority)}>
              {(Object.keys(PRIORITY) as Priority[]).map((k) => <option key={k} value={k}>{PRIORITY[k].label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Detalle *" error={errors.description} hint={`${draft.description.length}/600`}>
          {(p) => <textarea {...p} rows={4} value={draft.description} onChange={(e) => update("description", e.target.value)} />}
        </Field>
      </form>
    </Modal>
  )
}

"use client"

import { useEffect, useState } from "react"
import Field from "@/components/ui/Field"
import Modal from "@/components/ui/Modal"
import { ROLES, ROLE_IDS } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { RoleId, TeamUser } from "@/lib/demo/types"
import { hasErrors, validateUser, type FieldErrors, type UserDraft } from "@/lib/demo/validation"

const EMPTY: UserDraft = { name: "", email: "", role: "comercial", active: true }

export default function UserFormModal({ open, user, onClose }: { open: boolean; user: TeamUser | null; onClose: () => void }) {
  const { state, run, user: me } = useDemo()
  const [draft, setDraft] = useState<UserDraft>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<UserDraft>>({})
  const [submitted, setSubmitted] = useState(false)
  const isSelf = user?.id === me?.id
  const isClientAccess = user?.role === "cliente"

  useEffect(() => {
    if (!open) return
    setDraft(user ? { name: user.name, email: user.email, role: user.role, active: user.active } : EMPTY)
    setErrors({})
    setSubmitted(false)
  }, [open, user])

  function update<K extends keyof UserDraft>(key: K, value: UserDraft[K]) {
    const next = { ...draft, [key]: value }
    setDraft(next)
    if (submitted) setErrors(validateUser(next, state.users, user?.id))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const found = validateUser(draft, state.users, user?.id)
    setErrors(found)
    if (hasErrors(found)) return
    const result = user ? run({ type: "user.update", id: user.id, draft }) : run({ type: "user.create", draft })
    if (result.ok) onClose()
    else if (result.fieldErrors) setErrors(result.fieldErrors as FieldErrors<UserDraft>)
  }

  const roles = isClientAccess ? (["cliente"] as RoleId[]) : ROLE_IDS.filter((r) => r !== "cliente")

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={user ? "Editar usuario" : "Nuevo usuario"}
      description="Usuarios ficticios del entorno de demostración."
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" form="user-form" className="btn-primary">{user ? "Guardar cambios" : "Crear usuario"}</button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre completo *" error={errors.name} className="sm:col-span-2">
          {(p) => <input {...p} value={draft.name} onChange={(e) => update("name", e.target.value)} autoComplete="off" />}
        </Field>
        <Field label="Correo electrónico *" error={errors.email} className="sm:col-span-2">
          {(p) => <input {...p} type="email" value={draft.email} onChange={(e) => update("email", e.target.value)} autoComplete="off" />}
        </Field>
        <Field label="Rol" error={errors.role} hint={isSelf ? "No puedes cambiar tu propio rol." : ROLES[draft.role].description}>
          {(p) => (
            <select {...p} value={draft.role} disabled={isSelf || isClientAccess} onChange={(e) => update("role", e.target.value as RoleId)}>
              {roles.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </select>
          )}
        </Field>
        <div className="flex items-start pt-6">
          <label className={`flex items-center gap-2 text-sm ${isSelf ? "opacity-60" : "cursor-pointer"}`}>
            <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" checked={draft.active} disabled={isSelf} onChange={(e) => update("active", e.target.checked)} />
            Usuario activo
          </label>
        </div>
      </form>
    </Modal>
  )
}

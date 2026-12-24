"use client"

import Link from "next/link"
import Badge from "@/components/ui/Badge"
import Modal from "@/components/ui/Modal"
import { CITY_BY_ID, OPERATION_STATUS } from "@/lib/demo/constants"
import { formatDate } from "@/lib/demo/dates"
import { useDemo } from "@/lib/demo/store"
import type { Operation, OperationStatus } from "@/lib/demo/types"
import { formatCurrency } from "@/lib/format"

export default function OperationDetailModal({ operation, onClose }: { operation: Operation | null; onClose: () => void }) {
  const { state, can, run } = useDemo()
  if (!operation) return null
  // Lee la versión vigente por si cambió mientras el modal estaba abierto.
  const op = state.operations.find((o) => o.id === operation.id) ?? operation
  const customer = state.customers.find((c) => c.id === op.customerId)
  const service = state.services.find((s) => s.id === op.serviceId)
  const manage = can("operations.manage")
  const transitions: OperationStatus[] = op.status === "pendiente" ? ["completada", "cancelada"] : op.status === "completada" ? ["cancelada"] : []

  const rows: [string, React.ReactNode][] = [
    ["Cliente", customer ? (
      can("view.clients") ? <Link className="text-accent hover:underline" href={`/dashboard/clientes?cliente=${customer.id}`}>{customer.name}</Link> : customer.name
    ) : "—"],
    ["Empresa", customer?.company ?? "—"],
    ["Servicio", service ? `${service.name} (${service.sku})` : "Servicio eliminado"],
    ["Cantidad", op.quantity],
    ["Precio unitario", formatCurrency(op.unitPrice)],
    ["Fecha", formatDate(op.date)],
    ["Canal", op.channel],
    ["Ciudad", `${CITY_BY_ID[op.city].name}, ${CITY_BY_ID[op.city].country}`],
  ]

  return (
    <Modal
      open
      onClose={onClose}
      title={`Operación ${op.code}`}
      description="Detalle de la operación registrada"
      footer={
        <>
          {manage && transitions.map((status) => (
            <button
              key={status}
              type="button"
              className={status === "cancelada" ? "btn-secondary text-danger" : "btn-primary"}
              onClick={() => run({ type: "operation.setStatus", id: op.id, status })}
            >
              Marcar como {OPERATION_STATUS[status].label.toLowerCase()}
            </button>
          ))}
          <button type="button" className="btn-secondary" onClick={onClose}>Cerrar</button>
        </>
      }
    >
      <div className="mb-4 flex items-center justify-between rounded-lg bg-muted px-4 py-3">
        <div>
          <p className="text-xs text-fg-subtle">Monto total</p>
          <p className="text-xl font-semibold tabular-nums">{formatCurrency(op.amount)}</p>
        </div>
        <Badge tone={OPERATION_STATUS[op.status].tone} dot>{OPERATION_STATUS[op.status].label}</Badge>
      </div>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] uppercase tracking-wide text-fg-subtle">{label}</dt>
            <dd className="mt-0.5 text-sm text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      {!manage && <p className="mt-4 text-xs text-fg-subtle">Tu perfil puede consultar operaciones, pero no modificarlas.</p>}
    </Modal>
  )
}

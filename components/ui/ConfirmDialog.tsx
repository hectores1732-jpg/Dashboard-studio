"use client"

import { AlertTriangle } from "lucide-react"
import Modal from "./Modal"

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: React.ReactNode
  confirmLabel?: string
  tone?: "danger" | "primary"
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({ open, title, message, confirmLabel = "Confirmar", tone = "danger", onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancelar</button>
          <button type="button" data-autofocus className={tone === "danger" ? "btn-danger" : "btn-primary"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone === "danger" ? "bg-danger/10 text-danger" : "bg-accent/10 text-accent"}`}>
          <AlertTriangle size={18} />
        </span>
        <div className="text-sm text-fg-muted">{message}</div>
      </div>
    </Modal>
  )
}

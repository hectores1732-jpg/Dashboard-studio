"use client"

import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react"
import { useDemo, type ToastTone } from "@/lib/demo/store"

const icons: Record<ToastTone, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-success" />,
  info: <Info size={18} className="text-info" />,
  warning: <TriangleAlert size={18} className="text-warning" />,
  danger: <AlertCircle size={18} className="text-danger" />,
}

export default function Toaster() {
  const { toasts, dismissToast } = useDemo()
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite" role="status">
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-surface p-3 pr-2 shadow-pop animate-pop-in">
          <span className="mt-0.5">{icons[toast.tone]}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-fg">{toast.title}</p>
            {toast.description && <p className="mt-0.5 text-xs text-fg-muted">{toast.description}</p>}
          </div>
          <button type="button" className="icon-btn h-7 w-7" onClick={() => dismissToast(toast.id)} aria-label="Cerrar notificación">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

"use client"

import { AlertTriangle, RotateCcw } from "lucide-react"
import { useEffect } from "react"

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card card-pad max-w-md text-center">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <AlertTriangle size={22} />
        </span>
        <h1 className="text-base font-semibold">No se pudo mostrar esta vista</h1>
        <p className="mt-1 text-sm text-fg-muted">Ocurrió un error inesperado. Puedes reintentar o restablecer los datos de demostración desde el menú lateral.</p>
        <button type="button" onClick={reset} className="btn-primary mt-5">
          <RotateCcw size={15} /> Reintentar
        </button>
      </div>
    </div>
  )
}

import Link from "next/link"

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <p className="text-sm font-semibold text-accent">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Página no encontrada</h1>
        <p className="mt-2 text-sm text-fg-muted">La ruta que buscas no existe en esta demostración.</p>
        <Link href="/login" className="btn-primary mt-6">Volver al inicio</Link>
      </div>
    </main>
  )
}

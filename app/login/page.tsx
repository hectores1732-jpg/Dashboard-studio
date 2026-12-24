"use client"

import { ArrowRight, BarChart3, BriefcaseBusiness, Lock, ShieldCheck, UserRound } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect } from "react"
import Logo from "@/components/layout/Logo"
import { ROLES } from "@/lib/demo/constants"
import { useDemo } from "@/lib/demo/store"
import type { RoleId } from "@/lib/demo/types"

const PROFILE_IDS: Record<RoleId, string> = {
  admin: "usr-admin",
  gerencia: "usr-gerencia",
  comercial: "usr-comercial",
  cliente: "usr-cliente",
}

const ICONS: Record<RoleId, React.ReactNode> = {
  admin: <ShieldCheck size={20} />,
  gerencia: <BarChart3 size={20} />,
  comercial: <BriefcaseBusiness size={20} />,
  cliente: <UserRound size={20} />,
}

export default function LoginPage() {
  return (
    <Suspense>
      <DemoAccess />
    </Suspense>
  )
}

function DemoAccess() {
  const router = useRouter()
  const params = useSearchParams()
  const { state, user, login, notify } = useDemo()

  function enter(role: RoleId) {
    const id = PROFILE_IDS[role]
    if (login(id)) router.push(ROLES[role].home)
    else notify(`El perfil ${ROLES[role].label} está desactivado`, "danger", "Restablece los datos de demostración para recuperarlo.")
  }

  // Enlace directo: /login?perfil=comercial abre la demo con ese perfil.
  const requested = params.get("perfil") as RoleId | null
  useEffect(() => {
    if (requested && requested in PROFILE_IDS) enter(requested)
    else if (user && !requested) router.replace(ROLES[user.role].home)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested])

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_50%_-10%,rgb(var(--accent)/0.14),transparent)]" />
      <div className="relative w-full max-w-3xl animate-slide-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-8 text-3xl font-semibold tracking-tight sm:text-4xl">Interactive Management Platform</h1>
          <p className="mt-3 max-w-xl text-sm text-fg-muted">
            Demostración funcional de dashboards administrativos: indicadores, catálogo, operaciones, clientes,
            usuarios, roles y reportes. Elige un perfil para explorar lo que cada rol puede ver y hacer.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(PROFILE_IDS) as RoleId[]).map((role) => {
            const profile = state.users.find((u) => u.id === PROFILE_IDS[role])
            return (
              <button
                key={role}
                type="button"
                onClick={() => enter(role)}
                className="card group flex items-start gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-pop"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">{ICONS[role]}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-fg">{ROLES[role].label}</span>
                    <ArrowRight size={16} className="text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-accent" />
                  </span>
                  <span className="mt-1 block text-xs text-fg-muted">{ROLES[role].description}</span>
                  {profile && <span className="mt-3 block text-[11px] text-fg-subtle">Entrar como {profile.name}</span>}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-line bg-surface/70 p-4 text-xs text-fg-muted">
          <Lock size={15} className="mt-0.5 shrink-0 text-fg-subtle" />
          <p>
            <strong className="text-fg">Entorno de demostración.</strong> No requiere cuenta ni contraseña y no se conecta a
            servicios externos ni realiza operaciones financieras. Los datos son sintéticos y se guardan solo en este navegador.
            El control de acceso por rol es simulado en la interfaz.
          </p>
        </div>
      </div>
    </main>
  )
}

"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { DATA_ANCHOR, STORAGE_KEY } from "./constants"
import { clearState, loadSession, loadState, saveSession, saveState } from "./persistence"
import { applyAction, can as canDo, type Action, type ActionResult } from "./reducer"
import { createSeedState } from "./seed"
import type { DemoState, PermissionId, TeamUser } from "./types"

export type ToastTone = "success" | "info" | "warning" | "danger"

export interface Toast {
  id: number
  title: string
  description?: string
  tone: ToastTone
}

interface DemoContextValue {
  state: DemoState
  today: string
  user: TeamUser | null
  storageAvailable: boolean
  can: (permission: PermissionId) => boolean
  run: (action: Action, options?: { silent?: boolean }) => ActionResult
  login: (userId: string) => boolean
  logout: () => void
  resetDemo: () => void
  toasts: Toast[]
  notify: (title: string, tone?: ToastTone, description?: string) => void
  dismissToast: (id: number) => void
  resolvedTheme: "light" | "dark"
}

const DemoContext = createContext<DemoContextValue | null>(null)

function nowLocalISO(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  // Fecha de referencia de los datos (2024) con la hora real del reloj.
  return `${DATA_ANCHOR}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [systemDark, setSystemDark] = useState(false)
  const stateRef = useRef<DemoState | null>(null)
  const toastId = useRef(0)

  const notify = useCallback((title: string, tone: ToastTone = "success", description?: string) => {
    const id = ++toastId.current
    setToasts((current) => [...current.slice(-3), { id, title, tone, description }])
    setTimeout(() => setToasts((current) => current.filter((t) => t.id !== id)), tone === "danger" ? 6500 : 4000)
  }, [])

  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((t) => t.id !== id)), [])

  const commit = useCallback((next: DemoState) => {
    stateRef.current = next
    setState(next)
    if (!saveState(next)) setStorageAvailable(false)
  }, [])

  // Carga inicial: estado guardado (rebasado a hoy) o datos nuevos.
  useEffect(() => {
    const loaded = loadState()
    let initial: DemoState
    if (loaded.status === "ok") {
      initial = loaded.state
    } else {
      initial = createSeedState(DATA_ANCHOR)
      if (loaded.status === "invalid") {
        notify("Los datos locales no eran válidos", "warning", "Se restauraron los datos de demostración.")
      }
    }
    commit(initial)
    setUserId(loadSession())
  }, [commit, notify])

  // Sincroniza cambios hechos en otra pestaña.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      const loaded = loadState()
      if (loaded.status === "ok") {
        stateRef.current = loaded.state
        setState(loaded.state)
      }
      setUserId(loadSession())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    setSystemDark(media.matches)
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  const themeSetting = state?.settings.theme ?? "system"
  const resolvedTheme = themeSetting === "system" ? (systemDark ? "dark" : "light") : themeSetting
  const accent = state?.settings.accent ?? "indigo"

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", resolvedTheme === "dark")
    root.dataset.accent = accent
    root.style.colorScheme = resolvedTheme
  }, [resolvedTheme, accent])

  const user = useMemo(() => {
    if (!state || !userId) return null
    const found = state.users.find((u) => u.id === userId)
    return found && found.active ? found : null
  }, [state, userId])

  const run = useCallback((action: Action, options?: { silent?: boolean }): ActionResult => {
    const current = stateRef.current
    const actor = current?.users.find((u) => u.id === userId)
    if (!current || !actor) {
      const result: ActionResult = { ok: false, error: "La sesión de demostración no está activa." }
      notify(result.error, "danger")
      return result
    }
    const result = applyAction(current, action, { actor, now: nowLocalISO(), today: DATA_ANCHOR })
    if (result.ok) {
      commit(result.state)
      if (result.message && !options?.silent) notify(result.message, "success")
    } else if (!result.fieldErrors) {
      notify(result.error, "danger")
    }
    return result
  }, [commit, notify, userId])

  const login = useCallback((id: string) => {
    const current = stateRef.current
    const target = current?.users.find((u) => u.id === id)
    if (!current || !target || !target.active) return false
    const now = nowLocalISO()
    commit({ ...current, users: current.users.map((u) => u.id === id ? { ...u, lastAccess: now } : u) })
    saveSession(id)
    setUserId(id)
    return true
  }, [commit])

  const logout = useCallback(() => {
    saveSession(null)
    setUserId(null)
  }, [])

  const resetDemo = useCallback(() => {
    clearState()
    const fresh = createSeedState(DATA_ANCHOR)
    const keepTheme = stateRef.current?.settings.theme ?? "system"
    commit({ ...fresh, settings: { ...fresh.settings, theme: keepTheme } })
    notify("Datos de demostración restablecidos", "info")
  }, [commit, notify])

  const value = useMemo<DemoContextValue | null>(() => state && ({
    state,
    today: DATA_ANCHOR,
    user,
    storageAvailable,
    can: (permission) => canDo(state, user, permission),
    run,
    login,
    logout,
    resetDemo,
    toasts,
    notify,
    dismissToast,
    resolvedTheme,
  }), [state, user, storageAvailable, run, login, logout, resetDemo, toasts, notify, dismissToast, resolvedTheme])

  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3 text-fg-muted">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          <p className="text-sm">Cargando…</p>
        </div>
      </div>
    )
  }

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext)
  if (!context) throw new Error("useDemo debe usarse dentro de <DemoProvider>")
  return context
}

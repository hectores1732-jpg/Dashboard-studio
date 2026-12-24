"use client"

import { useDemo } from "@/lib/demo/store"
import type { AccentId } from "@/lib/demo/types"

// Recharts necesita colores concretos; se derivan del tema activo.
const ACCENT_HEX: Record<AccentId, { light: string; dark: string }> = {
  indigo: { light: "#4f46e5", dark: "#818cf8" },
  blue: { light: "#2563eb", dark: "#60a5fa" },
  teal: { light: "#0d9488", dark: "#2dd4bf" },
  rose: { light: "#e11d48", dark: "#fb7185" },
  amber: { light: "#d97706", dark: "#fbbf24" },
}

const SERIES = {
  light: ["#0ea5e9", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6", "#64748b"],
  dark: ["#38bdf8", "#fbbf24", "#34d399", "#f472b6", "#a78bfa", "#94a3b8"],
}

export function useChartTheme() {
  const { resolvedTheme, state } = useDemo()
  const dark = resolvedTheme === "dark"
  const accent = ACCENT_HEX[state.settings.accent][dark ? "dark" : "light"]
  return {
    accent,
    series: [accent, ...SERIES[dark ? "dark" : "light"]],
    muted: dark ? "#5b6380" : "#b4bacb",
    grid: dark ? "#252a3a" : "#e8eaf1",
    axis: dark ? "#7b8299" : "#7b8296",
    tooltip: {
      contentStyle: {
        background: dark ? "#181c29" : "#ffffff",
        border: `1px solid ${dark ? "#2b3044" : "#e2e5ee"}`,
        borderRadius: 10,
        boxShadow: "0 12px 32px -12px rgba(15,23,42,.35)",
        fontSize: 12,
        color: dark ? "#eceef5" : "#111421",
      },
      labelStyle: { color: dark ? "#a3a9bd" : "#4f566b", marginBottom: 4 },
      itemStyle: { color: dark ? "#eceef5" : "#111421", padding: 0 },
    },
  }
}

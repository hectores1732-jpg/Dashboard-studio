"use client"

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import EmptyState from "@/components/ui/EmptyState"
import { useChartTheme } from "./useChartTheme"

interface DonutChartProps {
  data: Array<{ name: string; value: number }>
  centerLabel?: string
  centerValue?: string
  valueFormatter?: (value: number) => string
  height?: number
}

export default function DonutChart({ data, centerLabel, centerValue, valueFormatter, height = 220 }: DonutChartProps) {
  const theme = useChartTheme()
  const total = data.reduce((sum, d) => sum + d.value, 0)
  if (total === 0) return <EmptyState title="Sin datos para el período" />

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative w-full max-w-[220px] shrink-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>
              {data.map((entry, i) => <Cell key={entry.name} fill={theme.series[i % theme.series.length]} />)}
            </Pie>
            <Tooltip {...theme.tooltip} formatter={(value, name) => [valueFormatter ? valueFormatter(Number(value)) : value, name]} />
          </PieChart>
        </ResponsiveContainer>
        {centerValue && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-semibold text-fg">{centerValue}</span>
            {centerLabel && <span className="text-[11px] text-fg-subtle">{centerLabel}</span>}
          </div>
        )}
      </div>
      <ul className="w-full space-y-2">
        {data.map((entry, i) => (
          <li key={entry.name} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-fg-muted">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: theme.series[i % theme.series.length] }} />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="shrink-0 tabular-nums text-fg">
              {valueFormatter ? valueFormatter(entry.value) : entry.value}
              <span className="ml-1.5 text-fg-subtle">{Math.round((entry.value / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

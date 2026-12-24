"use client"

import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import EmptyState from "@/components/ui/EmptyState"
import { useChartTheme } from "./useChartTheme"

export interface LineSeries {
  key: string
  label: string
  color?: string
  /** Serie de referencia (p. ej. período anterior): línea punteada sin relleno. */
  dashed?: boolean
}

interface LineChartProps {
  data: object[]
  xKey: string
  series: LineSeries[]
  height?: number
  valueFormatter?: (value: number) => string
  axisFormatter?: (value: number) => string
}

export default function LineChart({ data, xKey, series, height = 280, valueFormatter, axisFormatter }: LineChartProps) {
  const theme = useChartTheme()
  if (data.length === 0) return <EmptyState title="Sin datos para el período" />
  const colorOf = (s: LineSeries, i: number) => s.color ?? (s.dashed ? theme.muted : theme.series[i % theme.series.length])

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colorOf(s, i)} stopOpacity={0.22} />
              <stop offset="100%" stopColor={colorOf(s, i)} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke={theme.grid} vertical={false} />
        <XAxis dataKey={xKey} stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} minTickGap={16} />
        <YAxis stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} width={56} tickFormatter={axisFormatter} />
        <Tooltip
          {...theme.tooltip}
          formatter={(value, name) => [valueFormatter ? valueFormatter(Number(value)) : value, name]}
          cursor={{ stroke: theme.axis, strokeDasharray: "3 3" }}
        />
        {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />}
        {series.map((s, i) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={colorOf(s, i)}
            strokeWidth={s.dashed ? 1.5 : 2.25}
            strokeDasharray={s.dashed ? "5 4" : undefined}
            fill={s.dashed ? "transparent" : `url(#fill-${s.key})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

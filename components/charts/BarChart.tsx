"use client"

import { Bar, BarChart as RechartsBarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import EmptyState from "@/components/ui/EmptyState"
import { useChartTheme } from "./useChartTheme"

interface BarChartProps {
  data: Record<string, string | number>[]
  categoryKey: string
  barKey: string
  barLabel: string
  horizontal?: boolean
  height?: number
  valueFormatter?: (value: number) => string
  axisFormatter?: (value: number) => string
  /** Categoría resaltada; las demás se atenúan. */
  selected?: string | null
  onSelect?: (category: string) => void
}

export default function BarChart({
  data, categoryKey, barKey, barLabel, horizontal = false, height = 280,
  valueFormatter, axisFormatter, selected, onSelect,
}: BarChartProps) {
  const theme = useChartTheme()
  if (data.length === 0) return <EmptyState title="Sin datos para el período" />

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsBarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={theme.grid} horizontal={!horizontal} vertical={horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} tickFormatter={axisFormatter} />
            <YAxis type="category" dataKey={categoryKey} stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} width={112} />
          </>
        ) : (
          <>
            <XAxis dataKey={categoryKey} stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} interval={0} />
            <YAxis stroke={theme.axis} tickLine={false} axisLine={false} fontSize={11} width={56} tickFormatter={axisFormatter} />
          </>
        )}
        <Tooltip
          {...theme.tooltip}
          cursor={{ fill: theme.grid, opacity: 0.5 }}
          formatter={(value) => [valueFormatter ? valueFormatter(Number(value)) : value, barLabel]}
        />
        <Bar
          dataKey={barKey}
          name={barLabel}
          radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
          maxBarSize={horizontal ? 22 : 44}
          isAnimationActive={false}
          onClick={onSelect ? (entry) => onSelect(String((entry as unknown as { payload: Record<string, unknown> }).payload[categoryKey])) : undefined}
          style={onSelect ? { cursor: "pointer" } : undefined}
        >
          {data.map((row) => (
            <Cell
              key={String(row[categoryKey])}
              fill={theme.accent}
              fillOpacity={selected && selected !== row[categoryKey] ? 0.3 : 1}
            />
          ))}
        </Bar>
      </RechartsBarChart>
    </ResponsiveContainer>
  )
}

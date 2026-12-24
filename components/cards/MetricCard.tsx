import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { formatDelta } from "@/lib/format"

interface MetricCardProps {
  title: string
  value: string
  icon?: React.ReactNode
  /** Variación relativa vs. período anterior (0.12 = +12 %). */
  change?: number | null
  /** Para métricas donde subir es malo (p. ej. tasa de cancelación). */
  invert?: boolean
  hint?: string
}

export default function MetricCard({ title, value, icon, change, invert = false, hint = "vs. período anterior" }: MetricCardProps) {
  const hasChange = change !== undefined
  const positive = change !== null && change !== undefined && (invert ? change < 0 : change > 0)
  const negative = change !== null && change !== undefined && (invert ? change > 0 : change < 0)
  const tone = positive ? "text-success bg-success/10" : negative ? "text-danger bg-danger/10" : "text-fg-subtle bg-muted"
  const Arrow = change && change > 0 ? ArrowUpRight : change && change < 0 ? ArrowDownRight : Minus

  return (
    <article className="card card-pad transition hover:border-fg-subtle/40">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-fg-muted">{title}</p>
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-fg tabular-nums">{value}</p>
      {hasChange && (
        <div className="mt-2 flex min-w-0 items-center gap-2 text-xs">
          <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums ${tone}`}>
            <Arrow size={13} />
            {formatDelta(change ?? null)}
          </span>
          <span className="hidden truncate text-fg-subtle sm:inline">{hint}</span>
        </div>
      )}
    </article>
  )
}

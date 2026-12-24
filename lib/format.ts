const currency = new Intl.NumberFormat("es-CL", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 })
const compactCurrency = new Intl.NumberFormat("es-CL", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 1 })
const number = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1, minimumFractionDigits: 1 })

export const formatCurrency = (value: number) => currency.format(value)
export const formatCompactCurrency = (value: number) => compactCurrency.format(value)
export const formatNumber = (value: number) => number.format(value)
export const formatPercent = (ratio: number) => `${decimal.format(ratio * 100)} %`

export function formatDelta(ratio: number | null): string {
  if (ratio === null) return "Sin base"
  const sign = ratio > 0 ? "+" : ratio < 0 ? "−" : ""
  return `${sign}${decimal.format(Math.abs(ratio) * 100)} %`
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("")
}

"use client"

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import EmptyState from "./EmptyState"

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => React.ReactNode
  /** Si se define, la columna es ordenable por este valor. */
  sortValue?: (row: T) => string | number
  align?: "left" | "right"
  /** Oculta la columna en pantallas pequeñas. */
  hideBelow?: "sm" | "md" | "lg"
}

interface DataTableProps<T> {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  initialSort?: { key: string; dir: "asc" | "desc" }
  pageSize?: number
  onRowClick?: (row: T) => void
  emptyTitle?: string
  emptyDescription?: string
  label: string
}

const hideClass = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell" }
const PAGE_SIZES = [10, 25, 50]

export default function DataTable<T>({
  rows, columns, rowKey, initialSort, pageSize: initialPageSize = 10, onRowClick,
  emptyTitle = "Sin resultados", emptyDescription = "Prueba con otros filtros o términos de búsqueda.", label,
}: DataTableProps<T>) {
  const [sort, setSort] = useState(initialSort ?? null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  // Al cambiar el conjunto filtrado, vuelve a la primera página.
  useEffect(() => setPage(1), [rows.length])

  const sorted = useMemo(() => {
    const column = sort && columns.find((c) => c.key === sort.key)
    if (!column?.sortValue || !sort) return rows
    const factor = sort.dir === "asc" ? 1 : -1
    const value = column.sortValue
    return [...rows].sort((a, b) => {
      const va = value(a)
      const vb = value(b)
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * factor
      return String(va).localeCompare(String(vb), "es") * factor
    })
  }, [rows, columns, sort])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, totalPages)
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize)
  const from = sorted.length === 0 ? 0 : (current - 1) * pageSize + 1
  const to = Math.min(current * pageSize, sorted.length)

  function toggleSort(key: string) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }))
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="data-table" aria-label={label}>
          <thead>
            <tr>
              {columns.map((col) => {
                const active = sort?.key === col.key
                const align = col.align === "right" ? "text-right" : "text-left"
                return (
                  <th
                    key={col.key}
                    className={`${align} ${col.hideBelow ? hideClass[col.hideBelow] : ""}`}
                    aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 uppercase tracking-wide hover:text-fg ${active ? "text-fg" : ""} ${col.align === "right" ? "flex-row-reverse" : ""}`}
                      >
                        {col.header}
                        {active ? (sort!.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ChevronsUpDown size={12} className="opacity-50" />}
                      </button>
                    ) : col.header}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.key === "Enter") onRowClick(row) } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={onRowClick ? "cursor-pointer focus:bg-muted/60 focus:outline-none" : ""}
              >
                {columns.map((col) => (
                  <td key={col.key} className={`${col.align === "right" ? "text-right tabular-nums" : ""} ${col.hideBelow ? hideClass[col.hideBelow] : ""}`}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-line px-4 py-3 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
        <p>
          Mostrando <span className="font-medium text-fg">{from}–{to}</span> de <span className="font-medium text-fg">{sorted.length}</span>
        </p>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Filas
            <select
              className="input h-8 w-auto px-2 py-0 text-xs"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
            >
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <button type="button" className="icon-btn h-8 w-8" onClick={() => setPage(current - 1)} disabled={current === 1} aria-label="Página anterior">
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-[4.5rem] text-center">Pág. {current} / {totalPages}</span>
            <button type="button" className="icon-btn h-8 w-8" onClick={() => setPage(current + 1)} disabled={current === totalPages} aria-label="Página siguiente">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

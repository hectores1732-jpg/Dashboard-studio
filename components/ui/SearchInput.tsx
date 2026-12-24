"use client"

import { Search, X } from "lucide-react"

export default function SearchInput({ value, onChange, placeholder = "Buscar…", className = "" }: { value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="input pl-9 pr-8 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg" aria-label="Limpiar búsqueda">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

/** Normaliza para búsquedas sin distinguir mayúsculas ni acentos. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}

export function matches(query: string, ...fields: (string | number | undefined)[]): boolean {
  const q = normalize(query.trim())
  if (!q) return true
  return fields.some((f) => f !== undefined && normalize(String(f)).includes(q))
}

"use client"

export interface TabItem<T extends string> {
  id: T
  label: string
  count?: number
}

export default function Tabs<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (id: T) => void }) {
  return (
    <div className="-mx-1 overflow-x-auto border-b border-line px-1" role="tablist">
      <div className="flex gap-6">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={value === item.id}
            className={`tab ${value === item.id ? "tab-active" : ""}`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-fg-subtle">{item.count}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

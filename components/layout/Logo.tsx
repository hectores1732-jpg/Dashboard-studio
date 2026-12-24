export default function Logo({ name = "Dashboard Studio", compact = false }: { name?: string; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-fg shadow-sm">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
          <rect x="3" y="12" width="4" height="9" rx="1.2" fill="currentColor" opacity=".55" />
          <rect x="10" y="7" width="4" height="14" rx="1.2" fill="currentColor" opacity=".8" />
          <rect x="17" y="3" width="4" height="18" rx="1.2" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold text-fg">{name}</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-fg-subtle">Management Platform</span>
        </span>
      )}
    </span>
  )
}

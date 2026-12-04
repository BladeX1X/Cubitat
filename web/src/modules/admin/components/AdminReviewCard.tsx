import type { ReactNode } from 'react'

type Props = {
  title: string
  kind: string
  status: string
  location?: string
  receivedAt?: string
  headerAction?: ReactNode
  children?: ReactNode
  actions?: ReactNode
  className?: string
  label?: string
}

export function AdminReviewCard({
  title, kind, status, location, receivedAt, headerAction, children, actions, className = '', label,
}: Props) {
  return (
    <article aria-label={label} className={`overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_4px_14px_rgba(10,31,28,0.04)] ${className}`}>
      <header className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">{kind}</span>
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-bold text-neutral-700">{status}</span>
          </div>
          <h3 className="break-words text-base font-bold text-neutral-900 sm:text-lg">{title}</h3>
          {(location || receivedAt) && <p className="text-sm text-neutral-600">{[location, receivedAt].filter(Boolean).join(' · ')}</p>}
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </header>
      {children && <div className="space-y-4 px-4 py-4 sm:px-5">{children}</div>}
      {actions && <footer className="flex flex-wrap gap-2 border-t border-neutral-100 px-4 py-4 sm:px-5">{actions}</footer>}
    </article>
  )
}

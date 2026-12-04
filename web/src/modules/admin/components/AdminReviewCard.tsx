import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  className?: string
  label?: string
}

export function AdminReviewCard({ children, className = '', label }: Props) {
  return (
    <article aria-label={label} className={`overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_4px_14px_rgba(10,31,28,0.04)] ${className}`}>
      {children}
    </article>
  )
}

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/** Knows when the reader is on this section's own page. */
export function SectionLink({
  href,
  className,
  children,
}: {
  href: string
  className: string
  children: ReactNode
}) {
  const here = usePathname().replace(/\/*$/, '/') === href
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={here ? 'page' : undefined}
      className={className}
    >
      {children}
    </Link>
  )
}

'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

import { inLanguage } from '@/lib/other-language'
import { homePath } from '@/lib/paths'
import type { Language } from '@/site/text'

/**
 * Opens the same page in this language. A story without a translation leads to the homepage.
 * SiteScripts remembers the choice, and finds the translation of a story.
 */
export function LanguageLink({
  to,
  current,
  className,
  children,
}: {
  to: Language
  current?: boolean
  className: string
  children: ReactNode
}) {
  const path = usePathname()
  return (
    <a
      href={inLanguage(path, to) ?? homePath(to)}
      hrefLang={to}
      lang={to}
      data-language={to}
      aria-current={current ? 'true' : undefined}
      suppressHydrationWarning
      className={className}
    >
      {children}
    </a>
  )
}

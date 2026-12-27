import Link from 'next/link'

import { TEXT, type Language } from '@/site/text'

export type Crumb = { name: string; href: string }

/** Where the reader is: Home / Bihar / Gaya */
export function Crumbs({ crumbs, language }: { crumbs: Crumb[]; language: Language }) {
  return (
    <nav aria-label={TEXT[language].breadcrumb}>
      <ol className="text-small text-soft flex flex-wrap items-center">
        {crumbs.map(({ name, href }, index) => (
          <li key={href} className="flex items-center">
            {index > 0 && (
              <span aria-hidden="true" className="px-2">
                ›
              </span>
            )}
            <Link
              href={href}
              prefetch={false}
              className="hover:text-accent flex min-h-11 items-center hover:underline"
            >
              {name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

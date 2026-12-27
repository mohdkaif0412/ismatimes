import Link from 'next/link'

import { TEXT, type Language } from '@/site/text'
import { NextIcon } from './icons'

/** A thin line across the page with a short red mark over the title. */
export function BlockTitle({
  title,
  href,
  language,
}: {
  title: string
  href?: string
  language: Language
}) {
  return (
    <div className="border-line mb-5 flex items-start justify-between gap-4 border-t">
      <h2 className="text-h2 border-accent -mt-px border-t-4 pt-2">{title}</h2>
      {href && (
        <Link
          href={href}
          prefetch={false}
          className="text-ui text-accent strong flex min-h-11 shrink-0 items-center gap-1 pt-1 hover:underline"
        >
          {TEXT[language].more}
          <span className="sr-only">: {title}</span>
          <NextIcon className="size-4" />
        </Link>
      )}
    </div>
  )
}

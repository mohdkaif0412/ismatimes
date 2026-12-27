import Link from 'next/link'

import { TEXT, type Language } from '@/site/text'

/** 1 … 4 5 6 … 70 */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const near = [1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages)
  const numbers = [...new Set(near)].sort((a, b) => a - b)
  return numbers.flatMap((n, index) => {
    const gap = index > 0 ? n - numbers[index - 1] : 1
    // One missing page is shown, because dots would take the same room.
    return gap === 1 ? [n] : gap === 2 ? [n - 1, n] : [null, n]
  })
}

export function Pages({
  page,
  pages,
  hrefOf,
  language,
}: {
  page: number
  pages: number
  hrefOf: (page: number) => string
  language: Language
}) {
  if (pages < 2) return null
  const t = TEXT[language]
  const box =
    'border-line bg-card rounded-card calm text-ui flex min-h-11 min-w-11 items-center justify-center border px-3'
  return (
    <nav aria-label={t.pages} className="mt-8 print:hidden">
      <ul className="flex flex-wrap justify-center gap-2">
        {page > 1 && (
          <li>
            <Link
              href={hrefOf(page - 1)}
              prefetch={false}
              rel="prev"
              className={`${box} hover:border-accent hover:text-accent strong`}
            >
              {t.newer}
            </Link>
          </li>
        )}
        {pageNumbers(page, pages).map((n, index) => (
          <li key={n ?? `gap-${index}`} className={n === page ? '' : 'max-md:hidden'}>
            {n === null ? (
              <span className="text-soft flex min-h-11 items-center px-1">…</span>
            ) : n === page ? (
              <span
                aria-current="page"
                className={`${box} bg-button border-button text-on-button strong`}
              >
                <span className="sr-only">{t.page} </span>
                {n}
              </span>
            ) : (
              <Link
                href={hrefOf(n)}
                prefetch={false}
                className={`${box} hover:border-accent hover:text-accent`}
              >
                <span className="sr-only">{t.page} </span>
                {n}
              </Link>
            )}
          </li>
        ))}
        {page < pages && (
          <li>
            <Link
              href={hrefOf(page + 1)}
              prefetch={false}
              rel="next"
              className={`${box} hover:border-accent hover:text-accent strong`}
            >
              {t.older}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}

import config from '@payload-config'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

import { WideRow } from '@/components/site/cards'
import { SearchForm } from '@/components/site/forms'
import { Pages } from '@/components/site/Pages'
import { isAllowed } from '@/lib/server/limit'
import { PERIODS, searchStories, type Period } from '@/site/search'
import { TEXT } from '@/site/text'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const t = TEXT.hi
// Search pages stay out of Google, but robots.txt does not block them: Google must see this line.
export const metadata: Metadata = { title: t.search, robots: { index: false, follow: true } }

export default async function SearchPage({ searchParams }: Props) {
  const query = await searchParams
  const one = (name: string) => (typeof query[name] === 'string' ? query[name] : '')
  const text = one('q').normalize('NFC').trim().slice(0, 100)
  const period = one('period') in PERIODS ? (one('period') as Period) : undefined
  const page = Math.min(Math.max(Math.trunc(Number(one('page'))) || 1, 1), 200)

  const payload = await getPayload({ config })
  const { docs: sections } = await payload.find({
    collection: 'sections',
    sort: 'order',
    pagination: false,
    depth: 0,
    overrideAccess: false,
  })
  const section = sections.find(({ slug }) => slug === one('section'))?.slug
  const isTooFast = Boolean(text) && !isAllowed('search', await headers(), 40, 1)
  const result =
    text && !isTooFast ? await searchStories(payload, { text, section, period, page }, 'hi') : null

  const hrefOf = (number: number) =>
    `/search/?${new URLSearchParams({
      q: text,
      ...(section && { section }),
      ...(period && { period }),
      ...(number > 1 && { page: String(number) }),
    })}`

  return (
    <div className="wrap pt-8">
      <div className="mx-auto max-w-[54rem]">
        <h1 className="text-title mb-5">{t.search}</h1>
        <SearchForm text={text} section={section} period={period} sections={sections} big />
        {isTooFast && (
          <p className="border-accent bg-paper mt-8 border-l-4 p-5">{t.searchTooFast}</p>
        )}
        {result && (
          <section className="mt-8">
            <h2 className="text-h3 border-line border-t pt-5">
              {result.isGuess
                ? t.searchGuess(text)
                : result.total
                  ? t.searchFound(text, result.total)
                  : t.searchNothing(text)}
            </h2>
            {result.total === 0 && <p className="text-soft mt-1">{t.searchHelp}</p>}
            <ol className="divide-line divide-y">
              {result.cards.map((card) => (
                <li key={card.id} className="py-5">
                  <WideRow card={card} language="hi" />
                </li>
              ))}
            </ol>
            <Pages page={page} pages={result.pages} hrefOf={hrefOf} language="hi" />
          </section>
        )}
      </div>
    </div>
  )
}
